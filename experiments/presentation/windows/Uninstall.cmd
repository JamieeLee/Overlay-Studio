@echo off
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0install.ps1" -Action Remove
if errorlevel 1 echo Uninstall did not complete. Read the error above.
pause
