param([switch]$InitializeKey, [switch]$SetupOnly)
$ErrorActionPreference = 'Stop'
Set-Location "$PSScriptRoot\.."
if (!$env:ANDROID_HOME) { $env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk" }
if (!$env:JAVA_HOME) { throw 'Set JAVA_HOME to a JDK 21 installation.' }
$env:PATH = "$env:JAVA_HOME\bin;$env:PATH"
$tools = "$env:ANDROID_HOME\build-tools\36.0.0"
$secrets = "$env:LOCALAPPDATA\Cohab\signing"
$keystore = "$secrets\cohab.p12"
$password = "$secrets\password.dpapi"
function Assert-Exit { if ($LASTEXITCODE -ne 0) { throw "Build command failed with exit code $LASTEXITCODE" } }

if ($InitializeKey) {
    if (Test-Path $secrets) { throw 'Signing directory exists. Restore or reuse the original key.' }
    New-Item -ItemType Directory $secrets | Out-Null
    $sid = [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
    icacls.exe $secrets /inheritance:r /grant:r "*$($sid):(OI)(CI)F" | Out-Null
    Assert-Exit
    $bytes = New-Object byte[] 32
    [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    ConvertTo-SecureString ([Convert]::ToBase64String($bytes)) -AsPlainText -Force | ConvertFrom-SecureString | Set-Content $password
}
function Invoke-Signing([string]$exe, [string[]]$options) {
    $secure = Get-Content $password | ConvertTo-SecureString
    $env:COHAB_PASS = [Net.NetworkCredential]::new('', $secure).Password
    try { & $exe @options; Assert-Exit }
    finally { Remove-Item Env:\COHAB_PASS }
}
if ($InitializeKey) {
    Invoke-Signing keytool.exe @('-genkeypair','-storetype','PKCS12','-keystore',$keystore,'-storepass:env','COHAB_PASS','-alias','cohab','-keyalg','RSA','-keysize','3072','-validity','10950','-dname','CN=Cohab Android, O=Cohab, C=IN')
}
$cert = Invoke-Signing keytool.exe @('-J-Duser.language=en','-list','-v','-keystore',$keystore,'-alias','cohab','-storepass:env','COHAB_PASS')
$fingerprint = [regex]::Match(($cert -join ' '),'SHA256:\s*([0-9A-F:]{95})').Groups[1].Value
if (!$fingerprint) { throw 'Signing certificate not found' }
$links = 'public/.well-known/assetlinks.json'
if ($InitializeKey) {
    New-Item -Force -ItemType Directory public/.well-known | Out-Null
    @"
[{
  "relation": ["delegate_permission/common.handle_all_urls"],
  "target": {
    "namespace": "android_app",
    "package_name": "in.cohab.student",
    "sha256_cert_fingerprints": ["$fingerprint"]
  }
}]
"@ | Set-Content -Encoding ascii $links
}
if ((Get-Content $links -Raw | ConvertFrom-Json).target.sha256_cert_fingerprints -notcontains $fingerprint) {
    throw 'Key does not match published App Links certificate'
}
if ($SetupOnly) { return }

npm.cmd run build:android
Assert-Exit
npx.cmd cap sync android
Assert-Exit
& android\gradlew.bat -p android :app:assembleRelease --console=plain
Assert-Exit
$release = 'android/app/build/outputs/apk/release'
$meta = (Get-Content "$release/output-metadata.json" -Raw | ConvertFrom-Json).elements[0]
if (Test-Path 'public/android-release.json') {
    $prior = Get-Content 'public/android-release.json' -Raw | ConvertFrom-Json
    if ($meta.versionCode -lt $prior.code -or ($meta.versionCode -eq $prior.code -and $meta.versionName -ne $prior.version)) {
        throw 'Increase the Android version code before publishing another release.'
    }
}
$out = '../output/android'
New-Item -Force -ItemType Directory $out | Out-Null
$name = "Cohab-v$($meta.versionName).apk"
$apk = "$out/$name"
& "$tools\zipalign.exe" -f -p 4 "$release/$($meta.outputFile)" "$out/aligned.apk"
Assert-Exit
Invoke-Signing "$tools\apksigner.bat" @('sign','--ks',$keystore,'--ks-key-alias','cohab','--ks-pass','env:COHAB_PASS','--out',$apk,"$out/aligned.apk")
& "$tools\apksigner.bat" verify --verbose --print-certs $apk
Assert-Exit
Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive = [IO.Compression.ZipFile]::OpenRead((Resolve-Path $apk).Path)
try {
    foreach ($photo in Get-ChildItem 'public/photos/*.webp') {
        foreach ($width in 320,640,960) {
            if (!$archive.GetEntry("assets/public/photos/$($photo.BaseName)-$width.webp")) {
                throw "Missing responsive photo for $($photo.Name)"
            }
        }
    }
} finally { $archive.Dispose() }
$hash = (Get-FileHash $apk -Algorithm SHA256).Hash.ToLowerInvariant()
"$hash  $name" | Set-Content -Encoding ascii "$apk.sha256"
[ordered]@{version=$meta.versionName;code=$meta.versionCode;bytes=(Get-Item $apk).Length;sha256=$hash} |
    ConvertTo-Json | Set-Content -Encoding ascii public/android-release.json
Write-Output "Release ready at $apk"
