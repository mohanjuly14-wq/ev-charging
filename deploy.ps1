# =====================================================================
# ⚡ EV Charging Tracker - PowerShell Auto Deployment Script
# =====================================================================

$ErrorActionPreference = "Continue"
$projectRoot = $PSScriptRoot

Write-Host "=====================================================================" -ForegroundColor Cyan
Write-Host " ⚡ EV Charging Tracker - Automated Google + GitHub Deployer" -ForegroundColor Cyan
Write-Host "=====================================================================" -ForegroundColor Cyan
Write-Host ""

# Step 1: Sync PWA Assets
Write-Host "[1/3] Synchronizing PWA assets..." -ForegroundColor Yellow
Copy-Item "$projectRoot\pwa\index.html" "$projectRoot\index.html" -Force
Copy-Item "$projectRoot\pwa\style.css" "$projectRoot\style.css" -Force
Copy-Item "$projectRoot\pwa\app.js" "$projectRoot\app.js" -Force
Copy-Item "$projectRoot\pwa\sw.js" "$projectRoot\sw.js" -Force
Copy-Item "$projectRoot\pwa\manifest.json" "$projectRoot\manifest.json" -Force
Copy-Item "$projectRoot\pwa\icon.svg" "$projectRoot\icon.svg" -Force
Copy-Item "$projectRoot\google-apps-script\Code.js" "$projectRoot\Code.js" -Force
Copy-Item "$projectRoot\google-apps-script\Code.js" "$projectRoot\google-apps-script\Code.gs" -Force
Write-Host "      PWA assets synced successfully." -ForegroundColor Green
Write-Host ""

# Step 2: Deploy Google Apps Script
Write-Host "[2/3] Deploying Google Apps Script Backend via Clasp..." -ForegroundColor Yellow
try {
    npx @google/clasp push --force
    npx @google/clasp deploy --description "Auto-deploy via PowerShell $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')"
    Write-Host "      Google Apps Script code deployed." -ForegroundColor Green
} catch {
    Write-Host "      [WARNING] Clasp deploy encountered an issue: $_" -ForegroundColor DarkYellow
}
Write-Host ""

# Step 3: Git Commit & Push to GitHub (Account pre-locked to mohanjuly14-wq)
Write-Host "[3/3] Committing and Pushing to GitHub (Auto-authenticated as mohanjuly14-wq)..." -ForegroundColor Yellow
git -C "$projectRoot" config user.name "mohanjuly14-wq"
git -C "$projectRoot" config credential.username "mohanjuly14-wq"
git -C "$projectRoot" remote set-url origin "https://mohanjuly14-wq@github.com/mohanjuly14-wq/ev-charging.git"

$timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
git -C "$projectRoot" add .
git -C "$projectRoot" commit -m "Auto deployment: $timestamp"
$pushResult = git -C "$projectRoot" push origin main

if ($LASTEXITCODE -eq 0) {
    Write-Host "      Pushed to GitHub main branch successfully (No prompt)." -ForegroundColor Green
} else {
    Write-Host "      [ERROR] Git push failed." -ForegroundColor Red
}

Write-Host ""
Write-Host "=====================================================================" -ForegroundColor Cyan
Write-Host " 🎉 DEPLOYMENT COMPLETED!" -ForegroundColor Green
Write-Host ""
Write-Host " 📱 Live PWA App:  https://mohanjuly14-wq.github.io/ev-charging/" -ForegroundColor White
Write-Host " 📁 GitHub Repo:   https://github.com/mohanjuly14-wq/ev-charging" -ForegroundColor White
Write-Host " ☁️ Google Sheet:  https://docs.google.com/spreadsheets/d/1NdgNUVjmNGV_NMQ-cP1p89B5dDfQEHcX6qHIA5oa3N8/edit" -ForegroundColor White
Write-Host "=====================================================================" -ForegroundColor Cyan
