@echo off
setlocal
title Echoes of Us - Install
cd /d "%~dp0"
echo.
echo  ============================================================
echo    ECHOES OF US  -  one-time setup
echo  ============================================================
echo.

rem ---- 1. Node.js ---------------------------------------------------------
where node >nul 2>nul
if errorlevel 1 (
  echo  Node.js is not installed yet. Installing it now...
  echo  ^(Windows may ask for permission - please click Yes.^)
  echo.
  where winget >nul 2>nul
  if errorlevel 1 goto :manual_node
  winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
  set "PATH=%PATH%;%ProgramFiles%\nodejs"
  where node >nul 2>nul
  if errorlevel 1 (
    echo.
    echo  Node.js was installed, but this window cannot see it yet.
    echo  Please CLOSE this window and double-click "1 - Install.bat" again.
    echo.
    pause
    exit /b 1
  )
)
for /f "delims=" %%v in ('node --version') do echo  Node.js %%v found.
echo.

rem ---- 2. Game parts ---------------------------------------------------------
echo  Downloading the game's building blocks (this can take a minute)...
set PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
call npm install --no-fund --no-audit
if errorlevel 1 goto :fail
echo.

rem ---- 3. Build ------------------------------------------------------------
echo  Building the game...
call npm run build
if errorlevel 1 goto :fail

echo.
echo  ============================================================
echo    All done!  Now double-click "2 - Play.bat" to play.
echo  ============================================================
echo.
pause
exit /b 0

:manual_node
echo  This computer cannot install Node.js automatically.
echo  Your browser will open the Node.js website now:
echo    1. Download the "LTS" version and install it (just click Next).
echo    2. Then double-click "1 - Install.bat" again.
echo.
start "" "https://nodejs.org/en/download"
pause
exit /b 1

:fail
echo.
echo  Something went wrong during setup (see the messages above).
echo  Check your internet connection and try again.
echo.
pause
exit /b 1
