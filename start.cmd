@echo off
setlocal
cd /d "%~dp0"
set "PY=.venv\Scripts\python.exe"
if exist "%PY%" goto install
if exist "%LocalAppData%\Programs\Python\Python312\python.exe" (
    "%LocalAppData%\Programs\Python\Python312\python.exe" -m venv .venv
) else (
    py -3 -m venv .venv || python -m venv .venv
)
if not exist "%PY%" goto failed
:install
"%PY%" -m pip install --disable-pip-version-check -r requirements.txt
if errorlevel 1 goto failed
"%PY%" app.py
if not errorlevel 1 exit /b 0
:failed
echo Cannot start AuthLab. Check Python 3.12, network and port 8000.
pause
exit /b 1
