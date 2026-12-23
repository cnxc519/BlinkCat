@echo off
setlocal
echo Switch off the Codex setting in Blink before you continue.
node.exe "%~dp0register.cjs" remove
pause
