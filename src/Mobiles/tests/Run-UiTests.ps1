param(
    [ValidateSet('All', 'Flutter', 'Kotlin', 'ReactNative', 'MAUI', 'Capacitor')]
    [string]$App = 'All',
    [ValidateSet('All', 'Home', 'Products', 'Files', 'Users', 'Roles', 'Configuration', 'Navigation', 'Notifications', 'Admin', 'Biometrics')]
    [string]$Feature = 'All',
    [switch]$IncludeCrud,
    [switch]$IncludePdf,
    [switch]$IncludeLocation,
    [switch]$IncludePushDelivery,
    [switch]$IncludeCrashlyticsReports,
    [switch]$IncludeSentryReports,
    [ValidateRange(1, 10)]
    [int]$Fingerprint = 1,
    [int]$FingerprintId = 0,
    [string]$Serial,
    [string]$TestMethod,
    [ValidateRange(1, 1000)]
    [int]$KeepArtifactRuns = 10
)
$ErrorActionPreference = 'Stop'
if ($TestMethod -and $Feature -eq 'All') { throw 'Specify -Feature when selecting a -TestMethod.' }
$mobileRoot = Split-Path $PSScriptRoot -Parent
$sdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { Join-Path $env:LOCALAPPDATA 'Android/Sdk' }
$adb = Join-Path $sdk 'platform-tools/adb.exe'
if (!(Test-Path $adb)) { throw 'Set ANDROID_HOME to your Android SDK.' }
if (!$env:JAVA_HOME) {
    $studioJdk = 'C:/Program Files/Android/Android Studio/jbr'
    if (Test-Path $studioJdk) { $env:JAVA_HOME = $studioJdk }
}
$devices = @(& $adb devices | Select-String '^([^\s]+)\s+device$' | ForEach-Object { $_.Matches[0].Groups[1].Value })
if ($devices.Count -ne 1) { throw 'Connect exactly one authorized Android emulator/device for this test run.' }
if ($Serial -and $Serial -ne $devices[0]) { throw "Requested device $Serial is not the connected device." }
$Serial = $devices[0]
$apps = @{ Flutter='com.classifiedads.mobile.flutter'; Kotlin='com.classifiedads.mobile.kotlin'; ReactNative='com.classifiedads.mobile.reactnative'; MAUI='com.classifiedads.mobile.maui'; Capacitor='com.classifiedads.mobile.capacitor' }
$selected = if ($App -eq 'All') {
    @('Flutter', 'Kotlin', 'ReactNative', 'MAUI', 'Capacitor')
} else {
    @($App)
}
foreach ($name in $selected) {
    $installed = & $adb -s $Serial shell pm path $apps[$name]
    if ($LASTEXITCODE -ne 0 -or !$installed) { throw "Install the $name app before running UI tests." }
}
if ($selected -contains 'ReactNative') {
    try {
        $status = Invoke-WebRequest 'http://localhost:8081/status' -UseBasicParsing -TimeoutSec 30
    }
    catch { throw 'Start React Native Metro first: cd src/Mobiles/ReactNative; npm start -- --localhost --port 8081' }
    $statusText = if ($status.Content -is [byte[]]) { [System.Text.Encoding]::UTF8.GetString($status.Content) } else { [string]$status.Content }
    if ($statusText -notmatch 'packager-status:running') { throw 'Port 8081 is not a running Metro server.' }
}
& (Join-Path $mobileRoot 'tools/Test-AndroidCertificates.ps1') -App $selected -AndroidSdk $sdk
foreach ($port in @(44312, 44367, 8081)) {
    & $adb -s $Serial reverse "tcp:$port" "tcp:$port"
    if ($LASTEXITCODE -ne 0) { throw "Could not forward port $port." }
}
if ($Feature -eq 'Biometrics' -and $Serial -notlike 'emulator-*') {
    throw 'Biometrics automation requires an Android emulator with an enrolled fingerprint.'
}
# Extended controls uses fixed IDs, not the visible Finger 1..10 numbers.
# Android emulator finger-page.cpp defines this mapping.
$fingerIds = @(45146572, 192618075, 84807873, 189675793, 132710472, 36321043, 139425534, 15301340, 105702233, 87754286)
if ($FingerprintId -eq 0) {
    $FingerprintId = $fingerIds[$Fingerprint - 1]
}
$run = Get-Date -Format 'yyyyMMdd-HHmmss'
$output = Join-Path $PSScriptRoot "artifacts/$run-$App-$Feature"
New-Item -ItemType Directory -Path $output -Force | Out-Null
$classes = $selected | ForEach-Object {
    $class = "com.classifiedads.mobile.uitests.${_}UiTest"
    if ($Feature -ne 'All') { $class += '$' + $Feature }
    if ($TestMethod) { "$class#$TestMethod" } else { $class }
}
$arguments = @('-p', (Join-Path $PSScriptRoot 'android'), 'connectedDebugAndroidTest', '--max-workers=2',
    "-Pandroid.testInstrumentationRunnerArguments.class=$($classes -join ',')",
    "-Pandroid.testInstrumentationRunnerArguments.runId=$run",
    "-Pandroid.testInstrumentationRunnerArguments.includeCrud=$($IncludeCrud.IsPresent.ToString().ToLowerInvariant())",
    "-Pandroid.testInstrumentationRunnerArguments.includePdf=$($IncludePdf.IsPresent.ToString().ToLowerInvariant())",
    "-Pandroid.testInstrumentationRunnerArguments.includeLocation=$($IncludeLocation.IsPresent.ToString().ToLowerInvariant())",
    "-Pandroid.testInstrumentationRunnerArguments.includePushDelivery=$($IncludePushDelivery.IsPresent.ToString().ToLowerInvariant())",
    "-Pandroid.testInstrumentationRunnerArguments.includeCrashlyticsReports=$($IncludeCrashlyticsReports.IsPresent.ToString().ToLowerInvariant())",
    "-Pandroid.testInstrumentationRunnerArguments.includeSentryReports=$($IncludeSentryReports.IsPresent.ToString().ToLowerInvariant())")
$env:ANDROID_HOME = $sdk
$exitCode = 1
$previousErrorPreference = $ErrorActionPreference
$fingerprintJob = $null
$testMutex = [System.Threading.Mutex]::new($false, 'Local\ClassifiedAdsMobileUiTests')
try {
    if (!$testMutex.WaitOne(0)) {
        $testMutex.Dispose()
        throw 'Another mobile UI test run is using the emulator. Wait for it to finish.'
    }
} catch [System.Threading.AbandonedMutexException] {
    # A terminated runner releases ownership to this process.
}
try {
    if ($Feature -eq 'Biometrics') {
        $fingerprintJob = Start-Job -ArgumentList $adb, $Serial, $run, $FingerprintId, (Join-Path $output 'fingerprint.log') -ScriptBlock {
            param($adbPath, $deviceSerial, $runId, $fingerId, $logPath)
            $seen = @{}
            while ($true) {
                $lines = & $adbPath -s $deviceSerial logcat -d -v raw 'ClassifiedAdsBiometrics:I' '*:S'
                foreach ($line in $lines) {
                    if ($line.StartsWith("TOUCH:${runId}:") -and !$seen.ContainsKey($line)) {
                        $seen[$line] = $true
                        & $adbPath -s $deviceSerial emu finger remove 2>&1 | Add-Content $logPath
                        & $adbPath -s $deviceSerial emu finger touch $fingerId 2>&1 | Add-Content $logPath
                        Start-Sleep -Milliseconds 200
                        & $adbPath -s $deviceSerial emu finger remove 2>&1 | Add-Content $logPath
                    }
                }
                Start-Sleep -Milliseconds 400
            }
        }
    }
    # Windows PowerShell turns native stderr into error records, including Gradle warnings.
    $ErrorActionPreference = 'Continue'
    & (Join-Path $mobileRoot 'Kotlin/gradlew.bat') @arguments 2>&1 | Tee-Object (Join-Path $output 'gradle.log')
    $exitCode = $LASTEXITCODE
} finally {
    if ($fingerprintJob) {
        Stop-Job $fingerprintJob
        Remove-Job $fingerprintJob
    }
    & $adb -s $Serial pull "/data/local/tmp/classifiedads-ui-results/$run" (Join-Path $output 'screenshots') 2>$null | Out-Null
    if ($LASTEXITCODE -eq 0 -and $run -match '^\d{8}-\d{6}$') {
        # Remove only this run's copied device artifacts after preserving them locally.
        & $adb -s $Serial shell rm -r "/data/local/tmp/classifiedads-ui-results/$run"
    }
    foreach ($path in @('outputs/androidTest-results/connected', 'reports/androidTests/connected')) {
        $source = Join-Path $PSScriptRoot "android/app/build/$path"
        if (Test-Path $source) { Copy-Item $source (Join-Path $output ($path.Split('/')[0])) -Recurse }
    }
    $artifactRoot = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot 'artifacts')).Path
    $expiredRuns = Get-ChildItem -LiteralPath $artifactRoot -Directory |
        Where-Object { $_.Name -match '^\d{8}-\d{6}-(All|Flutter|Kotlin|ReactNative|MAUI|Capacitor)-[A-Za-z]+$' } |
        Sort-Object Name -Descending | Select-Object -Skip $KeepArtifactRuns
    foreach ($expiredRun in $expiredRuns) {
        $expiredPath = (Resolve-Path -LiteralPath $expiredRun.FullName).Path
        if (!$expiredPath.StartsWith($artifactRoot + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase) -or
            ($expiredRun.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
            throw "Refusing to clean an artifact path outside the results directory: $expiredPath"
        }
        Remove-Item -LiteralPath $expiredPath -Recurse -Force
    }
    Write-Host "UI test artifacts: $output"
    $ErrorActionPreference = $previousErrorPreference
    $testMutex.ReleaseMutex()
    $testMutex.Dispose()
}
exit $exitCode
