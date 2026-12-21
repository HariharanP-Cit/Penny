@echo off
cd /d "%~dp0"
if exist "runtime\node.exe" (
  "runtime\node.exe" start.cjs
) else (
  node start.cjs
)
if errorlevel 1 pause
