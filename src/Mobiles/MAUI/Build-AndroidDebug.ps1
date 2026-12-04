param(
    [uri[]]$ServerUrls = @('https://localhost:44312', 'https://localhost:44367'),
    [string]$AndroidSdk = "$env:LOCALAPPDATA/Android/Sdk",
    [switch]$VerifyOnly,
    [switch]$VerifyInstalled,
    [switch]$Install
)

$ErrorActionPreference = 'Stop'

. (Join-Path $PSScriptRoot "../tools/DevelopmentCertificates.ps1")

if ($ServerUrls.Count -lt 2) {
    throw 'Specify both the API and Identity Server URLs.'
}
$expectedHash = $null
$certificateBytes = $null
foreach ($url in $ServerUrls) {
    $certificate = Get-LocalServerCertificate $url
    try {
        $hash = Get-CertificateHash $certificate.RawData
        if ($expectedHash -and $hash -ne $expectedHash) {
            throw 'API and Identity Server serve different certificates. Configure both to use the same localhost development certificate before building.'
        }
        $expectedHash = $hash
        $certificateBytes = $certificate.RawData
        Write-Host "$url public certificate SHA-256: $hash"
    }
    finally {
        $certificate.Dispose()
    }
}

$apk = Join-Path $PSScriptRoot 'App/bin/Debug/net11.0-android/com.classifiedads.mobile.maui-Signed.apk'
if (!$VerifyOnly) {
    $artifacts = Join-Path $PSScriptRoot 'artifacts'
    New-Item -ItemType Directory -Path $artifacts -Force | Out-Null
    $certificatePath = Join-Path $artifacts 'localhost.cer'
    [IO.File]::WriteAllBytes($certificatePath, $certificateBytes)
    Push-Location $PSScriptRoot
    try {
        dotnet build App/ClassifiedAds.Mobile.csproj -f net11.0-android -p:EmbedAssembliesIntoApk=true "-p:DebugCertificatePath=$certificatePath" "-p:AndroidSdkDirectory=$AndroidSdk"
        if ($LASTEXITCODE -ne 0) {
            throw 'MAUI Android build failed.'
        }
    }
    finally {
        Pop-Location
    }
}

$aapt = Get-ChildItem (Join-Path $AndroidSdk 'build-tools/*/aapt2.exe') |
    Sort-Object LastWriteTime -Descending | Select-Object -First 1 -ExpandProperty FullName
if (!$aapt -or !(Test-Path $apk)) {
    throw 'The Android build tools and a built MAUI debug APK are required.'
}
function Read-ApkXml([string]$Name) {
    $xml = & $aapt dump xmltree --file $Name $apk
    if ($LASTEXITCODE -ne 0) {
        throw "Cannot inspect $Name in the APK."
    }
    return $xml -join "`n"
}
$resources = (& $aapt dump resources $apk) -join "`n"
if ($LASTEXITCODE -ne 0) {
    throw 'Cannot inspect APK resources.'
}
$configId = [regex]::Match($resources, 'resource (0x[0-9a-f]+) xml/local_development_network_security_config').Groups[1].Value
$certificateId = [regex]::Match($resources, 'resource (0x[0-9a-f]+) raw/local_development_certificate').Groups[1].Value
$manifest = Read-ApkXml 'AndroidManifest.xml'
if (!$configId -or $manifest -notmatch ('networkSecurityConfig[^\r\n]*=@' + $configId + '\b')) {
    throw 'The APK does not select the localhost development network-security configuration.'
}
$config = Read-ApkXml 'res/xml/local_development_network_security_config.xml'
if (!$certificateId -or $config -notmatch ('src=@' + $certificateId + '\b') -or $config -notmatch "T: 'localhost'") {
    throw 'The selected APK trust configuration does not reference the localhost certificate.'
}
Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive = [IO.Compression.ZipFile]::OpenRead($apk)
try {
    $entry = $archive.GetEntry('res/raw/local_development_certificate.cer')
    if ($null -eq $entry) {
        throw 'The APK is missing its public development certificate.'
    }
    $inputStream = $entry.Open()
    $memory = New-Object IO.MemoryStream
    try {
        $inputStream.CopyTo($memory)
        if ((Get-CertificateHash $memory.ToArray()) -ne $expectedHash) {
            throw 'The APK certificate differs from the running servers. Rebuild with this script before installing.'
        }
    }
    finally {
        $inputStream.Dispose()
        $memory.Dispose()
    }
}
finally {
    $archive.Dispose()
}
Write-Host "Verified live server certificates and APK trust configuration: $apk"
if ($Install) {
    & (Join-Path $AndroidSdk 'platform-tools/adb.exe') install -r $apk
    if ($LASTEXITCODE -ne 0) {
        throw 'APK verification passed, but installation failed. Connect exactly one emulator or device.'
    }
}
if ($VerifyInstalled) {
    $adb = Join-Path $AndroidSdk 'platform-tools/adb.exe'
    $package = & $adb shell pm path com.classifiedads.mobile.maui
    if ($LASTEXITCODE -ne 0 -or !$package) {
        throw 'Cannot locate the installed MAUI app. Connect exactly one emulator or device.'
    }
    $baseApk = @($package | Where-Object { $_ -match '/base\.apk$' })
    if ($baseApk.Count -ne 1) {
        throw 'Cannot identify the installed MAUI base APK.'
    }
    $installedHash = & $adb shell sha256sum ($baseApk[0] -replace '^package:', '')
    if ($LASTEXITCODE -ne 0 -or !$installedHash) {
        throw 'Cannot verify the installed MAUI APK.'
    }
    if (($installedHash -split '\s+')[0] -ne (Get-FileHash $apk -Algorithm SHA256).Hash) {
        throw 'The installed MAUI app differs from the verified APK. Run Build-AndroidDebug.ps1 -Install before UI tests.'
    }
    Write-Host 'Verified that the installed MAUI app matches the checked APK.'
}
