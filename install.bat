@echo off
setlocal EnableExtensions
title Nastor AI Studio - One-Click Local Setup & Launch
cd /d "%~dp0"

echo ============================================================
echo   NASTOR AI STUDIO - LUKULU HERITAGE RECORD HOUSE
echo   Easy Local Computer Setup (Windows)
echo ============================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [1/4] Node.js not found. Installing Node.js LTS via winget...
  where winget >nul 2>nul
  if errorlevel 1 (
    echo Please install Node.js 20 LTS from https://nodejs.org and run install.bat again.
    pause
    exit /b 1
  )
  winget install OpenJS.NodeJS.LTS -e --accept-package-agreements --accept-source-agreements
  set "PATH=%ProgramFiles%\nodejs;%PATH%"
) else (
  echo [1/4] Node.js detected.
)

if not exist ".env" if exist ".env.example" (
  copy /Y ".env.example" ".env" >nul
  echo [2/4] Created .env from .env.example.
) else (
  echo [2/4] Environment file ready.
)

echo [3/4] Installing dependencies and building Nastor AI Studio...
call npm install
if errorlevel 1 (
  echo Dependency installation failed. Check your internet connection and retry.
  pause
  exit /b 1
)

call npm run build
if errorlevel 1 (
  echo Build failed.
  pause
  exit /b 1
)

:: Create Desktop shortcut for launching local server + standalone app window
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$Wsh = New-Object -ComObject WScript.Shell;" ^
  "$Desktop = [Environment]::GetFolderPath('Desktop');" ^
  "$Lnk = $Wsh.CreateShortcut((Join-Path $Desktop 'Nastor AI Studio (Local).lnk'));" ^
  "$Lnk.TargetPath = '%~dp0install.bat';" ^
  "$Lnk.WorkingDirectory = '%~dp0';" ^
  "$Lnk.Description = 'Launch Nastor AI Studio locally on port 3000';" ^
  "$Lnk.Save()"

echo [4/4] Starting Nastor AI Studio on http://localhost:3000 ...
start "" cmd /c "timeout /t 3 >nul && start "" http://localhost:3000"
set NODE_ENV=production
call npx tsx server.ts
