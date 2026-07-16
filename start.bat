@echo off
title scrcpy-gui Launcher

:: Start the Node.js server in the background
start /b node server.js

:: Sleep briefly to ensure the server is listening
timeout /t 2 /nobreak >nul

:: Try launching Chrome in App Mode (independent borderless window)
set "CHROME_PATH=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
set "CHROME_PATH_X86=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
set "CHROME_USER_PATH=%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe"

if exist "%CHROME_PATH%" (
    echo Launching Chrome in standalone App Mode...
    start "" "%CHROME_PATH%" --app=http://localhost:3000
) else if exist "%CHROME_PATH_X86%" (
    echo Launching Chrome in standalone App Mode...
    start "" "%CHROME_PATH_X86%" --app=http://localhost:3000
) else if exist "%CHROME_USER_PATH%" (
    echo Launching Chrome in standalone App Mode...
    start "" "%CHROME_USER_PATH%" --app=http://localhost:3000
) else (
    echo Chrome not found. Opening in default browser...
    start http://localhost:3000
)

echo ==================================================
echo  scrcpy-gui local server started on port 3000!
echo  Keep this command window open to keep the server running.
echo  Press Ctrl+C inside this window to stop the server.
echo ==================================================

:: Keep the batch script open and monitor
:loop
pause >nul
goto loop
