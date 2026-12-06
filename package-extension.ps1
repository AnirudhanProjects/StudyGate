# Builds a clean Chrome Web Store upload zip.
#
# Only the files the extension actually runs are staged, so the website,
# brand sources, docs, and tooling never end up in the package (extra files
# enlarge the review surface and can trigger rejections).
#
#   powershell -ExecutionPolicy Bypass -File package-extension.ps1

$ErrorActionPreference = "Stop"
$root = $PSScriptRoot
$stage = Join-Path $env:TEMP "studygate-package"
$manifest = Get-Content (Join-Path $root "manifest.json") -Raw | ConvertFrom-Json
$out = Join-Path $root ("study-gate-v" + $manifest.version + ".zip")

# Everything the manifest references, and nothing else.
$files = @(
  "manifest.json",
  "background.js", "content.js", "content.css",
  "popup.html", "popup.js",
  "options.html", "options.js",
  "sr.js", "api.js", "theme.css", "gate-styles.js"
)
$dirs = @("icons", "fonts")

if (Test-Path $stage) { Remove-Item $stage -Recurse -Force }
New-Item -ItemType Directory -Path $stage | Out-Null

foreach ($f in $files) {
  $src = Join-Path $root $f
  if (-not (Test-Path $src)) { throw "Missing required file: $f" }
  Copy-Item $src -Destination $stage
}
foreach ($d in $dirs) {
  $src = Join-Path $root $d
  if (-not (Test-Path $src)) { throw "Missing required directory: $d" }
  Copy-Item $src -Destination $stage -Recurse
}

if (Test-Path $out) { Remove-Item $out -Force }
Compress-Archive -Path (Join-Path $stage "*") -DestinationPath $out -CompressionLevel Optimal
Remove-Item $stage -Recurse -Force

$size = [math]::Round((Get-Item $out).Length / 1KB, 1)
Write-Output "Packaged: $out ($size KB)"
Write-Output "Upload this file at https://chrome.google.com/webstore/devconsole"
