$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
  if (!(Get-Command docker -ErrorAction SilentlyContinue)) {throw 'Install Docker Desktop first.'}
  if (!(Get-Command node -ErrorAction SilentlyContinue)) {throw 'Install Node.js 24 first.'}
  docker info --format '{{.ServerVersion}}' 2>$null
  if ($LASTEXITCODE -ne 0) {throw 'Start Docker Desktop before running this launcher.'}
  ./setup-model.ps1
  node build.mjs
  if ($LASTEXITCODE -ne 0) {throw 'Failed to build the workflow.'}
  docker image inspect parcelcheck-ai:1 --format '{{.Id}}' 2>$null
  if ($LASTEXITCODE -ne 0) {
    docker compose build ai
    if ($LASTEXITCODE -ne 0) {throw 'The inference image failed to build.'}
  }
  docker compose up -d
  if ($LASTEXITCODE -ne 0) {throw 'Compose startup failed.'}
  $ready=$false
  foreach ($try in 1..60) {
    try {
      $health=Invoke-RestMethod http://127.0.0.1:5686/healthz/readiness -TimeoutSec 3
      $report=Invoke-RestMethod http://127.0.0.1:5687/report -TimeoutSec 3
      if ($health.status -eq 'ok') {
        $probe=Invoke-RestMethod http://127.0.0.1:5686/webhook/parcelcheck-tick -Method Post -TimeoutSec 15
        if ($null -ne $probe.checked) { $ready=$true; break }
      }
    } catch { Write-Host 'Waiting for ParcelCheck services...' }
    Start-Sleep -Seconds 3
  }
  if (!$ready) {throw 'Startup timed out. Inspect docker compose logs.'}
  if (@($report.orders.psobject.Properties | Where-Object MemberType -eq NoteProperty).Count -eq 0) {
    node demo.mjs
    if ($LASTEXITCODE -ne 0) {throw 'Synthetic seeding failed.'}
  }
  Write-Host 'Open http://127.0.0.1:5687/ for the order desk and http://127.0.0.1:5686/ for n8n.'
} finally {Pop-Location}
