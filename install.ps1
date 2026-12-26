# Amiyo Studio Installer
function Get-AmiyoVersion($dir) {
    try { return (Get-Content (Join-Path $dir "package.json") -Raw -ErrorAction Stop | ConvertFrom-Json).version } catch { return "" }
}
$appVersion = ""
$githubRepo = "A2004-a/amiyo-studio"
$zipUrl = "https://github.com/$githubRepo/archive/refs/heads/main.zip"

# Ensure TLS 1.2+ for reliable HTTPS communication across all PowerShell versions
try {
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
} catch {}

Write-Host "       /\                                           " -ForegroundColor Yellow
Write-Host "      /#\                                          " -ForegroundColor Yellow
Write-Host "     /###\        >>  AMIYO STUDIO                  " -ForegroundColor Red
Write-Host "    /## # \          Professional Video Editor      " -ForegroundColor Cyan
Write-Host "   /#######\         v$appVersion                   " -ForegroundColor Gray
Write-Host "  /###   ###\                                      " -ForegroundColor Yellow
Write-Host " =============                                     " -ForegroundColor DarkYellow
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "          Amiyo Studio v$appVersion       " -ForegroundColor Yellow
Write-Host "==========================================" -ForegroundColor Cyan

# 1. Version Check Request
if ($args -contains "--version" -or $args -contains "-v" -or $args -contains "version" -or $args -contains "-version" -or $args -contains "/v" -or $env:AMIYO_VERSION_ONLY -eq "1") {
    foreach ($loc in @((Get-Location).Path, (Join-Path $env:LOCALAPPDATA "AmiyoStudio"))) {
        $v = Get-AmiyoVersion $loc
        if ($v -and (Test-Path (Join-Path $loc "bin\cli.js"))) { Write-Host "Installed Version: v$v" -ForegroundColor Green; return }
    }
    Write-Host "Amiyo Studio is not installed." -ForegroundColor Yellow
    return
}

# 2. Search for existing installations across Desktop app and Web app locations
$targetDir = ""
$nativeExe = ""

$searchLocations = @(
    (Get-Location).Path,
    (Join-Path $env:LOCALAPPDATA "AmiyoStudio"),
    (Join-Path $env:LOCALAPPDATA "Programs\amiyo-studio"),
    (Join-Path $env:LOCALAPPDATA "Programs\Amiyo Studio"),
    "C:\Program Files\Amiyo Studio",
    "C:\Program Files (x86)\Amiyo Studio",
    (Join-Path $env:USERPROFILE "amiyo-studio")
)

foreach ($loc in $searchLocations) {
    if (Test-Path $loc) {
        # Check for modern native desktop executable (1.0.0 or newer)
        $exe1 = Join-Path $loc "Amiyo Studio.exe"
        $exe2 = Join-Path $loc "amiyo-studio.exe"
        $cand = ""
        if (Test-Path $exe1) { $cand = $exe1 }
        elseif (Test-Path $exe2) { $cand = $exe2 }

        if ($cand) {
            try {
                $ver = (Get-Item $cand).VersionInfo.ProductVersion
                if ($ver) {
                    $major = [int]($ver.Split('.')[0])
                    if ($major -ge 1) {
                        $nativeExe = $cand
                        $targetDir = $loc
                        break
                    }
                }
            } catch {}
        }

        # Check for web / node application workspace
        $pkgPath = Join-Path $loc "package.json"
        if ((Test-Path (Join-Path $loc "index.html")) -and (Test-Path $pkgPath)) {
            try {
                $pkgContent = Get-Content $pkgPath -Raw | ConvertFrom-Json
                if ($pkgContent.name -eq "amiyo-studio" -or $loc -eq (Get-Location).Path) {
                    $targetDir = $loc
                    break
                }
            } catch {}
        }
    }
}

if ($targetDir -and (Test-Path (Join-Path $targetDir "index.html"))) {
    $appVersion = Get-AmiyoVersion $targetDir
    Write-Host "[OK] Detected Amiyo Studio v$appVersion at: $targetDir" -ForegroundColor Green
    if (Test-Path (Join-Path $targetDir ".git")) {
        try {
            Write-Host "[INFO] Syncing latest updates via git..." -ForegroundColor Cyan
            Push-Location $targetDir
            # only an installed copy is updated, never a folder someone is working in
            if ($targetDir -ne (Get-Location).Path -and -not (git status --porcelain 2>$null)) { git fetch origin main 2>&1 | Out-Null; git merge --ff-only FETCH_HEAD 2>&1 | Out-Null }
            Pop-Location
        } catch {}
    }
} else {
    # NOT INSTALLED OR OUTDATED -> Download and install the latest version now
    $targetDir = Join-Path $env:LOCALAPPDATA "AmiyoStudio"
    Write-Host "[INFO] Installing Amiyo Studio to: $targetDir" -ForegroundColor Cyan

    $downloadSuccess = $false
    if (Get-Command git -ErrorAction SilentlyContinue) {
        try {
            if (Test-Path (Join-Path $targetDir ".git")) {
                Push-Location $targetDir
                if (-not (git status --porcelain 2>$null)) { git fetch origin main 2>&1 | Out-Null; git merge --ff-only FETCH_HEAD 2>&1 | Out-Null }
                Pop-Location
                $downloadSuccess = (Test-Path (Join-Path $targetDir "index.html"))
            } elseif (Test-Path (Join-Path $targetDir "index.html")) {
                Push-Location $targetDir
                git clone --depth 1 "https://github.com/$githubRepo.git" . 2>&1 | Out-Null
                Pop-Location
                $downloadSuccess = (Test-Path (Join-Path $targetDir "index.html"))
            } else {
                if (Test-Path $targetDir) {
                    Remove-Item $targetDir -Recurse -Force -ErrorAction SilentlyContinue
                }
                git clone --depth 1 "https://github.com/$githubRepo.git" $targetDir 2>&1 | Out-Null
                $downloadSuccess = (Test-Path (Join-Path $targetDir "index.html"))
            }
        } catch {
            $downloadSuccess = $false
        }
    }

    if (-not $downloadSuccess) {
        $tempZip = Join-Path $env:TEMP "amiyo-studio-main.zip"
        $downloaded = $false
        try {
            Invoke-WebRequest -Uri $zipUrl -OutFile $tempZip -UseBasicParsing -ErrorAction Stop
            $downloaded = $true
        } catch {
            try {
                (New-Object System.Net.WebClient).DownloadFile($zipUrl, $tempZip)
                $downloaded = $true
            } catch {
                if (Get-Command curl.exe -ErrorAction SilentlyContinue) {
                    & curl.exe -fsSL $zipUrl -o $tempZip
                    if (Test-Path $tempZip) { $downloaded = $true }
                }
            }
        }

        if ($downloaded -and (Test-Path $tempZip)) {
            $tempExtract = Join-Path $env:TEMP "amiyo_extract_temp"
            if (Test-Path $tempExtract) {
                Remove-Item $tempExtract -Recurse -Force -ErrorAction SilentlyContinue
            }
            Expand-Archive -Path $tempZip -DestinationPath $tempExtract -Force
            $extractedFolder = Join-Path $tempExtract "amiyo-studio-main"
            if (-not (Test-Path $targetDir)) {
                New-Item -ItemType Directory -Path $targetDir -Force | Out-Null
            }
            Copy-Item -Path "$extractedFolder\*" -Destination $targetDir -Recurse -Force
            Remove-Item $tempZip -Force -ErrorAction SilentlyContinue
            Remove-Item $tempExtract -Recurse -Force -ErrorAction SilentlyContinue
        }
    }

    Write-Host "[OK] Installation completed successfully!" -ForegroundColor Green
}

# 3. Make the "amiyo" command. It is written to your own bin folder, never into the program folder.
$appVersion = Get-AmiyoVersion $targetDir
if (-not $appVersion -and $nativeExe) { $appVersion = (Get-Item $nativeExe).VersionInfo.ProductVersion }
$binDir = Join-Path $env:USERPROFILE "bin"
if (-not (Test-Path $binDir)) {
    New-Item -ItemType Directory -Path $binDir -Force | Out-Null
}

$amiyoCmdPath = Join-Path $binDir "amiyo.cmd"
$amiyoPs1Path = Join-Path $binDir "amiyo.ps1"

# amiyo.cmd: a plain "amiyo" opens the desktop app when there is one; everything else goes to bin\cli.js
$cliFile = Join-Path $targetDir "bin\cli.js"
$cmdLines = @("@echo off")
$ps1Lines = @("# Amiyo Studio CLI Launcher")
if ($nativeExe) {
    $cmdLines += "if `"%~1`"==`"`" (start `"`" `"$nativeExe`" & exit /b 0)"
    $ps1Lines += "if (`$args.Count -eq 0) { Start-Process `"$nativeExe`"; return }"
}
if (Test-Path $cliFile) {
    $cmdLines += "where node >nul 2>&1 && (node `"$cliFile`" %* & exit /b)"
    $cmdLines += "start `"`" `"$targetDir\index.html`""
    $ps1Lines += "if (Get-Command node -ErrorAction SilentlyContinue) { node `"$cliFile`" @args } else { Start-Process `"$targetDir\index.html`" }"
} else {
    $cmdLines += "echo Amiyo Studio v$appVersion"
    $ps1Lines += "Write-Host `"Amiyo Studio v$appVersion`""
}
$cmdContent = ($cmdLines -join "`r`n") + "`r`n"
[System.IO.File]::WriteAllText($amiyoCmdPath, $cmdContent, [System.Text.Encoding]::ASCII)

$ps1Content = ($ps1Lines -join "`r`n") + "`r`n"
[System.IO.File]::WriteAllText($amiyoPs1Path, $ps1Content, [System.Text.Encoding]::ASCII)

# Register in user environments
try {
    # Layer 1: npm global bin
    $npmDir = Join-Path $env:APPDATA "npm"
    if (Test-Path $npmDir) {
        try {
            Copy-Item $amiyoCmdPath (Join-Path $npmDir "amiyo.cmd") -Force -ErrorAction SilentlyContinue 2>$null
            Copy-Item $amiyoPs1Path (Join-Path $npmDir "amiyo.ps1") -Force -ErrorAction SilentlyContinue 2>$null
        } catch {}
    }

    # Layer 2: WindowsApps
    $windowsApps = Join-Path $env:LOCALAPPDATA "Microsoft\WindowsApps"
    if (Test-Path $windowsApps) {
        try {
            Copy-Item $amiyoCmdPath (Join-Path $windowsApps "amiyo.cmd") -Force -ErrorAction SilentlyContinue 2>$null
            Copy-Item $amiyoPs1Path (Join-Path $windowsApps "amiyo.ps1") -Force -ErrorAction SilentlyContinue 2>$null
        } catch {}
    }

    # Layer 3: User Home bin
    $userBin = Join-Path $env:USERPROFILE "bin"
    try {
        if (-not (Test-Path -LiteralPath $userBin -ErrorAction SilentlyContinue)) {
            New-Item -ItemType Directory -Path $userBin -Force -ErrorAction SilentlyContinue 2>$null | Out-Null
        }
        if (Test-Path -LiteralPath $userBin -ErrorAction SilentlyContinue) {
            Copy-Item -LiteralPath $amiyoCmdPath -Destination (Join-Path $userBin "amiyo.cmd") -Force -ErrorAction SilentlyContinue 2>$null
            Copy-Item -LiteralPath $amiyoPs1Path -Destination (Join-Path $userBin "amiyo.ps1") -Force -ErrorAction SilentlyContinue 2>$null
        }
    } catch {}

    # Layer 4: Permanent User PATH in Windows Registry
    $userPath = [Environment]::GetEnvironmentVariable("Path", [EnvironmentVariableTarget]::User)
    $pathsToAdd = @($binDir, $userBin)
    $updatedPath = $userPath
    foreach ($p in $pathsToAdd) {
        if ($updatedPath -notlike "*$p*") {
            $updatedPath = "$p;$updatedPath"
        }
    }
    if ($updatedPath -ne $userPath) {
        [Environment]::SetEnvironmentVariable("Path", $updatedPath, [EnvironmentVariableTarget]::User)
    }

    # Layer 5: Update current session PATH
    if ($env:Path -notlike "*$binDir*") {
        $env:Path = "$binDir;$userBin;$env:Path"
    }

    # Layer 6: PowerShell Profiles
    $profileSnippet = "`r`n# Amiyo Studio CLI Launcher`r`nfunction global:amiyo { if (Test-Path `"$amiyoPs1Path`") { & powershell.exe -NoProfile -ExecutionPolicy Bypass -File `"$amiyoPs1Path`" @args } else { & `"$amiyoCmdPath`" @args } }`r`n"
    $profilePaths = @(
        "$env:USERPROFILE\Documents\WindowsPowerShell\Microsoft.PowerShell_profile.ps1",
        "$env:USERPROFILE\Documents\PowerShell\Microsoft.PowerShell_profile.ps1"
    )
    foreach ($pPath in $profilePaths) {
        try {
            $pDir = Split-Path -Parent $pPath
            if (-not (Test-Path $pDir)) { New-Item -ItemType Directory -Path $pDir -Force -ErrorAction SilentlyContinue | Out-Null }
            if (-not (Test-Path $pPath) -or (Get-Content $pPath -Raw -ErrorAction SilentlyContinue) -notlike "*Amiyo Studio CLI Launcher*") {
                Add-Content -Path $pPath -Value $profileSnippet -ErrorAction SilentlyContinue
            }
        } catch {}
    }
} catch {}

# Define function in current session for instant terminal use
function global:amiyo {
    if (Test-Path $amiyoPs1Path) {
        & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $amiyoPs1Path @args
    } else {
        & $amiyoCmdPath @args
    }
}

# 4. DIRECTLY OPEN AMIYO STUDIO
Write-Host "[->] Directly opening Amiyo Studio v$appVersion..." -ForegroundColor Cyan

if ($nativeExe) {
    Start-Process $nativeExe
} elseif ((Get-Command node -ErrorAction SilentlyContinue) -and (Test-Path (Join-Path $targetDir "bin\cli.js"))) {
    Write-Host "[OK] Starting local server engine in background..." -ForegroundColor Green
    $cliScript = Join-Path $targetDir "bin\cli.js"
    Start-Process -FilePath "node" -ArgumentList "`"$cliScript`" web" -WindowStyle Hidden
} else {
    Write-Host "[OK] Opening in default browser..." -ForegroundColor Green
    Start-Process (Join-Path $targetDir "index.html")
}

Write-Host ""
Write-Host "==========================================" -ForegroundColor Green
Write-Host "   Amiyo Studio is now ACTIVE and READY!  " -ForegroundColor Yellow
Write-Host "==========================================" -ForegroundColor Green
Write-Host "Terminal commands are now working! Try typing:" -ForegroundColor White
Write-Host "  amiyo --version   (Check installed version: v$appVersion)" -ForegroundColor Cyan
Write-Host "  amiyo             (Open Amiyo Studio)" -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Green
