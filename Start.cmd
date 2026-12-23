@echo off
setlocal
if not exist "%~dp0Edge\manifest.json" (
  echo Extract the entire ZIP into a permanent folder first.
  pause
  exit /b 1
)
echo In Edge, enable Developer mode, click Load unpacked, then choose this Edge folder:
echo "%~dp0Edge"
echo This helper opens two windows only. It does not change your browser settings.
start "" explorer.exe "%~dp0Edge"
start "" msedge.exe "edge://extensions/"
pause
