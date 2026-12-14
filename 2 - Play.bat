@echo off
setlocal
title Echoes of Us
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Node.js is not installed. Please double-click "1 - Install.bat" first.
  echo.
  pause
  exit /b 1
)

rem Rebuild quickly so any edits to the config or photos are included.
if exist "node_modules\" (
  echo  Preparing the game...
  call npm run build >nul 2>nul
  if errorlevel 1 echo  ^(Could not rebuild - playing the last working version.^)
)

if not exist "dist\index.html" (
  echo.
  echo  The game is not set up yet. Please double-click "1 - Install.bat" first.
  echo.
  pause
  exit /b 1
)

node scripts\play.mjs
echo.
pause
