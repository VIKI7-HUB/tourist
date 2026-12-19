$Py = "D:\TouristPlaceRanking\.venv\Scripts\python.exe"
if (-not (Test-Path $Py)) { $Py = "python" }
& $Py -m pytest D:\TouristPlaceRanking\tests -v
exit $LASTEXITCODE
