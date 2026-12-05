@echo off
setlocal
title Awara - Launcher
cd /d "%~dp0"

echo ==================================================
echo   Awara - Starting All Services
echo ==================================================
echo.

:: 1. Start official WAHA (Node.js NOWEB engine on port 3000)
where fnm >nul 2>nul
if %ERRORLEVEL%==0 (
    echo [1/3] Starting WAHA - Node.js 22 + NOWEB on http://localhost:3000 ...
    start "Awara - WAHA (3000)" /D "%~dp0waha" cmd /k "fnm exec --using=22 node --env-file=.env dist/main"
) else (
    where node >nul 2>nul
    if %ERRORLEVEL%==0 (
        echo [1/3] Starting WAHA - NOWEB on http://localhost:3000 ...
        start "Awara - WAHA (3000)" /D "%~dp0waha" cmd /k "node --env-file=.env dist/main"
    ) else (
        echo [1/3] Node.js not found in PATH - skipping WAHA server.
    )
)

:: 2. Start FastAPI Backend (port 8000)
echo [2/3] Starting FastAPI Backend on http://localhost:8000 ...
if not exist "backend\.venv\Scripts\python.exe" (
    echo       Creating backend virtual environment and installing requirements...
    pushd backend
    python -m venv .venv
    .venv\Scripts\python.exe -m pip install -r requirements.txt
    popd
)
start "Awara - Backend (8000)" /D "%~dp0backend" cmd /k ".venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000"

:: 3. Start Next.js Frontend (port 3001)
echo [3/3] Starting Next.js Dashboard on http://localhost:3001 ...
if not exist "frontend\node_modules" (
    echo       Installing frontend dependencies...
    pushd frontend && npm install --no-audit --no-fund && popd
)
start "Awara - Frontend (3001)" /D "%~dp0frontend" cmd /k "npm run dev"

:: 4. Wait for Dashboard to become ready, then open browser
echo.
echo Waiting for dashboard to be ready...
powershell -NoProfile -Command "$deadline = (Get-Date).AddSeconds(25); while ((Get-Date) -lt $deadline) { try { $r = Invoke-WebRequest -Uri 'http://localhost:3001' -UseBasicParsing -TimeoutSec 2; if ($r.StatusCode -eq 200) { break } } catch {}; Start-Sleep -Milliseconds 800 }"

start "" "http://localhost:3001"
echo Dashboard opened at http://localhost:3001
echo.
echo Keep the WAHA, Backend, and Frontend windows open while using the app.
timeout /t 4 >nul
