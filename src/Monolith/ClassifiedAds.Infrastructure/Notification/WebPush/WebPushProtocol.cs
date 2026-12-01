using System.Buffers.Binary;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text;
using System;

namespace ClassifiedAds.Infrastructure.Notification.WebPush;

public static class WebPushProtocol
{
    public static string Encode(ReadOnlySpan<byte> value) => Convert.ToBase64String(value).TrimEnd('=').Replace('+', '-').Replace('/', '_');

    public static byte[] Decode(string value)
    {
        ArgumentNullException.ThrowIfNull(value);
        return Convert.FromBase64String(value.Replace('-', '+').Replace('_', '/').PadRight((value.Length + 3) / 4 * 4, '='));
    }

    public static ECParameters PublicParameters(ReadOnlySpan<byte> key)
    {
        if (key.Length != 65 || key[0] != 4)
        {
            throw new ArgumentException("Expected an uncompressed P-256 public key.");
        }

        return new ECParameters
        {
            Curve = ECCurve.NamedCurves.nistP256,
            Q = new ECPoint { X = key.Slice(1, 32).ToArray(), Y = key.Slice(33, 32).ToArray() },
        };
    }

    public static byte[] PublicKey(ECParameters parameters)
    {
        var key = new byte[65];
        key[0] = 4;
        parameters.Q.X.CopyTo(key, 1);
        parameters.Q.Y.CopyTo(key, 33);
        return key;
    }

    public static void Validate(VapidOptions options)
    {
        if (!Uri.TryCreate(options.Subject, UriKind.Absolute, out var subject) || (subject.Scheme != "mailto" && subject.Scheme != "https"))
        {
            throw new ArgumentException("VAPID requires a contact URI.");
        }

        var parameters = PublicParameters(Decode(options.PublicKey));
        parameters.D = Decode(options.PrivateKey);
        if (parameters.D.Length != 32)
        {
            throw new ArgumentException("VAPID requires a P-256 private key.");
        }

        try
        {
            using var signer = ECDsa.Create(parameters);
            using var verifier = ECDsa.Create(PublicParameters(Decode(options.PublicKey)));
            var challenge = RandomNumberGenerator.GetBytes(32);
            var signature = signer.SignData(challenge, HashAlgorithmName.SHA256);
            if (!verifier.VerifyData(challenge, signature, HashAlgorithmName.SHA256))
            {
                throw new ArgumentException("VAPID keys do not match.");
            }
        }
        finally
        {
            CryptographicOperations.ZeroMemory(parameters.D);
        }
    }

    // RFC 8292: ES256 JWT using the push service origin as audience and a P1363 signature.
    public static string Authorization(Uri endpoint, VapidOptions options, DateTimeOffset now)
    {
        var parameters = PublicParameters(Decode(options.PublicKey));
        parameters.D = Decode(options.PrivateKey);
        try
        {
            using var signer = ECDsa.Create(parameters);
            var header = Encode(Encoding.UTF8.GetBytes("{\"typ\":\"JWT\",\"alg\":\"ES256\"}"));
            var claims = Encode(JsonSerializer.SerializeToUtf8Bytes(new
            {
                aud = endpoint.GetLeftPart(UriPartial.Authority),
                exp = now.AddHours(12).ToUnixTimeSeconds(),
                sub = options.Subject,
            }));
            var unsigned = header + "." + claims;
            var signature = signer.SignData(Encoding.ASCII.GetBytes(unsigned), HashAlgorithmName.SHA256, DSASignatureFormat.IeeeP1363FixedFieldConcatenation);
            return "vapid t=" + unsigned + "." + Encode(signature) + ", k=" + options.PublicKey;
        }
        finally
        {
            CryptographicOperations.ZeroMemory(parameters.D);
        }
    }

    public static byte[] Encrypt(byte[] plaintext, byte[] recipientKey, byte[] authenticationSecret)
    {
        using var sender = ECDiffieHellman.Create(ECCurve.NamedCurves.nistP256);
        return Encrypt(plaintext, recipientKey, authenticationSecret, sender, RandomNumberGenerator.GetBytes(16));
    }

    // RFC 8291 / RFC 8188, one aes128gcm record. The overload allows verification against RFC vectors.
    public static byte[] Encrypt(byte[] plaintext, byte[] recipientKey, byte[] authenticationSecret, ECDiffieHellman sender, byte[] salt)
    {
        if (plaintext.Length > 3993 || authenticationSecret.Length != 16 || salt.Length != 16)
        {
            throw new ArgumentException("Invalid Web Push payload or key material.");
        }

        using var recipient = ECDiffieHellman.Create(PublicParameters(recipientKey));
        var senderKey = PublicKey(sender.ExportParameters(false));
        var sharedSecret = sender.DeriveRawSecretAgreement(recipient.PublicKey);
        var keyInfo = new byte[144];
        Encoding.ASCII.GetBytes("WebPush: info\0").CopyTo(keyInfo, 0);
        recipientKey.CopyTo(keyInfo, 14);
        senderKey.CopyTo(keyInfo, 79);
        var material = HKDF.DeriveKey(HashAlgorithmName.SHA256, sharedSecret, 32, authenticationSecret, keyInfo);
        var key = HKDF.DeriveKey(HashAlgorithmName.SHA256, material, 16, salt, Encoding.ASCII.GetBytes("Content-Encoding: aes128gcm\0"));
        var nonce = HKDF.DeriveKey(HashAlgorithmName.SHA256, material, 12, salt, Encoding.ASCII.GetBytes("Content-Encoding: nonce\0"));
        var padded = new byte[plaintext.Length + 1];
        plaintext.CopyTo(padded, 0);
        padded[^1] = 2;
        var result = new byte[86 + padded.Length + 16];
        salt.CopyTo(result, 0);
        BinaryPrimitives.WriteUInt32BigEndian(result.AsSpan(16, 4), 4096);
        result[20] = 65;
        senderKey.CopyTo(result, 21);
        try
        {
            using var aes = new AesGcm(key, 16);
            aes.Encrypt(nonce, padded, result.AsSpan(86, padded.Length), result.AsSpan(86 + padded.Length, 16));
            return result;
        }
        finally
        {
            CryptographicOperations.ZeroMemory(sharedSecret);
            CryptographicOperations.ZeroMemory(material);
            CryptographicOperations.ZeroMemory(key);
            CryptographicOperations.ZeroMemory(padded);
        }
    }
}
