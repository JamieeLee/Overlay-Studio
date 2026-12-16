# Generate the native updater wordmark using Windows' built-in drawing APIs.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$root = Join-Path $PSScriptRoot '..\desktop'
$bitmap = New-Object System.Drawing.Bitmap(1000, 150, [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
$g = [System.Drawing.Graphics]::FromImage($bitmap)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
$rect = New-Object System.Drawing.Rectangle(0, 0, 1000, 150)
$dark = [System.Drawing.Color]::FromArgb(12,13,20)
$purple = [System.Drawing.Color]::FromArgb(41,31,68)
$bg = New-Object System.Drawing.Drawing2D.LinearGradientBrush($rect, $purple, $dark, 15.0)
$g.FillRectangle($bg, $rect)
$white = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(248,248,253))
$lavender = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(176,153,253))
$mint = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(133,241,214))
$font = New-Object System.Drawing.Font('Segoe UI', 70, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
$italic = New-Object System.Drawing.Font('Segoe UI', 70, [System.Drawing.FontStyle]::Italic, [System.Drawing.GraphicsUnit]::Pixel)
$format = [System.Drawing.StringFormat]::GenericTypographic.Clone()
$w1 = $g.MeasureString('Ad Overlay ', $font, 1000, $format).Width
$w2 = $g.MeasureString('Studio', $italic, 1000, $format).Width
$x = (1000 - $w1 - $w2 - 12) / 2
$g.DrawString('Ad Overlay', $font, $white, [single]$x, [single]20, $format)
$g.DrawString('Studio', $italic, $lavender, [single]($x+$w1+12), [single]20, $format)
$g.FillRectangle($mint, [single]0, [single]146, [single]1000, [single]4)
$bitmap.Save((Join-Path $root 'update-banner.bmp'), [System.Drawing.Imaging.ImageFormat]::Bmp)
foreach ($obj in @($font,$italic,$white,$lavender,$mint,$bg,$format,$g,$bitmap)) { $obj.Dispose() }
