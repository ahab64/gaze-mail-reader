# GazeMail — Copilot Instructions

## Zielgruppe & Kontext

GazeMail ist ein E-Mail-Reader für **schwerstbehinderte Nutzer**, die ausschließlich per **Augensteuerung** (Tobii Eye Tracker) interagieren. Selbst die Blicksteuerung fällt diesen Nutzern schwer. Jede Designentscheidung muss das berücksichtigen:

- **Große Klickziele** (min. 110px Höhe für Karten, 70–80px für Buttons)
- **Lange Dwell-Zeiten** (800ms+), keine schnellen Interaktionen
- **Hoher Kontrast**, große Schrift (18px Basis)
- **Keine Tastatureingabe**, keine Doppelklicks, keine Rechtsklicks
- **Tolerante Trefferzone** (15px Padding um Elemente)

Zielplattform: **Tobii Dynavox I-Series** (I-13/I-16) mit Windows 10, gestartet aus **Communicator 5**.

## Architektur

Monorepo mit 3 Packages (npm Workspaces):

| Package | Sprache | Aufgabe |
|---------|---------|---------|
| `packages/client` | React 19 + TypeScript + Vite | UI mit Gaze-Interaktion |
| `packages/server` | Express + TypeScript | IMAP-Relay, WebSocket-Gaze-Bridge, Config-API |
| `packages/tobii-bridge` | C | Liest Tobii Stream Engine SDK, gibt JSON-Gaze-Daten auf stdout |

Datenfluss: `Tobii Tracker → tobii-bridge (C) → stdout JSON → Server (Node.js) → WebSocket → React Client`

Auf der I-Series: `Augen → Windows Control → Maus-Emulation → Browser Mouse-Events → GazeProvider (Fallback)`

## Build & Run

```bash
npm install                  # Monorepo-Install
npm run dev:server           # Express auf :3001
npm run dev:client           # Vite auf :5173 (proxied zu :3001)
npm run build && npm start   # Production: alles auf :3001
```

## Konventionen

### Code-Kommentare
- **Wichtige Stellen im Code IMMER kommentieren** — erkläre das *Warum*, nicht das *Was*
- Kommentare auf Deutsch für domänenspezifische Logik (Gaze, Dwell, Accessibility)
- Kommentare auf Englisch für generische Technik (API, WebSocket, Build)

### Barrierefreiheit (oberste Priorität)
- Keine UI-Elemente unter 70px Höhe
- Jedes interaktive Element braucht Dwell-Click-Unterstützung (`useDwellClick` Hook)
- Der Hook liefert `handleClick` — **immer als onClick verwenden**, nie `onActivate` direkt
- `handleClick` aktiviert nur im nativen Modus (`useNativeDwell: true`), verhindert Doppelauslösung
- Fortschrittsbalken (Dwell-Bar) immer sichtbar bei Blickfokus
- Gaze-Toleranz einhalten (`config.dwell.tolerance`)
- Kein Hover-only-Feedback — alles muss auch per Dwell funktionieren
- Scrollen nur per `useGazeScroll` (Blick an Rand = Scroll)

### State Management
- Nur React Context API — kein Redux/Zustand
- `ConfigProvider` für Live-Config, `GazeProvider` für Gaze-State
- UI-State lokal per `useState`

### Config-System
- Alle UI-Parameter in `gazemail.config.json` (nicht hardcoden)
- Änderungen ohne Rebuild wirksam (Live-Reload per `/config` API)
- CSS Custom Properties aus Config-Werten ableiten

### Sicherheit
- HTML-E-Mails **immer** mit DOMPurify sanitisieren (Whitelist-Ansatz)
- Keine `eval()`, kein unsanitisiertes `dangerouslySetInnerHTML`
- IMAP-Credentials nur über `.env`, nie im Code

### README
- README.md **immer aktualisieren** wenn sich Features, Architektur, Config oder Setup ändern
- README ist auf Deutsch (Zielgruppe: Betreuer/Therapeuten der Nutzer)

## Wichtige Dateien

| Datei | Warum wichtig |
|-------|---------------|
| `gazemail.config.json` | Live-Konfiguration — steuert alle Dwell-Zeiten, Größen, Farben |
| `packages/client/src/gaze/useDwellClick.ts` | Kern-Hook: Verweilen = Klicken |
| `packages/client/src/gaze/GazeProvider.tsx` | Gaze-Datenstrom, Smoothing, Mouse-Fallback |
| `packages/client/src/gaze/useGazeScroll.ts` | Rand-Scroll-Logik |
| `packages/server/src/gaze-bridge.ts` | Tobii→WebSocket Bridge, Auto-Reconnect |
| `packages/tobii-bridge/main.c` | Native Tobii SDK Integration |
