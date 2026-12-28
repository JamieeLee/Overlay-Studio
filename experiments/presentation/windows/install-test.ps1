param([Parameter(Mandatory=$true)][string]$Kit,[Parameter(Mandatory=$true)][string]$ObsRoot)
$ErrorActionPreference = 'Stop'
$Installer = Join-Path $Kit 'install.ps1'
$Plugins = Join-Path $ObsRoot 'plugins'
$Target = Join-Path $Plugins 'overlay-studio-native-mirror'
$Sentinel = Join-Path $Plugins 'other-plugin-sentinel'
New-Item -ItemType Directory -Path $Sentinel -Force | Out-Null
Set-Content -LiteralPath (Join-Path $Sentinel 'keep.txt') -Value 'unrelated'
function Invoke-Installer([string]$Action,[bool]$ShouldPass=$true) {
    & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $Installer -Portable -ObsRoot $ObsRoot -Action $Action
    if (($LASTEXITCODE -eq 0) -ne $ShouldPass) { throw "Unexpected $Action result: $LASTEXITCODE" }
}
Invoke-Installer Install
if (-not (Test-Path (Join-Path $Target 'overlay-studio-native-mirror.dll'))) { throw 'Plugin missing' }
Invoke-Installer Install
$Unexpected = Join-Path $Target 'unknown.txt'
Set-Content -LiteralPath $Unexpected -Value 'must not be deleted'
Invoke-Installer Remove $false
if (-not (Test-Path -LiteralPath $Unexpected)) { throw 'Unexpected file was deleted' }
Remove-Item -LiteralPath $Unexpected
Invoke-Installer Remove
Invoke-Installer Remove
if ((Test-Path -LiteralPath $Target) -or -not (Test-Path (Join-Path $Sentinel 'keep.txt'))) { throw 'Wrong uninstall outcome' }
Write-Host 'PASS: portable install, reinstall, refuse unexpected files, uninstall and preserve unrelated plugin'
