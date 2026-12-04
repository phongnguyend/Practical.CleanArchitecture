function Get-LocalServerCertificate([uri]$Url) {
    if ($Url.Scheme -ne 'https' -or $Url.Host -ne 'localhost') {
        throw 'Development certificate discovery is restricted to HTTPS localhost endpoints.'
    }
    $tcp = New-Object Net.Sockets.TcpClient
    $stream = $null
    try {
        if (!$tcp.ConnectAsync($Url.Host, $Url.Port).Wait(10000)) {
            throw "Cannot connect to $Url. Start the API and Identity Server first."
        }
        # Inspect only the public TLS certificate. No HTTP request or credentials are sent.
        # Self-signed chain errors are expected, but a certificate for another host is rejected.
        $validate = [Net.Security.RemoteCertificateValidationCallback] {
            param($sender, $certificate, $chain, $errors)
            return $null -ne $certificate -and
                (($errors -band [Net.Security.SslPolicyErrors]::RemoteCertificateNameMismatch) -eq 0)
        }
        $stream = New-Object Net.Security.SslStream($tcp.GetStream(), $false, $validate)
        $stream.ReadTimeout = 10000
        $stream.WriteTimeout = 10000
        $stream.AuthenticateAsClient($Url.Host)
        $certificate = New-Object Security.Cryptography.X509Certificates.X509Certificate2($stream.RemoteCertificate)
        if ($certificate.NotBefore -gt (Get-Date) -or $certificate.NotAfter -le (Get-Date)) {
            throw "The certificate served by $Url is not currently valid."
        }
        return $certificate
    }
    finally {
        if ($null -ne $stream) {
            $stream.Dispose()
        }
        $tcp.Dispose()
    }
}

function Get-CertificateHash([byte[]]$Bytes) {
    $sha = [Security.Cryptography.SHA256]::Create()
    try {
        return [BitConverter]::ToString($sha.ComputeHash($Bytes)).Replace('-', '')
    }
    finally {
        $sha.Dispose()
    }
}
