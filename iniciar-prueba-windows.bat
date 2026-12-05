@echo off
cd /d "%~dp0"
py --version >nul 2>&1
if errorlevel 1 (
  echo No se encontro Python. Instala Python desde https://www.python.org/downloads/windows/
  pause
  exit /b 1
)
py servidor-prueba.py
pause
