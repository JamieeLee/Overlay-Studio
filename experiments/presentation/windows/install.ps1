param(
    [ValidateSet('Install','Remove')][string]$Action = 'Install',
    [string]$ObsRoot = (Join-Path $env:ProgramFiles 'obs-studio'),
    [switch]$Portable
)
$ErrorActionPreference = 'Stop'
$Identity = 'overlay-studio-native-mirror'
$Package = Join-Path $PSScriptRoot "plugin\$Identity"
$ObsRoot = [IO.Path]::GetFullPath($ObsRoot)
$Root = if ($Portable) { Join-Path $ObsRoot 'plugins' } else { Join-Path $env:ProgramData 'obs-studio\plugins' }
$Target = Join-Path $Root $Identity

function Assert-PlainTree([string]$Directory) {
    $items = @(Get-Item -LiteralPath $Directory -Force) + @(Get-ChildItem -LiteralPath $Directory -Force -Recurse)
    if ($items | Where-Object { $_.Attributes -band [IO.FileAttributes]::ReparsePoint }) {
        throw "Refusing reparse points in plugin directory: $Directory"
    }
}
function Read-Manifest([string]$Directory) {
    Assert-PlainTree $Directory
    $File = Join-Path $Directory 'manifest.json'
    $Manifest = Get-Content -LiteralPath $File -Raw | ConvertFrom-Json
    if ($Manifest.identity -ne $Identity -or $Manifest.obsVersion -ne '33.0.3' -or $Manifest.architecture -ne 'x64') { throw 'Unexpected plugin identity or version.' }
    $names = @($Manifest.files.PSObject.Properties.Name | Sort-Object)
    if (($names -join '|') -ne 'data/README.txt|overlay-studio-native-mirror.dll') { throw 'Unexpected manifest content.' }
    $actual = @(Get-ChildItem -LiteralPath $Directory -File -Recurse -Force | ForEach-Object {
        $_.FullName.Substring($Directory.Length + 1).Replace('\','/')
    } | Sort-Object)
    if (($actual -join '|') -ne 'data/README.txt|manifest.json|overlay-studio-native-mirror.dll') { throw 'Unexpected files. Refusing to modify plugin directory.' }
    foreach ($p in $Manifest.files.PSObject.Properties) {
        $file = Join-Path $Directory $p.Name
        if ((Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash -ne $p.Value) { throw "File checksum mismatch: $file" }
    }
    return $Manifest
}

if (Get-Process -Name obs64 -ErrorAction SilentlyContinue) { throw 'Close OBS Studio completely, then run this installer again.' }

if ($Action -eq 'Install') {
    $Exe = Join-Path $ObsRoot 'bin\64bit\obs64.exe'
    if (-not (Test-Path -LiteralPath $Exe -PathType Leaf)) { throw "OBS x64 was not found at $Exe. Use -ObsRoot for a custom installation." }
    $Version = (Get-Item -LiteralPath $Exe).VersionInfo
    if ($Version.FileMajorPart -ne 33 -or $Version.FileMinorPart -ne 0 -or $Version.FileBuildPart -ne 3) { throw "This test kit requires OBS Studio 33.0.3 x64. Found $($Version.FileVersion)." }
    $null = Read-Manifest $Package
}
if (-not $Portable) {
    $Principal = [Security.Principal.WindowsPrincipal]::new([Security.Principal.WindowsIdentity]::GetCurrent())
    if (-not $Principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
        $Args = @('-NoProfile','-ExecutionPolicy','Bypass','-File',('"{0}"' -f $PSCommandPath),'-Action',$Action,'-ObsRoot',('"{0}"' -f $ObsRoot))
        $Result = Start-Process -FilePath 'powershell.exe' -Verb RunAs -ArgumentList $Args -Wait -PassThru
        exit $Result.ExitCode
    }
}
if ($Action -eq 'Remove') {
    if (-not (Test-Path -LiteralPath $Target)) { Write-Host 'Native mirror was not installed.'; exit 0 }
    $null = Read-Manifest $Target
    Remove-Item -LiteralPath $Target -Recurse -Force
    Write-Host 'Removed only the experimental native mirror. Existing OBS sources/settings were not edited.'
    exit 0
}
New-Item -ItemType Directory -Path $Root -Force | Out-Null
# Stage in the destination filesystem. Never overwrite an unowned plugin.
$Stage = Join-Path $Root ('.overlay-native-stage-' + [guid]::NewGuid().ToString('N'))
$Backup = Join-Path $Root ('.overlay-native-backup-' + [guid]::NewGuid().ToString('N'))
try {
    Copy-Item -LiteralPath $Package -Destination $Stage -Recurse
    $null = Read-Manifest $Stage
    if (Test-Path -LiteralPath $Target) {
        $null = Read-Manifest $Target
        Move-Item -LiteralPath $Target -Destination $Backup
    }
    try { Move-Item -LiteralPath $Stage -Destination $Target }
    catch { if (Test-Path -LiteralPath $Backup) { Move-Item -LiteralPath $Backup -Destination $Target }; throw }
    if (Test-Path -LiteralPath $Backup) { Remove-Item -LiteralPath $Backup -Recurse -Force }
} finally {
    if (Test-Path -LiteralPath $Stage) { Remove-Item -LiteralPath $Stage -Recurse -Force }
}
Write-Host "Installed experimental OBS 33.0.3 native mirror at $Target."
Write-Host 'Open OBS and add Overlay Studio Native Mirror (Experimental), port 19987, canvas 1920x1080.'
