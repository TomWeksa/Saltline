@echo off
cd /d "%~dp0"
node server/start.js host --launch
pause
