@echo off
setlocal enabledelayedexpansion

echo        /\
echo       /  \
echo      / /\ \       [^>] AMIYO STUDIO
echo     / /  \ \          Professional Video Editor
echo    / /____\ \
echo   /_/      \_\
echo ==========================================
echo           Amiyo Studio
echo ==========================================

set "TARGET_DIR=%CD%"
set "STANDARD_DIR=%LOCALAPPDATA%\AmiyoStudio"
set "NATIVE_EXE="

rem Version request: say what is installed
set "ASK="
for %%a in (--version -v version) do if /i "%~1"=="%%a" set "ASK=1"
if defined ASK (
  set "VDIR=%STANDARD_DIR%"
  if exist "%CD%\bin\cli.js" set "VDIR=%CD%"
  if exist "!VDIR!\package.json" (
    for /f "tokens=2 delims=:, " %%v in ('findstr /c:"\"version\"" "!VDIR!\package.json"') do echo Installed Version: v%%~v
  ) else (
    echo Amiyo Studio is not installed.
  )
  exit /b 0
)

rem Check for modern native installation (1.0.0 or newer)
set "CANDIDATE="
if exist "%LOCALAPPDATA%\Programs\amiyo-studio\Amiyo Studio.exe" set "CANDIDATE=%LOCALAPPDATA%\Programs\amiyo-studio\Amiyo Studio.exe"
if not defined CANDIDATE if exist "%LOCALAPPDATA%\Programs\Amiyo Studio\Amiyo Studio.exe" set "CANDIDATE=%LOCALAPPDATA%\Programs\Amiyo Studio\Amiyo Studio.exe"

if defined CANDIDATE (
  for /f "usebackq delims=" %%v in (`powershell -NoProfile -Command "(Get-Item '%CANDIDATE%').VersionInfo.ProductVersion" 2^>nul`) do (
    set "EXE_VER=%%v"
  )
  if defined EXE_VER (
    for /f "tokens=1 delims=." %%m in ("!EXE_VER!") do (
      if %%m geq 1 set "NATIVE_EXE=!CANDIDATE!"
    )
  )
)

if defined NATIVE_EXE (
  set "TARGET_DIR=!CANDIDATE!\.."
  echo [OK] Detected modern desktop installation
  goto :setup_cmd
)

if exist "%TARGET_DIR%\index.html" if exist "%TARGET_DIR%\bin\cli.js" (
  echo [OK] Detected active workspace: %TARGET_DIR%
  goto :setup_cmd
)

if exist "%STANDARD_DIR%\index.html" (
  set "TARGET_DIR=%STANDARD_DIR%"
  echo [OK] Found Amiyo Studio installation at: !TARGET_DIR!
  if exist "%STANDARD_DIR%\.git" (
    echo [INFO] Pulling latest updates via git...
    cd /d "%STANDARD_DIR%"
    git fetch origin main >nul 2>&1 && git merge --ff-only FETCH_HEAD >nul 2>&1
    cd /d "%~dp0"
  )
  goto :setup_cmd
)

rem Not installed -> Download now
echo [INFO] Amiyo Studio is not installed on this system.
echo [INFO] Downloading and installing Amiyo Studio...
if not exist "%STANDARD_DIR%" mkdir "%STANDARD_DIR%"

where git >nul 2>&1
if %ERRORLEVEL% equ 0 (
  git clone --depth 1 https://github.com/A2004-a/amiyo-studio.git "%STANDARD_DIR%"
  if !ERRORLEVEL! equ 0 (
    set "TARGET_DIR=%STANDARD_DIR%"
    goto :setup_cmd
  )
)

set "ZIP_TEMP=%TEMP%\amiyo_main.zip"
curl -fsSL "https://github.com/A2004-a/amiyo-studio/archive/refs/heads/main.zip" -o "%ZIP_TEMP%"
if errorlevel 1 (
  echo [STOP] The download failed. Check your internet connection and run this again.
  exit /b 1
)
powershell -NoProfile -Command "Expand-Archive -Path '%ZIP_TEMP%' -DestinationPath '%TEMP%\amiyo_extract' -Force; Copy-Item -Path '%TEMP%\amiyo_extract\amiyo-studio-main\*' -Destination '%STANDARD_DIR%' -Recurse -Force; Remove-Item '%ZIP_TEMP%' -Force; Remove-Item '%TEMP%\amiyo_extract' -Recurse -Force"
set "TARGET_DIR=%STANDARD_DIR%"

:setup_cmd
if not exist "%USERPROFILE%\bin" mkdir "%USERPROFILE%\bin" >nul 2>&1
rem A one-line starter in the folders Windows looks in. It points at this copy, so it never goes out of date.
if exist "%TARGET_DIR%\bin\amiyo.cmd" (
  for %%d in ("%APPDATA%\npm" "%LOCALAPPDATA%\Microsoft\WindowsApps" "%USERPROFILE%\bin") do if exist "%%~d\" (
    >"%%~d\amiyo.cmd" echo @call "%TARGET_DIR%\bin\amiyo.cmd" %%*
    if exist "%%~d\amiyo.ps1" del "%%~d\amiyo.ps1" >nul 2>&1
  )
)
powershell -NoProfile -ExecutionPolicy Bypass -Command "$p = [Environment]::GetEnvironmentVariable('Path', 'User'); if ($p -notlike '*%TARGET_DIR%\bin*') { [Environment]::SetEnvironmentVariable('Path', '%TARGET_DIR%\bin;' + $p, 'User') }" >nul 2>&1

:launch
echo [-^>] Directly opening Amiyo Studio...
if defined NATIVE_EXE (
  start "" "!NATIVE_EXE!"
  exit /b 0
)
where node >nul 2>&1
if %ERRORLEVEL% equ 0 (
  if exist "%TARGET_DIR%\bin\cli.js" (
    echo [OK] Starting...
    node "%TARGET_DIR%\bin\cli.js"
    exit /b !ERRORLEVEL!
  )
)

echo [OK] Opening in default browser...
start "" "%TARGET_DIR%\index.html"
exit /b 0
