@echo off
setlocal EnableExtensions
title Nastor AI Studio - Setup
cd /d "%~dp0"

echo ============================================================
echo   NASTOR AI STUDIO - LUKULU HERITAGE RECORD HOUSE
echo   First-time setup and production build (Windows)
echo ============================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js not found. Installing the Node.js LTS release via winget...
  where winget >nul 2>nul
  if errorlevel 1 (
    echo Please install Node.js 20.19+ or 22.12+ from https://nodejs.org
    pause
    exit /b 1
  )
  winget install OpenJS.NodeJS.LTS -e --accept-package-agreements --accept-source-agreements
  if errorlevel 1 (
    echo Node.js installation failed. Install it manually from https://nodejs.org
    pause
    exit /b 1
  )
  set "PATH=%ProgramFiles%\nodejs;%LOCALAPPDATA%\Programs\nodejs;%PATH%"
)

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was installed but is not available in this terminal yet.
  echo Close this window, open it again, and run install.bat once more.
  pause
  exit /b 1
)
node --version

if not exist ".env" if exist ".env.example" (
  copy /Y ".env.example" ".env" >nul
  echo Created .env from .env.example. Add your local secrets if required.
)

echo.
echo Installing dependencies...
call npm install
if errorlevel 1 (
  echo Dependency installation failed. Check your internet connection and retry.
  pause
  exit /b 1
)

echo.
echo Building Nastor AI Studio...
call npm run build
if errorlevel 1 (
  echo Build failed. Review the errors above before launching.
  pause
  exit /b 1
)

if not exist "launch-nastor-studio.bat" (
  echo The everyday launcher file is missing.
  pause
  exit /b 1
)

echo.
echo Creating Desktop shortcut...
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$Wsh = New-Object -ComObject WScript.Shell;" ^
  "$Desktop = [Environment]::GetFolderPath('Desktop');" ^
  "$Lnk = $Wsh.CreateShortcut((Join-Path $Desktop 'Nastor AI Studio (Local).lnk'));" ^
  "$Lnk.TargetPath = Join-Path '%~dp0' 'launch-nastor-studio.bat';" ^
  "$Lnk.WorkingDirectory = '%~dp0';" ^
  "$Lnk.Description = 'Launch Nastor AI Studio locally';" ^
  "$Lnk.Save()"

if errorlevel 1 (
  echo Could not create the Desktop shortcut. You can still use launch-nastor-studio.bat.
)

echo.
echo Setup complete. Starting Nastor AI Studio...
call "%~dp0launch-nastor-studio.bat"
