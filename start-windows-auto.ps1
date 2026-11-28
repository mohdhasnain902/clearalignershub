#!/usr/bin/env pwsh
# ClearAlignersHub — Auto-Download & Run Script for Windows
# Downloads from PRIVATE GitHub repo using Personal Access Token
# Just right-click and "Run with PowerShell"

# ============================================================================
# PASTE YOUR GITHUB PERSONAL ACCESS TOKEN HERE (between the quotes)
# Get it from: GitHub Settings → Developer settings → Personal access tokens
# → Fine-grained tokens → New token → Select repo: clearalignershub → Read access
# ============================================================================
$githubToken = "YOUR_TOKEN_HERE"
# ============================================================================

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  ClearAlignersHub — Auto Installer" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan

# Check if Docker is running
Write-Host "Checking Docker Desktop..." -ForegroundColor Yellow
try {
    docker ps > $null 2>&1
    if ($LASTEXITCODE -ne 0) {
        Write-Host "ERROR: Docker Desktop is not running." -ForegroundColor Red
        Write-Host "Please start Docker Desktop first, then run this script again." -ForegroundColor Red
        Read-Host "Press Enter to exit"
        exit 1
    }
} catch {
    Write-Host "ERROR: Docker Desktop is not running." -ForegroundColor Red
    Write-Host "Please start Docker Desktop first, then run this script again." -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
}
Write-Host "Docker Desktop is running." -ForegroundColor Green

# Download folder
$downloadDir = Join-Path $env:TEMP "clearalignershub"
$zipPath = Join-Path $env:TEMP "clearalignershub.zip"
$repoUrl = "https://github.com/mohdhasnain902/clearalignershub/archive/refs/heads/main.zip"

# Clean up any previous download
if (Test-Path $zipPath) { Remove-Item $zipPath -Force }
if (Test-Path $downloadDir) { Remove-Item $downloadDir -Recurse -Force }

# Download from GitHub (private repo with token)
Write-Host "Downloading ClearAlignersHub from GitHub..." -ForegroundColor Yellow
try {
    $headers = @{ Authorization = "token $githubToken" }
    Invoke-WebRequest -Uri $repoUrl -Headers $headers -OutFile $zipPath -TimeoutSec 120
    Write-Host "Download complete." -ForegroundColor Green
} catch {
    Write-Host "ERROR: Failed to download from GitHub." -ForegroundColor Red
    Write-Host "Error: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "Make sure your GitHub token is valid and has read access to this repo." -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
}

# Extract ZIP
Write-Host "Extracting files..." -ForegroundColor Yellow
Expand-Archive -Path $zipPath -DestinationPath $downloadDir -Force

# Find the extracted folder (GitHub adds -main suffix)
$extractedFolder = Join-Path $downloadDir "clearalignershub-main"
if (-Not (Test-Path $extractedFolder)) {
    # Try to find the extracted folder
    $folders = Get-ChildItem $downloadDir -Directory
    if ($folders.Count -gt 0) {
        $extractedFolder = $folders[0].FullName
    } else {
        Write-Host "ERROR: Failed to extract files." -ForegroundColor Red
        Read-Host "Press Enter to exit"
        exit 1
    }
}

# Copy .env.docker to .env if .env doesn't exist
$envFile = Join-Path $extractedFolder ".env"
$envTemplate = Join-Path $extractedFolder ".env.docker"
if (-Not (Test-Path $envFile)) {
    if (Test-Path $envTemplate) {
        Write-Host "Creating .env file from template..." -ForegroundColor Yellow
        Copy-Item $envTemplate $envFile
    }
}

# Create storage directory
$storageDir = Join-Path $extractedFolder "storage"
if (-Not (Test-Path $storageDir)) {
    New-Item -ItemType Directory -Path $storageDir | Out-Null
}

# Build and start
Write-Host "Building and starting ClearAlignersHub (this may take 5-10 minutes first time)..." -ForegroundColor Yellow
Push-Location $extractedFolder
docker compose up -d --build
$exitCode = $LASTEXITCODE
Pop-Location

if ($exitCode -eq 0) {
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
    Write-Host "  Stop:   docker compose down" -ForegroundColor Yellow
    Write-Host "  Logs:   docker compose logs -f" -ForegroundColor Yellow
    Write-Host ""
    Write-Host "========================================" -ForegroundColor Cyan
} else {
    Write-Host "" -ForegroundColor Red
    Write-Host "ERROR: Failed to start ClearAlignersHub." -ForegroundColor Red
    Write-Host "Check the error messages above." -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
}