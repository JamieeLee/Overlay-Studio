@echo off
echo Overlay Studio Native Mirror test - X=-80, 1920x1080, loopback port 19987.
"%~dp0sender\electron.exe" "%~dp0app\experiments\presentation\mirror-demo.cjs" 19987 -80
pause
