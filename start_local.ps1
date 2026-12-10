$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$Py = "C:\Users\Angela\AppData\Local\Programs\Python\Python311\python.exe"
if (-not (Test-Path $Py)) {
    $Py = "python"
}

$LanIp = (Get-NetIPAddress -AddressFamily IPv4 | Where-Object {
    $_.IPAddress -notmatch '^(127\.|169\.254\.)' -and $_.PrefixOrigin -ne 'WellKnown'
} | Select-Object -First 1 -ExpandProperty IPAddress)

Write-Host "========================================" -ForegroundColor Cyan
Write-Host " 毛概 2023 满分知识图谱系统 (端口 8001)" -ForegroundColor Cyan
Write-Host " 电脑访问: http://127.0.0.1:8001" -ForegroundColor Green
if ($LanIp) {
    Write-Host " 手机同WiFi访问: http://${LanIp}:8001" -ForegroundColor Green
}
Write-Host "========================================" -ForegroundColor Cyan

Set-Location (Join-Path $Root "server")
& $Py -m uvicorn main:app --host 0.0.0.0 --port 8001
