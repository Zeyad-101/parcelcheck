$ErrorActionPreference = 'Stop'
$base = 'https://huggingface.co/Xenova/multilingual-e5-small/resolve/761b726dd34fb83930e26aab4e9ac3899aa1fa78'
$dir = Join-Path $PSScriptRoot 'model'
New-Item -ItemType Directory -Force $dir | Out-Null
function Install-ParcelModelPart($source,$target,$hash) {
  $file = Join-Path $dir $target
  if (!(Test-Path $file)) {
    curl.exe --retry 2 --max-time 600 -fsSL "$base/$source" -o "$file.download"
    if ($LASTEXITCODE -ne 0 -or (Get-FileHash "$file.download").Hash -ne $hash) { throw "Invalid download for $target" }
    Move-Item -LiteralPath "$file.download" -Destination $file
  }
  if ((Get-FileHash $file).Hash -ne $hash) { throw "Unexpected checksum for $target" }
}
Install-ParcelModelPart 'tokenizer.json' 'tokenizer.json' '0B44A9D7B51C3C62626640CDA0E2C2F70FDACDC25BBBD68038369D14EBDF4C39'
Install-ParcelModelPart 'onnx/model_quantized.onnx' 'model.onnx' 'F80102D3F2A1229F387D3C81909990D8945513E347B0EAB049F7DE3C6F98C193'
