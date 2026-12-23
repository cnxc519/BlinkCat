@echo off
setlocal
cd /d "%~dp0"
"%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:exe /codepage:65001 /optimize+ /out:BlinkFrame170.exe Pin.cs Hotkeys.cs
exit /b %errorlevel%
