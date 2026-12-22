@echo off
setlocal EnableExtensions
title Nastor AI Studio
cd /d "%~dp0"

if not exist "node_modules\tsx\dist\cli.mjs" (
  echo Nastor AI Studio is not installed yet.
  echo Please run install.bat once to install dependencies and build the app.
  pause
  exit /b 1
)
if not exist "dist\index.html" (
  echo The production build is missing.
  echo Please run install.bat to rebuild Nastor AI Studio.
  pause
  exit /b 1
)

:: Reuse an already-running Nastor server instead of starting a duplicate.
powershell -NoProfile -ExecutionPolicy Bypass -Command "try { $r = Invoke-RestMethod -Uri 'http://127.0.0.1:3000/api/health' -TimeoutSec 2; if ($r.ok -eq $true) { exit 0 } } catch {}; exit 1" >nul 2>&1
if not errorlevel 1 goto :open_app

echo Starting Nastor AI Studio server...
start "Nastor AI Studio Server" /min cmd /c "cd /d ""%~dp0"" && set NODE_ENV=production&& npm start"

:: Wait up to 30 seconds for the health endpoint before opening the browser.
for /L %%I in (1,1,30) do (
  powershell -NoProfile -ExecutionPolicy Bypass -Command "try { $r = Invoke-RestMethod -Uri 'http://127.0.0.1:3000/api/health' -TimeoutSec 2; if ($r.ok -eq $true) { exit 0 } } catch {}; exit 1" >nul 2>&1
  if not errorlevel 1 goto :open_app
  timeout /t 1 /nobreak >nul
)

echo Nastor AI Studio did not become ready within 30 seconds.
echo Check the Nastor AI Studio Server window for startup errors.
pause
exit /b 1

:open_app
echo Nastor AI Studio is ready.
start "" "http://localhost:3000"
exit /b 0
