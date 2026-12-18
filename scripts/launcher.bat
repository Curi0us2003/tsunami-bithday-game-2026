@echo off
setlocal
title Echoes of Us
cd /d "%~dp0.."

rem ============================================================================
rem  ECHOES OF US - run by "Echoes of Us.exe" (in the folder above). Can also be run directly.
rem  The first time, it installs what the game needs (Node.js + the game's parts).
rem  After that it skips straight to the game.
rem ============================================================================

rem ---- 1. Node.js (installed once) --------------------------------------------
where node >nul 2>nul
if not errorlevel 1 goto :have_node
if exist "%ProgramFiles%\nodejs\node.exe" (
  set "PATH=%PATH%;%ProgramFiles%\nodejs"
  goto :have_node
)
echo.
echo  First-time setup: installing Node.js (the engine the game runs on)...
echo  If Windows asks for permission, please click Yes.
echo.
where winget >nul 2>nul
if errorlevel 1 goto :manual_node
winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
set "PATH=%PATH%;%ProgramFiles%\nodejs"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Node.js was installed, but this window cannot see it yet.
  echo  Please CLOSE this window and double-click "Echoes of Us" again.
  echo.
  pause
  exit /b 1
)

:have_node
rem ---- 2. The game's parts (installed once) ------------------------------------
if exist "node_modules\.bin\vite.cmd" goto :build
echo.
echo  First-time setup: downloading the game's parts (this can take a minute)...
echo.
set PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
call npm install --no-fund --no-audit
if errorlevel 1 goto :fail

:build
rem ---- 3. Build (quick - includes any edits to your photos and messages) -------
echo  Preparing the game...
call npm run build >nul 2>nul
if errorlevel 1 (
  if not exist "dist\index.html" goto :fail
  echo  ^(Could not rebuild - playing the last working version.^)
)

rem ---- 4. Play -----------------------------------------------------------------
node scripts\play.mjs
echo.
pause
exit /b 0

:manual_node
echo  This computer cannot install Node.js automatically.
echo  Your browser will open the Node.js website now:
echo    1. Download the "LTS" version and install it (just click Next).
echo    2. Then double-click "Echoes of Us" again.
echo.
start "" "https://nodejs.org/en/download"
pause
exit /b 1

:fail
echo.
echo  Something went wrong while setting up the game (see the messages above).
echo  Check your internet connection and double-click "Echoes of Us" again.
echo.
pause
exit /b 1
