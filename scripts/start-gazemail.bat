@echo off
:: GazeMail Reader — Windows Startup Script
:: Für Tobii Dynavox I-Series Deployment
::
:: Dieses Script übernimmt das komplette Setup und den Start:
:: 1. Prüft ob Node.js installiert ist (installiert es bei Bedarf)
:: 2. Prüft ob Abhängigkeiten installiert sind (npm install bei Bedarf)
:: 3. Prüft ob der Build existiert (npm run build bei Bedarf)
:: 4. Prüft ob GazeMail bereits läuft (verhindert Doppelstart)
:: 5. Startet den Node.js Server (API + statische Dateien)
:: 6. Öffnet den Browser (mit sichtbarer Taskleiste, kein Kiosk-Modus)
::
:: Flags:
::   --rebuild    Erzwingt einen neuen Build (auch wenn bereits vorhanden)
::
:: Installation:
::   Kopiere eine Verknüpfung zu dieser Datei nach:
::   %APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup
::   Damit startet GazeMail automatisch bei der Anmeldung.

set "GAZEMAIL_DIR=%~dp0.."
cd /d "%GAZEMAIL_DIR%"

:: Flag-Verarbeitung
set "FORCE_REBUILD=0"
if "%~1"=="--rebuild" set "FORCE_REBUILD=1"

:: ========================================
:: Schritt 1: Prüfen ob Node.js installiert ist
:: ========================================
where node >nul 2>&1
if %errorlevel% neq 0 (
    echo Node.js ist nicht installiert. Versuche Installation...

    :: Versuch 1: winget (ab Windows 10 1709 verfügbar)
    where winget >nul 2>&1
    if %errorlevel%==0 (
        echo Installiere Node.js via winget...
        winget install OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
        goto :check_node_after_install
    )

    :: Versuch 2: Direkter MSI-Download über PowerShell
    echo winget nicht verfuegbar, lade Node.js MSI herunter...
    powershell -Command "& { [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -Uri 'https://nodejs.org/dist/v20.18.0/node-v20.18.0-x64.msi' -OutFile '%TEMP%\node-install.msi' }"
    if exist "%TEMP%\node-install.msi" (
        echo Installiere Node.js...
        msiexec /i "%TEMP%\node-install.msi" /qn
        del "%TEMP%\node-install.msi"
    ) else (
        echo FEHLER: Node.js konnte nicht heruntergeladen werden.
        echo Bitte manuell installieren: https://nodejs.org
        pause
        exit /b 1
    )

    :check_node_after_install
    :: PATH neu laden damit 'node' gefunden wird
    set "PATH=%ProgramFiles%\nodejs;%PATH%"
    where node >nul 2>&1
    if %errorlevel% neq 0 (
        echo FEHLER: Node.js Installation fehlgeschlagen.
        echo Bitte manuell installieren: https://nodejs.org
        pause
        exit /b 1
    )
    echo Node.js erfolgreich installiert.
)

:: ========================================
:: Schritt 2: Abhängigkeiten prüfen (npm install)
:: ========================================
if not exist "%GAZEMAIL_DIR%\node_modules" (
    echo Abhaengigkeiten werden installiert...
    call npm install
    if %errorlevel% neq 0 (
        echo FEHLER: npm install fehlgeschlagen.
        pause
        exit /b 1
    )
    echo Abhaengigkeiten installiert.
)

:: ========================================
:: Schritt 3: Build prüfen (npm run build)
:: ========================================
:: Build nötig wenn: Server-Dist fehlt ODER Client-Dist fehlt ODER --rebuild Flag
set "NEEDS_BUILD=0"
if not exist "%GAZEMAIL_DIR%\packages\server\dist\index.js" set "NEEDS_BUILD=1"
if not exist "%GAZEMAIL_DIR%\packages\client\dist\index.html" set "NEEDS_BUILD=1"
if "%FORCE_REBUILD%"=="1" set "NEEDS_BUILD=1"

if "%NEEDS_BUILD%"=="1" (
    if "%FORCE_REBUILD%"=="1" (
        echo Build wird erzwungen (--rebuild)...
    ) else (
        echo Build nicht vorhanden. Baue GazeMail...
    )
    call npm run build
    if %errorlevel% neq 0 (
        echo FEHLER: Build fehlgeschlagen.
        pause
        exit /b 1
    )
    echo Build erfolgreich.
)

:: ========================================
:: Schritt 4: Prüfen ob GazeMail bereits läuft
:: ========================================
curl -s http://localhost:3001/api/folders >nul 2>&1
if %errorlevel%==0 (
    echo GazeMail laeuft bereits. Oeffne Browser...
    goto :open_browser
)

:: ========================================
:: Schritt 5: Server starten (im Hintergrund)
:: ========================================
start /min "GazeMail Server" cmd /c "node packages\server\dist\index.js"

:: Warten bis Server bereit ist
echo Warte auf Server...
:wait_loop
timeout /t 1 /nobreak >nul
curl -s http://localhost:3001/api/folders >nul 2>&1
if errorlevel 1 goto wait_loop

:: ========================================
:: Schritt 6: Browser öffnen
:: ========================================
:open_browser

:: Browser öffnen (mit Taskleiste, maximiertes Fenster — KEIN Kiosk-Modus)
:: So bleibt die Taskleiste für Blicksteuerungs-Nutzer erreichbar.
where msedge >nul 2>&1
if %errorlevel%==0 (
    start "" msedge --start-maximized --disable-pinch --no-first-run http://localhost:3001
) else (
    where chrome >nul 2>&1
    if %errorlevel%==0 (
        start "" chrome --start-maximized --disable-pinch --no-first-run http://localhost:3001
    ) else (
        start http://localhost:3001
    )
)
