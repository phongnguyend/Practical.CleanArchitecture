param(
    [ValidateSet('All', 'Flutter', 'Kotlin', 'ReactNative', 'MAUI', 'Capacitor')]
    [string[]]$App = @('All'),
    [uri[]]$ServerUrls = @('https://localhost:44312', 'https://localhost:44367'),
    [string]$AndroidSdk = "$env:LOCALAPPDATA/Android/Sdk"
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'DevelopmentCertificates.ps1')
Add-Type -AssemblyName System.IO.Compression.FileSystem
if ($ServerUrls.Count -lt 2) {
    throw 'Specify both the API and Identity Server URLs.'
}
$expectedHash = $null
$expectedDerBase64 = $null
foreach ($url in $ServerUrls) {
    $certificate = Get-LocalServerCertificate $url
    try {
        $hash = Get-CertificateHash $certificate.RawData
        if ($expectedHash -and $expectedHash -ne $hash) {
            throw 'The API and Identity Server serve different localhost certificates.'
        }
        $expectedHash = $hash
        $expectedDerBase64 = [Convert]::ToBase64String($certificate.RawData)
        Write-Host "$url certificate SHA-256: $hash"
    }
    finally {
        $certificate.Dispose()
    }
}
$adb = Join-Path $AndroidSdk 'platform-tools/adb.exe'
$aapt = Get-ChildItem (Join-Path $AndroidSdk 'build-tools/*/aapt2.exe') |
    Sort-Object LastWriteTime -Descending | Select-Object -First 1 -ExpandProperty FullName
if (!$aapt) {
    throw 'Android build tools are required to inspect the installed APKs.'
}
$selected = $App
if ($App -contains 'All') {
    $selected = @('Flutter', 'Kotlin', 'ReactNative', 'MAUI', 'Capacitor')
}
foreach ($name in $selected) {
    $package = 'com.classifiedads.mobile.' + $name.ToLowerInvariant()
    $paths = & $adb shell pm path $package
    if ($LASTEXITCODE -ne 0) {
        throw "Cannot inspect installed $name. Connect exactly one emulator or device."
    }
    $base = @($paths | Where-Object { $_ -match '/base\.apk$' })
    if ($base.Count -ne 1) {
        throw "$name is not installed, or its base APK cannot be identified."
    }
    $apk = Join-Path ([IO.Path]::GetTempPath()) ("classifiedads-certificate-check-" + [guid]::NewGuid() + '.apk')
    try {
        # ADB writes successful transfer progress to stderr. Check its exit code
        # explicitly so redirected PowerShell test logs do not treat progress as failure.
        $previousPreference = $ErrorActionPreference
        try {
            $ErrorActionPreference = 'Continue'
            & $adb pull ($base[0] -replace '^package:', '') $apk 2>&1 | Out-Null
            $pullExitCode = $LASTEXITCODE
        }
        finally {
            $ErrorActionPreference = $previousPreference
        }
        if ($pullExitCode -ne 0) {
            throw "Cannot read the installed $name APK."
        }
        $manifest = (& $aapt dump xmltree --file AndroidManifest.xml $apk) -join "`n"
        if ($LASTEXITCODE -ne 0) {
            throw "Cannot read the $name manifest."
        }
        $configId = [regex]::Match($manifest, 'networkSecurityConfig[^\r\n]*=@(0x[0-9a-f]+)').Groups[1].Value
        $resources = (& $aapt dump resources $apk) -join "`n"
        if ($LASTEXITCODE -ne 0 -or !$configId) {
            throw "$name has no inspectable network-security configuration."
        }
        $configName = [regex]::Match($resources, ('resource ' + $configId + ' xml/([^\s]+)')).Groups[1].Value
        $config = (& $aapt dump xmltree --file "res/xml/$configName.xml" $apk) -join "`n"
        if ($LASTEXITCODE -ne 0 -or $config -notmatch "T: 'localhost'") {
            throw "$name does not select a localhost trust configuration."
        }
        $rawIds = [regex]::Matches($config, 'src=@(0x[0-9a-f]+)')
        if ($rawIds.Count -ne 1) {
            throw "$name must reference its explicit local development certificate."
        }
        $rawId = $rawIds[0].Groups[1].Value
        $resource = [regex]::Match($resources, ('resource ' + $rawId + ' raw/[^\r\n]+\r?\n\s*\(\) \(file\) ([^\s]+)')).Groups[1].Value
        $archive = [IO.Compression.ZipFile]::OpenRead($apk)
        try {
            $entry = $archive.GetEntry($resource)
            if ($null -eq $entry) {
                throw "$name references a missing certificate resource."
            }
            $stream = $entry.Open()
            $memory = New-Object IO.MemoryStream
            try {
                $stream.CopyTo($memory)
                $certificate = New-Object Security.Cryptography.X509Certificates.X509Certificate2(,$memory.ToArray())
                try {
                    if ((Get-CertificateHash $certificate.RawData) -ne $expectedHash) {
                        throw "$name contains a stale or different certificate. Rebuild and reinstall with the certificate served by the running servers."
                    }
                }
                finally {
                    $certificate.Dispose()
                }
            }
            finally {
                $stream.Dispose()
                $memory.Dispose()
            }
            if ($name -eq 'Flutter') {
                $kernel = $archive.GetEntry('assets/flutter_assets/kernel_blob.bin')
                if ($null -eq $kernel) {
                    throw 'Flutter Dart certificate inspection requires a debug APK.'
                }
                $reader = New-Object IO.StreamReader($kernel.Open(), [Text.Encoding]::ASCII)
                try {
                    $text = $reader.ReadToEnd()
                }
                finally {
                    $reader.Dispose()
                }
                $found = $text.Contains($expectedDerBase64)
                foreach ($match in [regex]::Matches($text, 'LS0tLS1CRUdJTiBDRVJUSUZJQ0FURS0tLS0t[A-Za-z0-9+/]+={0,2}')) {
                    # Kernel string-table entries may be adjacent; decode complete base64 groups.
                    $value = $match.Value
                    $value = $value.Substring(0, $value.Length - ($value.Length % 4))
                    $decoded = [Text.Encoding]::ASCII.GetString([Convert]::FromBase64String($value))
                    $pem = [regex]::Match($decoded, '(?s)-----BEGIN CERTIFICATE-----(.*?)-----END CERTIFICATE-----')
                    if ($pem.Success) {
                        $der = [Convert]::FromBase64String(($pem.Groups[1].Value -replace '\s', ''))
                        if ((Get-CertificateHash $der) -eq $expectedHash) {
                            $found = $true
                        }
                    }
                }
                if (!$found) {
                    throw 'Flutter Android trust matches, but its Dart DEBUG_CERTIFICATE_BASE64 does not. Rebuild with the same certificate for both.'
                }
            }
        }
        finally {
            $archive.Dispose()
        }
        Write-Host "PASS $name - installed APK selects $configName and trusts the live server certificate."
    }
    finally {
        if (Test-Path -LiteralPath $apk) {
            Remove-Item -LiteralPath $apk
        }
    }
}
