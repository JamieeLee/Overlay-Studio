@echo off
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0install.ps1" -Action Install
if errorlevel 1 echo Install did not complete. Read the error above.
pause
