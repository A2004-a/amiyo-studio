@echo off
setlocal enabledelayedexpansion

echo        /\
echo       /  \
echo      / /\ \       [^>] AMIYO STUDIO UPDATER
echo     / /  \ \          Updating old version to latest release...
echo    / /____\ \
echo   /_/      \_\
echo ==========================================
echo        Amiyo Studio Auto-Updater
echo ==========================================

set "TARGET_DIR=%CD%"
set "STANDARD_DIR=%LOCALAPPDATA%\AmiyoStudio"

if exist "%CD%\index.html" if exist "%CD%\bin\cli.js" (
  set "TARGET_DIR=%CD%"
  goto :do_update
)

rem the folder this file is in, when it was started by "amiyo update" from somewhere else
if exist "%~dp0index.html" if exist "%~dp0bin\cli.js" (
  set "TARGET_DIR=%~dp0."
  goto :do_update
)

if exist "%STANDARD_DIR%\index.html" (
  set "TARGET_DIR=%STANDARD_DIR%"
  goto :do_update
)

echo [STOP] Amiyo Studio is not installed here, so there is nothing to update.
exit /b 1

:do_update
echo [INFO] Updating installation at: %TARGET_DIR%

rem A copy that can update itself does so: same checks as on a Mac or Linux
if not exist "%TARGET_DIR%\terminal\commands\update.js" goto :by_hand
where node >nul 2>&1
if errorlevel 1 goto :by_hand
node "%TARGET_DIR%\bin\cli.js" update
exit /b %ERRORLEVEL%

:by_hand
if exist "%TARGET_DIR%\.git" (
  pushd "%TARGET_DIR%"
  rem Only ever move forward: changed files and other branches are left alone
  set "DIRTY="
  for /f "delims=" %%s in ('git status --porcelain') do set "DIRTY=1"
  if defined DIRTY (
    popd
    echo [STOP] You have changed files that are not committed. Nothing was updated.
    exit /b 1
  )
  set "BRANCH="
  for /f "delims=" %%b in ('git rev-parse --abbrev-ref HEAD') do set "BRANCH=%%b"
  if not "!BRANCH!"=="main" (
    popd
    echo [STOP] This copy is on the branch !BRANCH!, not main. Nothing was updated.
    exit /b 1
  )
  git fetch origin main >nul 2>&1 && git merge --ff-only FETCH_HEAD >nul 2>&1
  if errorlevel 1 (
    popd
    echo [STOP] It could not be updated. Nothing was changed.
    exit /b 1
  )
  popd
  echo [OK] Updated successfully via git
  goto :finish
)

echo [INFO] Downloading latest archive from GitHub...
set "ZIP_TEMP=%TEMP%\amiyo_update.zip"
curl -fsSL "https://github.com/A2004-a/amiyo-studio/archive/refs/heads/main.zip" -o "%ZIP_TEMP%"
if errorlevel 1 (
  echo [STOP] The download failed. Nothing was changed.
  exit /b 1
)
powershell -NoProfile -Command "$ErrorActionPreference = 'Stop'; Expand-Archive -Path '%ZIP_TEMP%' -DestinationPath '%TEMP%\amiyo_update_ext' -Force; Copy-Item -Path '%TEMP%\amiyo_update_ext\amiyo-studio-main\*' -Destination '%TARGET_DIR%' -Recurse -Force; Remove-Item '%ZIP_TEMP%' -Force; Remove-Item '%TEMP%\amiyo_update_ext' -Recurse -Force"
if errorlevel 1 (
  echo [STOP] The download could not be unpacked. Run this again.
  exit /b 1
)
echo [OK] Updated successfully from release archive!

:finish
rem A one-line starter in the folders Windows looks in. It points at this copy, so it never goes out of date.
if exist "%TARGET_DIR%\bin\amiyo.cmd" (
  for %%d in ("%APPDATA%\npm" "%LOCALAPPDATA%\Microsoft\WindowsApps" "%USERPROFILE%\bin") do if exist "%%~d\" (
    >"%%~d\amiyo.cmd" echo @call "%TARGET_DIR%\bin\amiyo.cmd" %%*
    if exist "%%~d\amiyo.ps1" del "%%~d\amiyo.ps1" >nul 2>&1
  )
)

echo.
echo ==========================================
echo   [OK] Amiyo Studio Updated Successfully!
echo ==========================================
echo To open Amiyo Studio now, run:
echo   amiyo
exit /b 0
