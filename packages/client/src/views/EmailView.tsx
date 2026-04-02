import { useCallback, useEffect, useRef, useState } from "react";
import DOMPurify from "dompurify";
import { useDwellClick } from "../gaze/useDwellClick";
import { useGazeScroll } from "../gaze/useGazeScroll";
import { useConfig } from "../config/ConfigProvider";
import { ScrollArrows } from "../components/ScrollArrows";

interface MailDetail {
  uid: number;
  subject: string;
  from: string;
  to: string;
  date: string;
  textBody: string;
  htmlBody: string;
}

interface EmailViewProps {
  uid: number;
  folder: string;
  onBack: () => void;
}

export function EmailView({ uid, folder, onBack }: EmailViewProps) {
  const config = useConfig();
  const [mail, setMail] = useState<MailDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useGazeScroll(scrollRef);

  const [isSpeaking, setIsSpeaking] = useState(false);

  const { ref: backRef, dwellState: backDwell, handleClick: backClick } =
    useDwellClick<HTMLButtonElement>({
      onActivate: onBack,
      dwellTime: config.dwell.backButton,
    });

  // Vorlesen: Nutzt die Web Speech API (greift auf Windows SAPI-Stimmen zu,
  // die auch vom Communicator 5 verwendet werden)
  const handleSpeak = useCallback(() => {
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    if (!mail) return;
    const text = mail.textBody || new DOMParser().parseFromString(mail.htmlBody, "text/html").body.textContent || "";
    if (!text.trim()) return;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "de-DE";
    utterance.rate = 0.9;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utterance);
    setIsSpeaking(true);
  }, [mail, isSpeaking]);

  // Vorlesen stoppen wenn die View verlassen wird
  useEffect(() => {
    return () => { window.speechSynthesis.cancel(); };
  }, []);

  const { ref: speakRef, dwellState: speakDwell, handleClick: speakClick } =
    useDwellClick<HTMLButtonElement>({
      onActivate: handleSpeak,
      dwellTime: config.dwell.speakButton,
    });

  useEffect(() => {
    setLoading(true);
    setError(null);
    fetch(`/api/messages/${uid}?folder=${encodeURIComponent(folder)}`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => setMail(data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [uid, folder]);

  // Layout-Schutz: Gleiche Struktur wie geladene Ansicht
  // verhindert UI-Sprung beim Übergang Loading → Loaded
  if (loading) {
    return (
      <div className="email-view-wrapper">
        <div className="top-bar">
          <div
            className="back-button"
            style={{ minHeight: config.ui.backButtonMinHeight, opacity: 0.5 }}
          >
            ← Zurück zum Posteingang
          </div>
        </div>
        <div className="loading">E-Mail wird geladen...</div>
      </div>
    );
  }

  if (error || !mail) {
    return <div className="error">Fehler: {error ?? "E-Mail nicht gefunden"}</div>;
  }

  const dateStr = mail.date
    ? new Date(mail.date).toLocaleDateString("de-DE", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

  // Sicherheit: Bevorzugt Text-Body (sicher), HTML nur als Fallback
  // mit strikter DOMPurify-Whitelist (verhindert XSS aus E-Mail-Inhalten)
  // Sicherheit: "style" aus ALLOWED_ATTR entfernt — verhindert CSS-Injection
  // (bösartige E-Mail könnte sonst per style="position:fixed" die UI überdecken).
  // "a" aus ALLOWED_TAGS entfernt — Links sind per Augensteuerung nicht erreichbar
  // (zu klein, kein Dwell-Feedback). Linktext bleibt sichtbar, nur <a>-Tag wird entfernt.
  const bodyHtml = mail.textBody
    ? `<pre style="white-space:pre-wrap;word-break:break-word;font-family:inherit;margin:0">${escapeHtml(mail.textBody)}</pre>`
    : DOMPurify.sanitize(mail.htmlBody, {
        ALLOWED_TAGS: [
          "p", "br", "div", "span", "b", "i", "u", "strong", "em",
          "h1", "h2", "h3", "h4", "ul", "ol", "li", "blockquote",
          "table", "tr", "td", "th", "thead", "tbody", "img",
        ],
        ALLOWED_ATTR: ["href", "src", "alt"],
        ALLOW_DATA_ATTR: false,
      });

  return (
    <div className="email-view-wrapper">
      {/* Sticky Top-Bar: Immer sichtbar am oberen Bildrand */}
      <div className="top-bar">
        <button
          ref={backRef}
          className={`back-button ${backDwell.isGazed ? "gazed" : ""}`}
          style={{ minHeight: config.ui.backButtonMinHeight }}
          onClick={backClick}
        >
          ← Zurück zum Posteingang
          {backDwell.isGazed && (
            <div
              className="dwell-bar"
              style={{ width: `${backDwell.progress * 100}%` }}
            />
          )}
        </button>
        <button
          ref={speakRef}
          className={`speak-button ${speakDwell.isGazed ? "gazed" : ""} ${isSpeaking ? "speaking" : ""}`}
          style={{ minHeight: config.ui.backButtonMinHeight }}
          onClick={speakClick}
        >
          {isSpeaking ? "⏹ Stoppen" : "🔊 Vorlesen"}
          {speakDwell.isGazed && (
            <div
              className="dwell-bar"
              style={{ width: `${speakDwell.progress * 100}%` }}
            />
          )}
        </button>
      </div>

      <div className="email-view" ref={scrollRef}>
      <ScrollArrows scrollRef={scrollRef} />

      <div className="email-header">
        <h1 className="email-subject">{mail.subject}</h1>
        <div className="email-meta">
          <div><strong>Von:</strong> {mail.from}</div>
          <div><strong>An:</strong> {mail.to}</div>
          <div><strong>Datum:</strong> {dateStr}</div>
        </div>
      </div>

      <div
        className="email-body"
        dangerouslySetInnerHTML={{ __html: bodyHtml }}
      />
    </div>
    </div>
  );
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
