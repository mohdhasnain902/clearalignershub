#!/usr/bin/env pwsh
# ClearAlignersHub — Docker Startup Script for Windows
# Just right-click and "Run with PowerShell"

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  ClearAlignersHub — Docker Startup" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan

# Check if Docker is running
$dockerStatus = docker ps 2>&1
if ($LASTEXITCODE -ne 0) {
    Write-Host "ERROR: Docker Desktop is not running." -ForegroundColor Red
    Write-Host "Please start Docker Desktop first, then run this script again." -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
}

Write-Host "Docker Desktop is running." -ForegroundColor Green

# Generate a hex secret of the given length from GUIDs (no extra modules).
function New-HexSecret([int]$hexChars) {
    $s = ([guid]::NewGuid().ToString("N") + [guid]::NewGuid().ToString("N"))
    return $s.Substring(0, $hexChars)
}

# N-01: create .env from the tracked template and generate real secrets — the
# backend refuses to start without JWT_SECRET.
if (-Not (Test-Path ".env")) {
    if (-Not (Test-Path ".env.docker.example")) {
        Write-Host "ERROR: .env.docker.example is missing — cannot create .env." -ForegroundColor Red
        Read-Host "Press Enter to exit"
        exit 1
    }
    Write-Host "Creating .env with freshly generated secrets..." -ForegroundColor Yellow
    $dbPw = New-HexSecret 32
    $jwt = New-HexSecret 64
    $refresh = New-HexSecret 64
    (Get-Content ".env.docker.example") `
        -replace '^POSTGRES_PASSWORD=.*', "POSTGRES_PASSWORD=$dbPw" `
        -replace '^DATABASE_URL=.*', "DATABASE_URL=postgresql://clearalignershub:$dbPw@db:5432/clearalignershub?schema=public" `
        -replace '^JWT_SECRET=.*', "JWT_SECRET=$jwt" `
        -replace '^JWT_REFRESH_SECRET=.*', "JWT_REFRESH_SECRET=$refresh" |
        Set-Content ".env" -Encoding ASCII
}

# Uploads live in the `uploads` named volume (N-04) — no host folder to create.

# Build and start all services
Write-Host "Building and starting ClearAlignersHub (this may take 5-10 minutes first time)..." -ForegroundColor Yellow
docker compose up -d --build

if ($LASTEXITCODE -eq 0) {
    Write-Host "" -ForegroundColor Cyan
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host "  ClearAlignersHub is running!" -ForegroundColor Green
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "  Dashboard:    http://localhost" -ForegroundColor Yellow
    Write-Host "  Landing:      http://localhost:81" -ForegroundColor Yellow
    Write-Host "  API:          http://localhost:4000" -ForegroundColor Yellow
    Write-Host "  Health:       http://localhost/api/health" -ForegroundColor Yellow
    Write-Host ""
    Write-Host "  Login credentials:" -ForegroundColor Yellow
    Write-Host "    Super Admin:    super@clearalignershub.test / E2eShellPass123!" -ForegroundColor Yellow
    Write-Host "    Planner:        demo-planner@demo.test / E2eShellPass123!" -ForegroundColor Yellow
    Write-Host "    Client:         demo-client@demo.test / E2eShellPass123!" -ForegroundColor Yellow
    Write-Host ""
    Write-Host "  Useful commands:" -ForegroundColor Yellow
    Write-Host "    Stop:           docker compose down" -ForegroundColor Yellow
    Write-Host "    View logs:      docker compose logs -f" -ForegroundColor Yellow
    Write-Host "    Restart:        docker compose restart" -ForegroundColor Yellow
    Write-Host ""
    Write-Host "========================================" -ForegroundColor Cyan
} else {
    Write-Host "" -ForegroundColor Red
    Write-Host "ERROR: Failed to start ClearAlignersHub." -ForegroundColor Red
    Write-Host "Check the error messages above." -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
}