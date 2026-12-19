$ErrorActionPreference = "Stop"
$Py = "D:\TouristPlaceRanking\.venv\Scripts\python.exe"
if (-not (Test-Path $Py)) { $Py = "python" }

Write-Host "Seeding Core Engine & Web Portal databases..."
& $Py "D:\TouristPlaceRanking\yatra-core-engine\seed.py"
& $Py "D:\TouristPlaceRanking\yatra-web-portal\seed.py"

Write-Host "Starting Core Engine (:5000) and Web Portal (:8000)..."
$core = Start-Process -FilePath $Py -ArgumentList "D:\TouristPlaceRanking\yatra-core-engine\run.py" -WorkingDirectory "D:\TouristPlaceRanking\yatra-core-engine" -PassThru
$portal = Start-Process -FilePath $Py -ArgumentList "D:\TouristPlaceRanking\yatra-web-portal\run.py" -WorkingDirectory "D:\TouristPlaceRanking\yatra-web-portal" -PassThru

@($core.Id, $portal.Id) | Set-Content "D:\TouristPlaceRanking\.yatra_pids"
Write-Host "YATRA Core Engine PID $($core.Id) -> http://localhost:5000"
Write-Host "YATRA Web Portal  PID $($portal.Id) -> http://localhost:8000"
