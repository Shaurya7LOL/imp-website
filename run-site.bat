@echo off
cd /d "%~dp0"
node generate-media-manifest.js
if errorlevel 1 (
  echo Could not index media. Make sure Node.js is installed.
  pause
  exit /b 1
)
start "" "http://127.0.0.1:4173/"
node serve-local.mjs
pause
