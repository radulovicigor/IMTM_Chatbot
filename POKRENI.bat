@echo off
chcp 65001 >nul
title IMTM Chatbot

echo.
echo ╔════════════════════════════════════════════════════════════╗
echo ║     INSTITUT ZA SAVREMENE TEHNOLOGIJE - CHATBOT           ║
echo ╚════════════════════════════════════════════════════════════╝
echo.

:: Provjeri da li postoji node_modules
if not exist "node_modules" (
    echo [1/2] Instaliranje zavisnosti... ovo traje 1-2 minuta
    echo.
    call npm install
    echo.
    echo ✓ Zavisnosti instalirane!
    echo.
) else (
    echo ✓ Zavisnosti već instalirane
)

:: Provjeri .env
if not exist ".env" (
    echo.
    echo ⚠ UPOZORENJE: .env fajl ne postoji!
    echo    Kopiraj "env.example" u ".env" i dodaj OpenAI API ključ
    echo.
    pause
    exit /b 1
)

echo.
echo [2/2] Pokretanje servera...
echo.
echo ════════════════════════════════════════════════════════════
echo   Chatbot će biti dostupan na: http://localhost:3000
echo   Za zaustavljanje pritisnite CTRL+C
echo ════════════════════════════════════════════════════════════
echo.

call npm run dev

