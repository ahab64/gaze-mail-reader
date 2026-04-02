# GazeMail — Eye-Tracking Email Reader

Lese deine GMX-E-Mails per Blicksteuerung mit einem Tobii Eye Tracker. Schau auf eine E-Mail um sie auszuwählen, verweile mit dem Blick um sie zu öffnen, und scrolle indem du an den Bildschirmrand schaust.

> **Mouse-Fallback:** Das Projekt funktioniert auch ohne Eye Tracker — die Maus übernimmt automatisch, wenn kein Tobii-Gerät angeschlossen ist.

---

## TL;DR

```bash
# 1. Installieren
git clone <repository-url> && cd gaze-mail-reader && npm install

# 2. Konfigurieren
cp .env.example .env          # GMX_EMAIL + GMX_PASSWORD eintragen

# 3. Entwicklung (zwei Terminals)
npm run dev:server             # Terminal 1 → API auf :3001
npm run dev:client             # Terminal 2 → UI auf :5173

# 4. Production Build (ein Prozess, ein Port)
npm run build                  # Client + Server bauen
npm run start                  # Alles auf :3001
```

Die App bewegt einen blauen Cursor per Blicksteuerung (oder Maus). **Verweilen = Klicken** (~800 ms), **Blick an den Rand = Scrollen**. Unterstützt Tobii Eye Tracker 5 (direkt via Stream Engine SDK) und Tobii Dynavox I-Series (via Windows Control Maus-Emulation).

---

## Inhaltsverzeichnis

- [A) Lokale Nutzung auf dem Mac (ohne Eye Tracker)](#a-lokale-nutzung-auf-dem-mac-ohne-eye-tracker)
- [B) Nutzung mit einem Tobii Eye Tracker](#b-nutzung-mit-einem-tobii-eye-tracker)
- [C) Deployment auf Tobii Dynavox I-Series](#c-deployment-auf-tobii-dynavox-i-series)
- [D) Integration in Communicator 5 Seitenset](#d-integration-in-communicator-5-seitenset)
- [E) Programm beenden](#e-programm-beenden)
- [Projektstruktur](#projektstruktur)
- [Architektur & Funktionsweise](#architektur--funktionsweise)
- [Konfiguration](#konfiguration)
- [Tech Stack](#tech-stack)

---

## A) Lokale Nutzung auf dem Mac (ohne Eye Tracker)

### Voraussetzungen

| Software | Version | Installation |
|----------|---------|--------------|
| **Node.js** | ≥ 18 | `brew install node` oder [nodejs.org](https://nodejs.org) |
| **npm** | ≥ 9 (wird mit Node mitgeliefert) | — |
| **GMX-Konto** | IMAP aktiviert | Siehe Schritt 2 |

### Schritt 1 — Repository klonen & Abhängigkeiten installieren

```bash
git clone <repository-url>
cd gaze-mail-reader
npm install
```

`npm install` installiert automatisch alle Abhängigkeiten für Client, Server und Root (npm Workspaces).

### Schritt 2 — GMX-Konto vorbereiten

1. Melde dich bei [GMX](https://www.gmx.net) an.
2. Gehe zu **Einstellungen → POP3/IMAP** und aktiviere **IMAP-Zugang**.
3. Falls **Zwei-Faktor-Authentifizierung** aktiv ist, erstelle ein anwendungsspezifisches Passwort:
   [GMX-Hilfe: App-Passwort erstellen](https://hilfe.gmx.net/sicherheit/2fa/anwendungsspezifisches-passwort.html)

### Schritt 3 — Umgebungsvariablen konfigurieren

```bash
cp .env.example .env
```

Bearbeite die `.env`-Datei:

```bash
# GMX-Zugangsdaten
GMX_EMAIL=deine-email@gmx.de
GMX_PASSWORD=dein-passwort        # Bei 2FA: App-spezifisches Passwort verwenden

# Tobii-Bridge leer lassen → Maus-Fallback wird automatisch aktiv
TOBII_BRIDGE_PATH=
```

### Schritt 4 — Server starten

Öffne ein Terminal und starte den API-Server:

```bash
npm run dev:server
```

Erwartete Ausgabe:

```
[server] Listening on http://localhost:3001
[server] WebSocket gaze bridge on ws://localhost:3001/ws
[gaze-bridge] No TOBII_BRIDGE_PATH — using mouse fallback
```

### Schritt 5 — Client starten

Öffne ein **zweites** Terminal und starte die Frontend-Anwendung:

```bash
npm run dev:client
```

Erwartete Ausgabe:

```
  VITE v6.x.x  ready in xxx ms

  ➜  Local:   http://localhost:5173/
```

### Schritt 6 — App nutzen

Öffne **http://localhost:5173** im Browser.

**Bedienung mit der Maus (Fallback-Modus):**

| Aktion | Beschreibung |
|--------|-------------|
| **Maus über E-Mail bewegen** | Ein blauer Kreis folgt dem Cursor (simuliert den Blick) |
| **Auf E-Mail verweilen (~800 ms)** | Ein Fortschrittsbalken füllt sich, dann öffnet sich die E-Mail |
| **Cursor an den oberen/unteren Rand** | Die Liste scrollt automatisch |
| **Auf „← Zurück" verweilen (~600 ms)** | Zurück zum Posteingang |

---

## B) Nutzung mit einem Tobii Eye Tracker

### Voraussetzungen

Zusätzlich zu den [Mac-Voraussetzungen](#voraussetzungen) benötigst du:

| Komponente | Beschreibung |
|-----------|-------------|
| **Tobii Eye Tracker 5** | Per USB am Bildschirmrand befestigt |
| **Tobii Experience Software** | Installiert und Tracker kalibriert ([tobii.com/getstarted](https://gaming.tobii.com/getstarted/)) |
| **Tobii Stream Engine SDK** | Download von [developer.tobii.com](https://developer.tobii.com/product-integrations/stream-engine/) |
| **CMake** | ≥ 3.16 — `brew install cmake` |
| **C-Compiler** | Xcode Command Line Tools — `xcode-select --install` |

> **Hinweis:** Die Tobii Stream Engine SDK wird offiziell nur für Windows unterstützt. Auf macOS muss geprüft werden, ob eine kompatible Bibliothek (`libtobii_stream_engine`) für deine Plattform vorhanden ist. Alternativ kann die Tobii-Bridge auf einem Windows-Rechner gebaut und der Gaze-Output per Netzwerk weitergeleitet werden.

### Schritt 1 — Tobii Stream Engine SDK herunterladen

1. Lade das SDK von [developer.tobii.com](https://developer.tobii.com/product-integrations/stream-engine/) herunter.
2. Entpacke es an einen beliebigen Ort, z.B. `~/tobii_stream_engine/`.

Das SDK enthält:
```
tobii_stream_engine/
├── include/
│   └── tobii/
│       ├── tobii.h
│       └── tobii_streams.h
└── lib/
    └── libtobii_stream_engine.so/.dylib/.dll
```

### Schritt 2 — Tobii-Bridge kompilieren

```bash
cd packages/tobii-bridge
mkdir build && cd build
cmake .. -DTOBII_SDK_DIR=~/tobii_stream_engine
make
```

Bei Erfolg wird die Binary erstellt unter:

```
packages/tobii-bridge/build/tobii-bridge
```

### Schritt 3 — Umgebungsvariable setzen

Bearbeite die `.env`-Datei und setze den Pfad zur kompilierten Bridge:

```bash
GMX_EMAIL=deine-email@gmx.de
GMX_PASSWORD=dein-passwort

# Absoluter Pfad zur tobii-bridge Binary
TOBII_BRIDGE_PATH=/Users/dein-name/gaze-mail-reader/packages/tobii-bridge/build/tobii-bridge
```

### Schritt 4 — Tracker kalibrieren

1. Öffne die **Tobii Experience** App.
2. Positioniere dich vor dem Bildschirm.
3. Führe die **Kalibrierung** durch (Punkte mit den Augen verfolgen).

### Schritt 5 — Server & Client starten

```bash
# Terminal 1 — Server starten
npm run dev:server
```

Erwartete Ausgabe (mit Tobii):

```
[server] Listening on http://localhost:3001
[server] WebSocket gaze bridge on ws://localhost:3001/ws
[tobii-bridge] Connecting to: <device-url>
[tobii-bridge] Streaming gaze data...
```

```bash
# Terminal 2 — Client starten
npm run dev:client
```

### Schritt 6 — App per Blicksteuerung bedienen

Öffne **http://localhost:5173** im Browser.

**Bedienung mit Eye Tracker:**

| Aktion | Beschreibung |
|--------|-------------|
| **Auf E-Mail schauen (~800 ms)** | Ein Fortschrittsbalken zeigt den Dwell-Fortschritt, dann öffnet sich die E-Mail |
| **An oberen/unteren Bildschirmrand schauen** | Die Liste scrollt automatisch in die Blickrichtung |
| **Auf „← Zurück" schauen (~600 ms)** | Zurück zum Posteingang |
| **Auf Seitennavigation schauen (~1000 ms)** | Zur nächsten/vorherigen Seite blättern |

### Neue Funktionen

#### Navigation (Top-Bar)

Beide Views (Posteingang und E-Mail-Ansicht) haben eine **fixierte Top-Bar** am oberen Bildrand:

- **Posteingang:** „↑ Nach oben" — scrollt die Liste zum Anfang zurück
- **E-Mail-Ansicht:** „← Zurück zum Posteingang" — wechselt zurück zur Inbox

Diese Buttons sind **immer sichtbar**, unabhängig von der Scroll-Position.

#### Pfeil-Navigation (Alternative zu Rand-Scroll)

Für Nutzer, denen das Rand-Scrollen schwer fällt, gibt es eine alternative Scroll-Methode: **Pfeil-Buttons am linken Bildrand**. Aktivierung über `gazemail.config.json`:

```json
"scroll": {
  "useArrowButtons": true
}
```

Zwei große ▲/▼-Buttons erscheinen am rechten Bildrand. Bei jedem Dwell-Klick springt die Ansicht genau eine Mail-Karte weiter. Solange ein Pfeil angeschaut wird, werden die Mails im Hintergrund nicht versehentlich ausgelöst.

Zusätzliche Scroll-Config-Parameter:

```json
"scroll": {
  "useArrowButtons": true,
  "edgeScrollEnabled": false,
  "arrowWidth": 80,
  "arrowHeight": 120
}
```

| Parameter | Beschreibung |
|-----------|-------------|
| `edgeScrollEnabled` | Rand-Scrollen an/aus (kann zusammen mit Pfeilen oder allein genutzt werden) |
| `arrowWidth` | Breite der Pfeil-Buttons in Pixel |
| `arrowHeight` | Höhe der Pfeil-Buttons in Pixel |
| `dwell.arrowButtons` | Dwell-Zeit für die Pfeile (unabhängig von anderen Dwell-Zeiten) |

#### Vorlesen (Text-to-Speech)

In der E-Mail-Ansicht gibt es einen **„🔊 Vorlesen"-Button**. Dieser nutzt die **Web Speech API**, die auf Windows die SAPI-Stimmen verwendet — dieselben Stimmen, die auch der Communicator 5 nutzt. Die Sprache ist auf Deutsch (de-DE) eingestellt.

- **Klick auf „🔊 Vorlesen"** → Die E-Mail wird vorgelesen
- **Klick auf „⏹ Stoppen"** → Das Vorlesen wird sofort gestoppt
- Beim Verlassen der E-Mail-Ansicht stoppt das Vorlesen automatisch

> **Tipp:** Falls der Tracker ausfällt oder keine Daten liefert, wechselt die App nach 3 Sekunden automatisch in den Maus-Fallback-Modus. Diese Verzögerung ist über die Umgebungsvariable `VITE_MOUSE_FALLBACK_DELAY` konfigurierbar (Standard: `0` ms für sofortigen Maus-Modus).

---

## C) Deployment auf Tobii Dynavox I-Series

Für den Einsatz auf einem **Tobii Dynavox I-Series** (I-13 / I-16) mit Windows 10, bei dem der Nutzer ausschließlich per Blicksteuerung interagiert.

### Wie es funktioniert

Die I-Series nutzt **Tobii Dynavox Gaze Interaction** (nicht den Stream Engine SDK). Die Gaze-Daten werden deshalb nicht direkt über `tobii-bridge` gelesen, sondern über den Umweg **Windows Control → Maus-Emulation → Browser Mouse-Events**:

```
Augen → I-Series Eye Tracker → Tobii Dynavox Windows Control → Mauszeiger → Browser → GazeProvider (Mouse-Fallback)
```

Die App erkennt automatisch, dass kein WebSocket-Gaze-Stream aktiv ist, und nutzt die Mausbewegung als Eingabe. Alle Dwell-Click- und Scroll-Funktionen arbeiten identisch.

### Voraussetzungen

| Komponente | Beschreibung |
|-----------|-------------|
| **Tobii Dynavox I-Series** | I-13 oder I-16 mit eingebautem Eye Tracker |
| **Windows 10** | Auf dem Gerät installiert |
| **Tobii Dynavox Gaze Interaction** | Installiert und kalibriert |
| **Stabile Internetverbindung** | WLAN oder Ethernet (für GMX IMAP-Zugriff) |

> **Node.js wird nicht vorab benötigt** — das Startup-Script installiert Node.js automatisch, falls es noch nicht vorhanden ist (via `winget` oder MSI-Download).

### Schritt 1 — App auf das Gerät kopieren

Kopiere den gesamten Projektordner auf das I-Series Gerät, z.B. nach `C:\GazeMail\`:

```powershell
# Option A: Git (falls installiert)
git clone <repository-url> C:\GazeMail

# Option B: ZIP-Datei entpacken nach C:\GazeMail\
```

### Schritt 2 — Umgebungsvariablen konfigurieren

```powershell
copy .env.example .env
notepad .env
```

Konfiguration für I-Series:

```bash
GMX_EMAIL=nutzer@gmx.de
GMX_PASSWORD=app-passwort

# Kein Tobii Bridge — Windows Control übernimmt die Maus-Emulation
TOBII_BRIDGE_PATH=

# Server-Port
PORT=3001
```

### Schritt 3 — Windows Control konfigurieren

> **Wichtig:** GazeMail unterstützt zwei Dwell-Click-Modi (über `dwell.useNativeDwell` in `gazemail.config.json`):

**Modus A — Nativer Dwell-Click (empfohlen, Standard: `useNativeDwell: true`):**

Windows Control Dwell-Click **bleibt aktiviert**. GazeMail nutzt die von Windows Control erzeugten Mausklicks, zeigt aber trotzdem einen visuellen Fortschrittsbalken als Feedback. Vorteil: **Alle anderen Programme und Websites funktionieren weiterhin per Blicksteuerung.**

1. Öffne **Tobii Dynavox Gaze Interaction Settings**
2. Stelle sicher, dass **Gaze Interaction** aktiviert ist (Mauszeiger folgt dem Blick)
3. **Dwell-Click bleibt AN** — GazeMail erkennt den Modus automatisch

**Modus B — Eigener Dwell-Click (`useNativeDwell: false`):**

Für Situationen, in denen die eigene Dwell-Logik bevorzugt wird (z.B. feinere Kontrolle über Dwell-Zeiten pro Element).

1. Setze in `gazemail.config.json`: `"useNativeDwell": false`
2. **Deaktiviere Dwell-Click** in Windows Control (nur Mausbewegung per Blick)
3. GazeMail übernimmt die Dwell-Click-Logik selbst

> **Achtung bei Modus B:** Wenn Dwell-Click in Windows Control deaktiviert ist, können andere Programme und Websites nicht mehr per Blick bedient werden — nur GazeMail funktioniert.

### Schritt 4 — Testen

Doppelklick auf `scripts\start-gazemail.bat` — das Script:

1. Prüft ob **Node.js** installiert ist (installiert es automatisch falls nicht)
2. Installiert **Abhängigkeiten** (`npm install`) falls `node_modules` fehlt
3. **Baut die App** (`npm run build`) falls der Build fehlt
4. Prüft ob **GazeMail bereits läuft** (verhindert Doppelstart)
5. Startet den **Server** im Hintergrund
6. Öffnet den **Browser** (Edge → Chrome → Standard-Browser)

> **Tipp:** Mit `scripts\start-gazemail.bat --rebuild` kann ein Neubauen erzwungen werden (z.B. nach einem Update).

Der Mauszeiger (gesteuert durch Windows Control) sollte den blauen Gaze-Cursor bewegen und Dwell-Clicks auslösen.

> **Tipp:** Wenn GazeMail bereits läuft und das Script erneut ausgeführt wird, öffnet es nur ein neues Browserfenster — der Server wird nicht doppelt gestartet.

### Schritt 5 — Autostart einrichten

Das mitgelieferte Script `scripts\start-gazemail.bat` übernimmt das **komplette Setup und den Start** — von der Node.js-Installation über den Build bis zum Browserstart. Es muss nichts manuell installiert oder gebaut werden.

Das Script prüft automatisch:
1. **Node.js** — installiert es via `winget` oder MSI falls nicht vorhanden
2. **Abhängigkeiten** — führt `npm install` aus falls `node_modules` fehlt
3. **Build** — führt `npm run build` aus falls die Build-Artefakte fehlen
4. **Doppelstart** — falls GazeMail bereits läuft, wird nur der Browser geöffnet
5. **Server starten** — nur wenn noch nicht aktiv
6. **Browser öffnen** — Edge bevorzugt, sonst Chrome, sonst Standard-Browser

**Autostart bei Windows-Anmeldung:**

1. Drücke `Win + R`, tippe `shell:startup`, Enter
2. Erstelle eine **Verknüpfung** zu `C:\GazeMail\scripts\start-gazemail.bat` in diesem Ordner
3. Beim nächsten Login startet GazeMail automatisch

**Manuell stoppen:** `scripts\stop-gazemail.bat` ausführen, oder den Browser schließen und das Server-Fenster beenden.

### Hinweise für den Betrieb

- **Kalibrierung:** Die Blick-Kalibrierung erfolgt über die Tobii Dynavox Software — muss vor der ersten Nutzung durchgeführt sein
- **Kiosk-Modus:** Das Startup-Script öffnet den Browser standardmäßig **maximiert mit sichtbarer Taskleiste** (kein Kiosk-Modus) — damit bleibt die Taskleiste für Blicksteuerungs-Nutzer erreichbar. Für Kiosk-Modus den Parameter `--start-maximized` durch `--kiosk` ersetzen im Script.
- **Kein Cloudflare nötig:** Die App läuft vollständig lokal. Remote-Hosting ist nicht sinnvoll, da der Eye Tracker lokal am Gerät ist und HTTPS-Seiten nicht zu `ws://localhost` verbinden können (Mixed-Content-Blockade)
- **Updates:** App aktualisieren mit `git pull`, dann `start-gazemail.bat --rebuild` ausführen
- **Doppelstart-Schutz:** Das Startup-Script erkennt automatisch ob GazeMail bereits läuft und startet den Server nicht erneut

---

## D) Integration in Communicator 5 Seitenset

GazeMail kann direkt aus einem **Tobii Dynavox Communicator 5** Seitenset heraus gestartet werden — der Nutzer drückt per Blick eine Taste im Seitenset und GazeMail öffnet sich.

### Voraussetzung

- GazeMail ist fertig installiert und gebaut (siehe [Abschnitt C](#c-deployment-auf-tobii-dynavox-i-series))
- Der GazeMail-Server muss laufen, **bevor** der Button gedrückt wird (siehe [Autostart](#schritt-5--autostart-einrichten) oder manuell `npm run start`)

### Schritt 1 — Button im Seitenset anlegen

1. Öffne **Communicator 5** und wechsle in den **Bearbeitungsmodus** (Menü → Bearbeiten)
2. Navigiere zum Seitenset, in dem der E-Mail-Button erscheinen soll
3. Füge eine **neue Taste** hinzu (Rechtsklick → Taste hinzufügen) oder bearbeite eine vorhandene leere Taste
4. Gib der Taste einen Namen, z.B. **„E-Mail"** oder **„GazeMail"**
5. Optional: Wähle ein passendes Symbol aus der Symbolbibliothek (z.B. Briefumschlag)

### Schritt 2 — Aktion konfigurieren

**Variante A — Browser direkt öffnen (empfohlen):**

1. Klicke auf die Taste → **Aktion hinzufügen**
2. Wähle **„Programm starten"** (unter „Computer")
3. Konfiguriere die Aktion:

   | Feld | Wert |
   |------|------|
   | **Programm** | `C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe` |
   | **Parameter** | `--start-maximized --disable-pinch --no-first-run http://localhost:3001` |

   > Falls Chrome installiert ist, alternativ: `C:\Program Files\Google\Chrome\Application\chrome.exe` mit denselben Parametern.

**Variante B — Start-Script ausführen (startet Server + Browser):**

1. Klicke auf die Taste → **Aktion hinzufügen**
2. Wähle **„Programm starten"**
3. Konfiguriere:

   | Feld | Wert |
   |------|------|
   | **Programm** | `C:\GazeMail\scripts\start-gazemail.bat` |
   | **Parameter** | *(leer lassen)* |

   > Diese Variante startet auch den Server, falls er noch nicht läuft. Nachteil: ein kurzes CMD-Fenster erscheint beim Start.

### Schritt 3 — Zurück zu Communicator 5

Damit der Nutzer von GazeMail zurück zum Communicator 5 Seitenset wechseln kann:

- **Alt+F4** per Windows Control: Wenn in Tobii Dynavox Windows Control die Tastenkombination `Alt+F4` als Geste oder Tastenaktion hinterlegt ist, schließt der Nutzer den Kiosk-Browser und kehrt zu Communicator 5 zurück
- **Windows-Taste** per Windows Control: Öffnet die Taskleiste, von dort kann Communicator 5 wieder in den Vordergrund geholt werden
- **Nicht-Kiosk-Modus**: Den `--kiosk` Parameter weglassen — dann bleibt die Taskleiste sichtbar und der Wechsel erfolgt über die Windows-Taskleiste per Blick

> **Tipp:** Für die einfachste Bedienung empfiehlt es sich, den Browser **ohne Kiosk-Modus** zu öffnen und stattdessen per F11 (Vollbild) zu arbeiten. So bleibt die Taskleiste erreichbar.

### Schritt 4 — Testen

1. Verlasse den Bearbeitungsmodus in Communicator 5
2. Navigiere zur Seite mit dem neuen E-Mail-Button
3. Verweile mit dem Blick auf der Taste → GazeMail sollte sich im Browser öffnen
4. Teste: E-Mail lesen → Zurück → Browser schließen → Communicator 5 ist wieder im Vordergrund

### Tipps für das Seitenset-Design

- **Button-Größe:** Mindestens 2×2 Zellen im Seitenset-Raster, damit die Taste per Blick gut treffbar ist
- **Position:** Am besten im Hauptmenü oder in einem eigenen Bereich „Apps" / „Computer"
- **Visuelles Feedback:** Communicator 5 zeigt standardmäßig ein Dwell-Feedback auf der Taste — das reicht aus, die App-interne Dwell-Logik greift erst im Browser
- **Mehrere Buttons:** Optional eine zweite Taste „E-Mail schließen" anlegen, die `taskkill /im msedge.exe /f` ausführt (Aktion: Programm starten → `taskkill` mit Parameter `/im msedge.exe /f`)

---

## E) Programm beenden

Je nach Setup gibt es verschiedene Wege, GazeMail zu beenden:

### Im Kiosk-Modus (Vollbild-Browser)

| Methode | Beschreibung |
|---------|-------------|
| **Alt+F4** | Schließt den Kiosk-Browser. Über Windows Control als Geste/Tastenaktion konfigurierbar |
| **Ctrl+W** | Schließt den aktiven Browser-Tab (und damit das Kiosk-Fenster) |
| **Stop-Script** | `scripts\stop-gazemail.bat` ausführen — beendet den Server |
| **Task-Manager** | `Ctrl+Alt+Del` → Task-Manager → Edge/Chrome beenden |

### Im normalen Browser-Modus (mit Taskleiste)

| Methode | Beschreibung |
|---------|-------------|
| **Browser schließen** | Auf das X klicken oder per Blick über Windows Control |
| **Tab schließen** | Browser-Tab schließen, andere Tabs bleiben offen |
| **Taskleiste** | Per Blick auf ein anderes Programm in der Taskleiste wechseln |

### Server beenden

Der Node.js-Server läuft im Hintergrund weiter, auch wenn der Browser geschlossen wird. Um ihn zu stoppen:

```powershell
# Variante 1: Stop-Script
C:\GazeMail\scripts\stop-gazemail.bat

# Variante 2: Manuell
taskkill /fi "WINDOWTITLE eq GazeMail Server" /f
```

> **Hinweis:** Der Server verbraucht minimal Ressourcen im Hintergrund. Es ist unproblematisch, ihn dauerhaft laufen zu lassen — er wird beim nächsten Rechner-Neustart ohnehin automatisch neu gestartet (falls Autostart konfiguriert ist).

### Empfehlung für reine Blicksteuerungs-Nutzer

Für Nutzer, die ausschließlich per Blick steuern und keinen Zugriff auf Tastatur haben:

1. **Windows Control** mit einer **Geste für Alt+F4** konfigurieren (z.B. Blick nach links-oben-außen halten)
2. Oder: Eine **„E-Mail schließen"-Taste** im Communicator 5 Seitenset anlegen (siehe [Tipps oben](#tipps-für-das-seitenset-design))
3. Oder: **Nicht-Kiosk-Modus** verwenden — Taskleiste bleibt sichtbar, Wechsel per Blick möglich

---

## Projektstruktur

```
gaze-mail-reader/
├── packages/
│   ├── server/              # Express API + WebSocket Gaze-Relay
│   │   └── src/
│   │       ├── index.ts          # Server-Einstiegspunkt (Port 3001)
│   │       ├── api.ts            # REST-Endpunkte (/api/folders, /api/messages)
│   │       ├── imap.ts           # IMAP-Verbindung zu GMX (imap.gmx.net:993)
│   │       └── gaze-bridge.ts    # Tobii → WebSocket-Relay (/ws)
│   ├── client/              # React + Vite Frontend
│   │   └── src/
│   │       ├── App.tsx           # Haupt-App mit Navigation (Inbox ↔ Email)
│   │       ├── components/
│   │       │   └── ScrollArrows.tsx  # Pfeil-Buttons zum Scrollen (Alternative zu Rand-Scroll)
│   │       ├── config/
│   │       │   └── ConfigProvider.tsx # Live-Config Context (liest gazemail.config.json)
│   │       ├── gaze/
│   │       │   ├── GazeProvider.tsx  # WebSocket-Empfang & Gaze-State
│   │       │   ├── GazeCursor.tsx    # Visueller Blick-Cursor (blauer Kreis)
│   │       │   ├── useDwellClick.ts  # "Verweilen = Klicken" Hook
│   │       │   └── useGazeScroll.ts  # Scrollen per Blick an Rändern
│   │       └── views/
│   │           ├── InboxView.tsx     # E-Mail-Liste mit Pagination + "Nach oben"-Button
│   │           └── EmailView.tsx     # E-Mail-Detail + Zurück-Button + Vorlesen
│   └── tobii-bridge/         # C-Programm für Tobii Stream Engine
│       ├── CMakeLists.txt        # Build-Konfiguration (benötigt SDK-Pfad)
│       └── main.c               # Liest Gaze-Daten → JSON auf stdout
├── scripts/
│   ├── start-gazemail.bat        # Windows Autostart (Server + maximierter Browser)
│   └── stop-gazemail.bat         # Server stoppen
├── gazemail.config.json      # Live-Konfiguration (Dwell, Farben, Größen)
├── .env.example              # Vorlage für Umgebungsvariablen
└── package.json              # npm Workspaces Root
```

---

## Architektur & Funktionsweise

```
  Augen des Nutzers
         │
         ▼
┌─────────────────────────────────┐
│  Tobii Eye Tracker 5 (USB)     │
└────────────┬────────────────────┘
             │ Gaze-Daten
             ▼
┌─────────────────────────────────┐
│  tobii-bridge (C-Binary)        │
│  Gibt JSON-Zeilen auf stdout:   │
│  {"x":0.52, "y":0.31, "ts":…}  │
└────────────┬────────────────────┘
             │ stdout (pipe)
             ▼
┌─────────────────────────────────┐
│  Node.js Server (:3001)        │
│                                 │
│  gaze-bridge.ts                 │
│  └─ Spawnt tobii-bridge        │
│  └─ Liest stdout-JSON          │
│  └─ Broadcastet via WS (/ws)  │
│                                 │
│  api.ts                         │
│  └─ GET /api/folders           │
│  └─ GET /api/messages          │
│  └─ GET /api/messages/:uid     │
│                                 │
│  imap.ts                        │
│  └─ Verbindet zu imap.gmx.net │
└──────┬──────────────┬───────────┘
       │ REST         │ WebSocket
       ▼              ▼
┌─────────────────────────────────┐
│  React Client                   │
│  (:5173 dev / :3001 production) │
│                                 │
│  GazeProvider → empfängt WS    │
│  GazeCursor → zeigt Blick an  │
│  useDwellClick → Verweilen=OK │
│  useGazeScroll → Rand=Scroll  │
│  ScrollArrows → Pfeil-Scroll  │
│  InboxView → E-Mail-Liste     │
│  EmailView → Detail + Vorlesen│
└─────────────────────────────────┘

**Production-Modus:** Server liefert den gebauten Client als statische Dateien aus — nur ein Prozess, ein Port.
```

**Datenfluss:**
1. Der **Tobii Eye Tracker** erfasst die Blickposition als normalisierte Koordinaten (0.0–1.0).
2. Die **tobii-bridge** (C) liest diese über die Tobii Stream Engine SDK und gibt sie als JSON-Zeilen auf stdout aus.
3. Der **Node.js-Server** spawnt diesen Prozess, liest stdout und broadcastet jede Zeile per **WebSocket** an alle verbundenen Browser-Clients.
4. Der **React-Client** empfängt die Gaze-Daten, glättet sie (exponentielles Smoothing) und konvertiert die normalisierten Koordinaten in Pixel-Positionen.
5. Die Gaze-Hooks (`useDwellClick`, `useGazeScroll`) reagieren auf die Blickposition und lösen UI-Aktionen aus.

---

## Konfiguration

### Live-Konfiguration (gazemail.config.json)

Die Datei `gazemail.config.json` im Projektroot steuert das gesamte Verhalten und Aussehen der App. Änderungen werden **ohne Rebuild** wirksam — einfach die Datei bearbeiten und im Browser die Seite neu laden (F5).

```jsonc
{
  // Blickdauer (Dwell) in Millisekunden
  "dwell": {
    "mailCard": 1300,       // Wie lange auf E-Mail schauen zum Öffnen
    "backButton": 1000,     // Wie lange auf "Zurück" schauen
    "speakButton": 1200,    // Wie lange auf "Vorlesen" schauen
    "pagination": 1500,     // Wie lange auf Seiten-Navigation schauen
    "arrowButtons": 800,    // Wie lange auf Scroll-Pfeile schauen
    "tolerance": 30,        // Toleranz in Pixel um Elemente herum
    "dwellBarHeight": 10,   // Höhe des Fortschrittsbalkens in Pixel
    "useNativeDwell": true  // true = Windows Control Dwell-Click nutzen (I-Series)
                             // false = Eigene Dwell-Logik (Eye Tracker 5 / Entwicklung)
  },

  // Scroll-Verhalten bei Blick an den Rand
  "scroll": {
    "edgeSize": 150,        // Randzone in Pixel (wo Scrollen beginnt)
    "speed": 2,             // Scroll-Geschwindigkeit (Pixel pro Frame)
    "edgeScrollEnabled": true, // false = Rand-Scrollen deaktiviert
    "useArrowButtons": false, // true = Pfeil-Buttons am rechten Rand
    "arrowWidth": 80,       // Breite der Pfeil-Buttons (px)
    "arrowHeight": 120      // Höhe der Pfeil-Buttons (px)
  },

  // Blick-Cursor Darstellung
  "cursor": {
    "size": 75,             // Durchmesser in Pixel
    "color": "rgba(59, 130, 246, 0.8)",      // Rahmenfarbe
    "background": "rgba(59, 130, 246, 0.3)", // Füllfarbe
    "borderWidth": 3        // Randbreite des Cursors in Pixel
  },

  // UI-Größen (wichtig für Blicksteuerung — größer = leichter zu treffen)
  "ui": {
    "fontSize": 22,            // Basis-Schriftgröße in Pixel
    "cardMinHeight": 150,      // Mindesthöhe E-Mail-Karten (px)
    "buttonMinHeight": 90,     // Mindesthöhe Navigations-Buttons (px)
    "backButtonMinHeight": 100, // Mindesthöhe Zurück-Button (px)
    "cardGap": 24              // Abstand zwischen E-Mail-Karten (px)
  },

  // Farb-Schema (alle CSS-Farben erlaubt)
  "theme": {
    "bg": "#0f172a",                          // Hintergrund
    "bgCard": "#1e293b",                      // E-Mail-Karten Hintergrund
    "bgCardHover": "#334155",                 // E-Mail-Karten bei Blick
    "text": "#e2e8f0",                        // Textfarbe
    "textMuted": "#94a3b8",                   // Sekundärer Text
    "accent": "#3b82f6",                      // Akzentfarbe (Buttons, Links)
    "accentGlow": "rgba(59, 130, 246, 0.4)",  // Leuchteffekt bei Blick
    "unread": "#60a5fa"                       // Ungelesene E-Mails Markierung
  },

  // Glättung der Blickdaten (0.0 = sehr glatt, 1.0 = keine Glättung)
  "smoothing": 0.15
}
```

> **Aktuelle Voreinstellung:** Die Werte sind für das Profil **„ALS / sehr unsicherer Blick"** optimiert — längere Verweilzeiten, größere Toleranz, stärkeres Smoothing. Für Nutzer mit stabilerer Blickkontrolle können die Werte reduziert werden (z.B. `dwell.mailCard`: 800, `tolerance`: 15, `smoothing`: 0.3).

**Beispiele für Anpassungen:**

| Ziel | Änderung |
|------|----------|
| Längere Dwell-Zeit für unsichere Nutzer | `dwell.mailCard` von 1300 auf 1500 erhöhen |
| Kürzere Dwell-Zeit für stabile Nutzer | `dwell.mailCard` auf 800 reduzieren |
| Größere Klickziele | `ui.cardMinHeight` auf 180, `ui.buttonMinHeight` auf 120 |
| Helles Farbschema | `theme.bg` auf `#f8fafc`, `theme.text` auf `#1e293b`, etc. |
| Langsameres Scrollen | `scroll.speed` auf 1 reduzieren |
| Größerer Cursor | `cursor.size` auf 100 |
| Mehr Abstand zwischen Karten | `ui.cardGap` auf 32 |
| Dickerer Fortschrittsbalken | `dwell.dwellBarHeight` auf 12 |
| Vorlesen-Dwell kürzer | `dwell.speakButton` auf 800 |
| Pfeil-Buttons statt Rand-Scroll | `scroll.useArrowButtons` auf `true`, `scroll.edgeScrollEnabled` auf `false` |
| Größere Scroll-Pfeile | `scroll.arrowWidth` auf 100, `scroll.arrowHeight` auf 160 |
| Schnellere Pfeil-Reaktion | `dwell.arrowButtons` auf 500 |

**API-Zugriff auf die Config:**

Die Config kann auch programmatisch gelesen und geschrieben werden:

```bash
# Config lesen
curl http://localhost:3001/config

# Config aktualisieren (komplettes JSON-Objekt senden)
curl -X PUT http://localhost:3001/config \
  -H "Content-Type: application/json" \
  -d '{"dwell":{"mailCard":1200,...}}'
```

### Umgebungsvariablen (.env)

| Variable | Pflicht | Standard | Beschreibung |
|----------|---------|----------|-------------|
| `GMX_EMAIL` | Ja | — | GMX E-Mail-Adresse |
| `GMX_PASSWORD` | Ja | — | GMX Passwort (bei 2FA: App-Passwort) |
| `TOBII_BRIDGE_PATH` | Nein | — | Pfad zur tobii-bridge Binary. Leer = Maus-Fallback |
| `PORT` | Nein | `3001` | Port des API-Servers |
| `VITE_MOUSE_FALLBACK_DELAY` | Nein | `0` | Millisekunden bis zum Maus-Fallback (0 = sofort, 3000 = wie mit Eye Tracker) |

### API-Endpunkte

| Methode | Pfad | Query-Parameter | Beschreibung |
|---------|------|----------------|-------------|
| GET | `/api/folders` | — | Alle IMAP-Ordner auflisten |
| GET | `/api/messages` | `folder`, `page`, `limit` | E-Mails paginiert laden |
| GET | `/api/messages/:uid` | `folder` | Einzelne E-Mail laden (Text + HTML) |
| GET | `/config` | — | Aktuelle Config lesen |
| PUT | `/config` | — | Config aktualisieren (JSON Body) |

---

## Tech Stack

- **Backend:** Node.js, Express, ImapFlow, ws (WebSocket), Mailparser
- **Frontend:** React 19, Vite 6, TypeScript
- **Eye Tracking:** Tobii Stream Engine SDK (C) für Eye Tracker 5, Windows Control Maus-Emulation für Dynavox I-Series
- **Sicherheit:** DOMPurify für HTML-E-Mail-Sanitisierung
- **Barrierefreiheit:** Web Speech API für Vorlese-Funktion (nutzt Windows SAPI / Communicator 5 Stimmen)
- **Deployment:** Single-Port Production Server (Express static + SPA), Windows Startup-Scripts mit Auto-Install, Live-Config via JSON

---

## Entwicklung mit Copilot

Dieses Projekt enthält Workspace-Anweisungen für GitHub Copilot unter `.github/copilot-instructions.md`. Diese stellen sicher, dass Copilot:

- **Barrierefreiheit priorisiert** — große Klickziele, Dwell-Click-Unterstützung, keine Hover-only-Interaktionen
- **Wichtige Code-Stellen kommentiert** — domänenspezifische Logik (Gaze, Dwell) auf Deutsch, generische Technik auf Englisch
- **Das README aktuell hält** — bei Änderungen an Features, Architektur oder Config
- **Das Config-System nutzt** — UI-Parameter über `gazemail.config.json`, nicht hardcoden
- **Sicherheit beachtet** — HTML-E-Mails immer mit DOMPurify sanitisieren
