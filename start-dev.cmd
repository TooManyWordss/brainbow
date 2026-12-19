@echo off
rem Brainbow local dev: double-click to run the app (:8765) and the API (:3001) in their own window.
rem Runs outside any editor or agent session, so the servers stay up until you close this window.
title Brainbow dev servers
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js 20+ is required: https://nodejs.org & pause & exit /b 1)
node scripts\dev.mjs %*
echo.
echo Servers stopped.
pause
