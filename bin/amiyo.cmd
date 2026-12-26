@echo off
setlocal enabledelayedexpansion

rem Where is Amiyo Studio? Next to this file, or in one of the places the installers use
set "APP_DIR=%~dp0.."
if not exist "%APP_DIR%\index.html" (
  if exist "%LOCALAPPDATA%\AmiyoStudio\index.html" (
    set "APP_DIR=%LOCALAPPDATA%\AmiyoStudio"
  ) else if exist "%USERPROFILE%\amiyo-studio\index.html" (
    set "APP_DIR=%USERPROFILE%\amiyo-studio"
  )
)

if "%~1"=="" goto :open_app

rem With Node.js, every command runs the same code as on a Mac or Linux
where node >nul 2>&1
if errorlevel 1 goto :no_node
if not exist "%APP_DIR%\bin\cli.js" goto :no_node
node "%APP_DIR%\bin\cli.js" %*
exit /b %ERRORLEVEL%

:no_node
for %%a in (--version -v version -version /v) do if /i "%~1"=="%%a" goto :show_version
for %%a in (update upgrade --update) do if /i "%~1"=="%%a" goto :do_update
for %%a in (--help -h help -help /?) do if /i "%~1"=="%%a" goto :show_help
echo [STOP] "amiyo %~1" needs Node.js. Get it from https://nodejs.org
exit /b 1

:open_app
rem The desktop app, when it is installed (1.0.0 or newer)
set "NATIVE_EXE="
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
  start "" "!NATIVE_EXE!"
  exit /b 0
)

where node >nul 2>&1
if errorlevel 1 goto :in_browser
if not exist "%APP_DIR%\bin\cli.js" goto :in_browser
node "%APP_DIR%\bin\cli.js"
exit /b %ERRORLEVEL%

:in_browser
if not exist "%APP_DIR%\index.html" (
  echo [STOP] Amiyo Studio was not found on this computer.
  exit /b 1
)
echo Opening Amiyo Studio...
start "" "%APP_DIR%\index.html"
exit /b 0

:show_version
set "V="
if exist "%APP_DIR%\package.json" for /f "tokens=2 delims=:, " %%v in ('findstr /c:"\"version\"" "%APP_DIR%\package.json"') do if not defined V set "V=%%~v"
if defined V (echo Amiyo Studio v%V%) else (echo Amiyo Studio)
exit /b 0

:show_help
echo Amiyo Studio
echo.
echo Usage:
echo   amiyo                 Directly open Amiyo Studio
echo   amiyo update          Update existing installation to latest version
echo   amiyo --version, -v   Show installed version
echo   amiyo --help, -h      Show help message
echo   amiyo -p 8080         Start local server on port 8080
echo.
exit /b 0

:do_update
if exist "%APP_DIR%\update.cmd" (
  call "%APP_DIR%\update.cmd"
  exit /b !ERRORLEVEL!
)
echo [STOP] Amiyo Studio was not found, so nothing was updated.
exit /b 1
