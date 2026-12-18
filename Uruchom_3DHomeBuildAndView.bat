@echo off
title 3DHomeBuildAndView

echo ========================================================
echo   3DHomeBuildAndView - Budowanie i uruchamianie...
echo ========================================================

taskkill /F /IM 3DHomeBuildAndView.exe >nul 2>&1

cd /d "%~dp0"

echo [1/2] Kompilacja aplikacji (dotnet build Release)...
dotnet build StandaloneApp\HomeBuilderStandalone.csproj -c Release --nologo
if %ERRORLEVEL% NEQ 0 (
    echo.
    echo [BLAD] Kompilacja nie powiodla sie!
    pause
    exit /b %ERRORLEVEL%
)

echo [2/2] Uruchamianie aplikacji 3DHomeBuildAndView.exe...
cd /d "%~dp0StandaloneApp\bin\Release\net9.0-windows10.0.19041.0"
start "" "3DHomeBuildAndView.exe"
