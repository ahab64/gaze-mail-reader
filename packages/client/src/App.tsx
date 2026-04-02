import { useState, useCallback } from "react";
import { ConfigProvider } from "./config/ConfigProvider";
import { GazeProvider } from "./gaze/GazeProvider";
import { GazeCursor } from "./gaze/GazeCursor";
import { InboxView } from "./views/InboxView";
import { EmailView } from "./views/EmailView";
import "./index.css";

type View =
  | { kind: "inbox" }
  | { kind: "email"; uid: number };

/**
 * Haupt-App: Einfache Zwei-Ansichten-Navigation (Inbox ↔ E-Mail).
 *
 * Provider-Hierarchie:
 *   ConfigProvider → GazeProvider → GazeCursor + Views
 *
 * ConfigProvider: Lädt gazemail.config.json, setzt CSS-Variablen
 * GazeProvider: Empfängt Blickdaten (WebSocket oder Maus-Fallback)
 * GazeCursor: Visueller Blick-Cursor (blauer Kreis)
 *
 * Keine Router-Library nötig — nur zwei Views, Wechsel per State.
 */
export default function App() {
  const [view, setView] = useState<View>({ kind: "inbox" });
  const [folder] = useState("INBOX");

  const handleSelectMail = useCallback((uid: number) => {
    setView({ kind: "email", uid });
  }, []);

  const handleBack = useCallback(() => {
    setView({ kind: "inbox" });
  }, []);

  return (
    <ConfigProvider>
      <GazeProvider>
        <GazeCursor />
        <div className="app-container">
          {/* Header als sichere Ruhezone: Keine interaktiven Elemente,
              der Nutzer kann hier die Augen ausruhen ohne versehentlich etwas auszulösen */}
          <header className="app-header">
            <h2 className="app-logo">👁️ GazeMail</h2>
            <span className="app-folder">{folder}</span>
            <span className="rest-zone-label">Ruhezone</span>
          </header>
          <main className="app-main">
            {view.kind === "inbox" && (
              <InboxView folder={folder} onSelectMail={handleSelectMail} />
            )}
            {view.kind === "email" && (
              <EmailView uid={view.uid} folder={folder} onBack={handleBack} />
            )}
          </main>
        </div>
      </GazeProvider>
    </ConfigProvider>
  );
}
