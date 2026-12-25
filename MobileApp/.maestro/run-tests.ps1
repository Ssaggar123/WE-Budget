# Run from the MobileApp folder:  .\.maestro\run-tests.ps1
# Optional: .\.maestro\run-tests.ps1 -ExpoUrl "exp://192.168.1.102:8081"
param([string]$ExpoUrl = "exp://192.168.1.102:8081")

Write-Host "Connected devices:" -ForegroundColor Cyan
adb devices

Write-Host "Running Maestro flows against $ExpoUrl" -ForegroundColor Cyan
maestro test .maestro `
  --format=junit `
  --output=.maestro\report.xml `
  -e EXPO_URL=$ExpoUrl
