@echo off
rem Starts UNDERMAP (web app on http://localhost:5173 + API on port 8787).
rem Keep this window open while you use the app; close it (or press Ctrl+C) to stop.
title UNDERMAP server
cd /d "%~dp0"
echo Starting UNDERMAP... the app will open at http://localhost:5173
start "" cmd /c "timeout /t 12 /nobreak >nul && start http://localhost:5173"
call npm run dev
echo.
echo UNDERMAP has stopped. Press any key to close this window.
pause >nul
