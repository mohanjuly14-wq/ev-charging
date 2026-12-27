@echo off
setlocal enabledelayedexpansion
title EV Charging Tracker - Auto Deployer (Google Apps Script + GitHub)

echo =====================================================================
echo  ⚡ EV Charging Tracker - Full Auto Deployment Script
echo =====================================================================
echo.

cd /d "%~dp0"

echo [1/3] Synchronizing PWA files to root...
copy /Y "pwa\index.html" "index.html" >nul
copy /Y "pwa\style.css" "style.css" >nul
copy /Y "pwa\app.js" "app.js" >nul
copy /Y "pwa\sw.js" "sw.js" >nul
copy /Y "pwa\manifest.json" "manifest.json" >nul
copy /Y "pwa\icon.svg" "icon.svg" >nul
copy /Y "google-apps-script\Code.js" "Code.js" >nul
copy /Y "google-apps-script\Code.js" "google-apps-script\Code.gs" >nul
echo       PWA files synchronized.
echo.

echo [2/3] Deploying Google Apps Script Backend...
call npx @google/clasp push --force
if %ERRORLEVEL% equ 0 (
    echo       Pushing deployment to Google Apps Script...
    call npx @google/clasp deploy --description "Auto Deploy from deploy.bat"
    echo       Google Apps Script deployed successfully!
) else (
    echo       [WARNING] Clasp push skipped or requires authorization. Continuing to GitHub...
)
echo.

echo [3/3] Committing and Pushing to GitHub Pages...
git config user.name "mohanjuly14-wq"
git config credential.username "mohanjuly14-wq"
git remote set-url origin https://mohanjuly14-wq@github.com/mohanjuly14-wq/ev-charging.git

set COMMIT_MSG=Auto-deploy updates: %date% %time%
git add .
git commit -m "%COMMIT_MSG%"
git push origin main
if %ERRORLEVEL% equ 0 (
    echo       GitHub repository and Pages updated successfully!
) else (
    echo       [ERROR] GitHub push failed.
)
echo.

echo =====================================================================
echo  🎉 DEPLOYMENT COMPLETE!
echo.
echo  📱 Live PWA App: https://mohanjuly14-wq.github.io/ev-charging/
echo  📁 GitHub Repo:  https://github.com/mohanjuly14-wq/ev-charging
echo  ☁️ Google Sheet: https://docs.google.com/spreadsheets/d/1NdgNUVjmNGV_NMQ-cP1p89B5dDfQEHcX6qHIA5oa3N8/edit
echo =====================================================================
echo.
pause
