# Pack portable zip: exe + README.txt at zip ROOT, all-ASCII entry names.
# (Chinese names inside zip get mojibake on Windows Explorer extraction -
#  tar/PowerShell cannot set the UTF-8 flag reliably, so we use ASCII only.)
#
# Usage (from repo root):
#   powershell -ExecutionPolicy Bypass -File scripts/pack.ps1
# Prerequisite: copy the built exe into release/便携版/ first, e.g.
#   cp src-tauri/target/release/fuckzhihuishupro.exe "release/便携版/"
$ErrorActionPreference = "Stop"
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$proj = Split-Path -Parent $scriptDir
$rel = Join-Path $proj "release"
$stage = Join-Path $rel "便携版"
$exe = Join-Path $stage "FuckZhihuishuPro.exe"
$readmeSrc = Join-Path $proj "使用说明.txt"
$ver = (Get-Content (Join-Path $proj "src-tauri\tauri.conf.json") -Raw | ConvertFrom-Json).version
$zip = Join-Path $rel ("FuckZhihuishuPro-v{0}-portable.zip" -f $ver)

if (-not (Test-Path $exe)) { throw "not found: $exe (cp src-tauri/target/release/fuckzhihuishupro.exe release/便携版/ first)" }
if (-not (Test-Path $readmeSrc)) { throw "not found: $readmeSrc" }

# 本机测试产生的数据目录（含登录 cookies）绝不能打进 zip
$stale = Join-Path $stage "FuckZhihuishuPro-Data"
if (Test-Path $stale) {
    Write-Warning "FuckZhihuishuPro-Data (local test data) next to exe is NOT packed"
}

# stage README.txt under ASCII name, then zip both at root
Copy-Item $readmeSrc (Join-Path $stage "README.txt") -Force
if (Test-Path $zip) { Remove-Item $zip -Force }
Push-Location $stage
try {
    & "$env:WINDIR\System32\tar.exe" -a -c -f $zip "FuckZhihuishuPro.exe" "README.txt"
} finally {
    Pop-Location
}
Write-Host ("packed: " + $zip)
