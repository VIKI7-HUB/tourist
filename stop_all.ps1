$pidFile = "D:\TouristPlaceRanking\.yatra_pids"
if (Test-Path $pidFile) {
  Get-Content $pidFile | ForEach-Object {
    if ($_ -match "^\d+$") { Stop-Process -Id ([int]$_) -Force -ErrorAction SilentlyContinue }
  }
  Remove-Item $pidFile -Force -ErrorAction SilentlyContinue
}
Write-Host "YATRA services stopped."
