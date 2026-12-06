# Makes web-sized JPEG copies of every artwork in dist/assets and records their real sizes.
# Run after adding or replacing images, then run: node scripts/generate-pages.mjs
# Uses Windows' built-in System.Drawing, so nothing needs installing.
Add-Type -AssemblyName System.Drawing
$assets = Join-Path $PSScriptRoot '..\dist\assets' | Resolve-Path
$out = Join-Path $assets 'optimized'
New-Item -ItemType Directory -Force $out | Out-Null
$widths = 800, 1600
$quality = 82
$codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object MimeType -eq 'image/jpeg'
$params = New-Object System.Drawing.Imaging.EncoderParameters 1
$params.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality), ([long]$quality)
$manifest = [ordered]@{}

Get-ChildItem $assets -File | Where-Object Extension -in '.png', '.jpg', '.jpeg', '.webp' | ForEach-Object {
  $source = [System.Drawing.Image]::FromFile($_.FullName)
  try {
    # Respect the camera's EXIF orientation so phone uploads are not sideways.
    $orientation = 0x0112
    if ($source.PropertyIdList -contains $orientation) {
      switch ($source.GetPropertyItem($orientation).Value[0]) {
        3 { $source.RotateFlip('Rotate180FlipNone') }
        6 { $source.RotateFlip('Rotate90FlipNone') }
        8 { $source.RotateFlip('Rotate270FlipNone') }
      }
    }
    $variants = [ordered]@{}
    foreach ($w in $widths) {
      $width = [Math]::Min($w, $source.Width)
      $height = [int][Math]::Round($source.Height * $width / $source.Width)
      $name = '{0}-{1}.jpg' -f $_.BaseName, $w
      $target = Join-Path $out $name
      if (-not (Test-Path $target) -or (Get-Item $target).LastWriteTime -lt $_.LastWriteTime) {
        $bitmap = New-Object System.Drawing.Bitmap $width, $height
        $g = [System.Drawing.Graphics]::FromImage($bitmap)
        $g.Clear([System.Drawing.Color]::White)
        $g.InterpolationMode = 'HighQualityBicubic'
        $g.SmoothingMode = 'HighQuality'
        $g.PixelOffsetMode = 'HighQuality'
        $g.DrawImage($source, 0, 0, $width, $height)
        $bitmap.Save($target, $codec, $params)
        $g.Dispose(); $bitmap.Dispose()
      }
      $variants["$width"] = "assets/optimized/$name"
    }
    $manifest["assets/$($_.Name)"] = [ordered]@{ width = $source.Width; height = $source.Height; variants = $variants }
    Write-Output ('{0}: {1}x{2} -> {3}' -f $_.Name, $source.Width, $source.Height, (($variants.Values) -join ', '))
  } finally { $source.Dispose() }
}

$manifest | ConvertTo-Json -Depth 4 | Set-Content -Encoding utf8 (Join-Path $out 'manifest.json')
