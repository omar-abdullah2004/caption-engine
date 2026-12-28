$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { throw 'Docker Desktop is required.' }
function Test-DockerReady {
  $ErrorActionPreference = 'Continue'
  docker info *> $null
  return ($LASTEXITCODE -eq 0)
}
if (-not (Test-DockerReady)) {
  Start-Process -FilePath 'C:/Program Files/Docker/Docker/Docker Desktop.exe' -WindowStyle Hidden
  $dockerReady = $false
  for ($i = 0; $i -lt 45; $i++) {
    Start-Sleep -Seconds 2
    if (Test-DockerReady) { $dockerReady = $true; break }
  }
  if (-not $dockerReady) { throw 'Docker did not finish starting. Open Docker Desktop and try again.' }
}
docker start omar-n8n-local | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'The saved omar-n8n-local container was not found.' }
try {
  $existingApp = Invoke-RestMethod -Uri 'http://127.0.0.1:3001/api/health' -TimeoutSec 2
  if ($existingApp.status -eq 'ok' -and $existingApp.provider -eq 'n8n') {
    Write-Host 'Caption Engine is already running at http://localhost:3001'
    return
  }
} catch { }
if (-not (Test-Path -LiteralPath 'node_modules')) {
  npm.cmd ci
  if ($LASTEXITCODE -ne 0) { throw 'Dependencies could not be installed.' }
}
npm.cmd run build
if ($LASTEXITCODE -ne 0) { throw 'The website could not be built.' }
Write-Host 'Open http://localhost:3001 in your browser. Keep this window open while using Caption Engine.'
node.exe server/index.js
