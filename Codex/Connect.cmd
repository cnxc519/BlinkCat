@echo off
setlocal
echo Optional adapter for pinning the Blink panel and reading local Codex status when enabled.
echo It registers an Edge native host only for your Windows user. No service is installed.
echo To remove the host, run Disconnect.cmd from the same folder.
choice /c YN /m "Register this adapter"
if errorlevel 2 exit /b 0
where.exe node.exe >nul 2>&1
if errorlevel 1 (
  echo Node.js 18 or newer is required. The Edge board works without it.
  pause
  exit /b 1
)
call "%~dp0BuildPin.cmd"
if errorlevel 1 echo Optional topmost helper was not built.
node.exe "%~dp0register.cjs" add
pause
