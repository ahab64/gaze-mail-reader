import { useCallback, useEffect, useRef, useState } from "react";
import { useDwellClick } from "../gaze/useDwellClick";
import { useGazeScroll } from "../gaze/useGazeScroll";
import { useConfig } from "../config/ConfigProvider";
import { ScrollArrows } from "../components/ScrollArrows";

interface MailSummary {
  uid: number;
  subject: string;
  from: string;
  date: string;
  seen: boolean;
}

interface InboxViewProps {
  folder: string;
  onSelectMail: (uid: number) => void;
}

export function InboxView({ folder, onSelectMail }: InboxViewProps) {
  const config = useConfig();
  const [messages, setMessages] = useState<MailSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Wenn ein Scroll-Pfeil angeschaut wird, sollen MailCards nicht auslösen
  const [arrowGazed, setArrowGazed] = useState(false);
  const arrowGazedCount = useRef(0);
  const handleArrowGaze = useCallback((isGazed: boolean) => {
    arrowGazedCount.current += isGazed ? 1 : -1;
    setArrowGazed(arrowGazedCount.current > 0);
  }, []);

  // Rand-Scroll aktivieren: Blick an Ober-/Unterkante scrollt die E-Mail-Liste
  useGazeScroll(scrollRef);

  useEffect(() => {
    setLoading(true);
    setError(null);
    fetch(`/api/messages?folder=${encodeURIComponent(folder)}&page=${page}&limit=15`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        setMessages(data.messages);
        setTotal(data.total);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [folder, page]);

  const handleNextPage = useCallback(() => {
    setPage((p) => p + 1);
  }, []);

  const handlePrevPage = useCallback(() => {
    setPage((p) => Math.max(1, p - 1));
  }, []);

  // "Nach oben"-Button: Scrollt die Inbox-Liste zum Anfang zurück
  const handleScrollTop = useCallback(() => {
    scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const { ref: topRef, dwellState: topDwell, handleClick: topClick } =
    useDwellClick<HTMLButtonElement>({
      onActivate: handleScrollTop,
      dwellTime: config.dwell.backButton,
    });

  if (loading) {
    return <div className="loading">E-Mails werden geladen...</div>;
  }

  if (error) {
    return <div className="error">Fehler: {error}</div>;
  }

  return (
    <div className="inbox-view-wrapper">
      {/* Sticky Top-Bar: "Nach oben" immer sichtbar am oberen Bildrand */}
      <div className="top-bar">
        <button
          ref={topRef}
          className={`back-button ${topDwell.isGazed ? "gazed" : ""}`}
          style={{ minHeight: config.ui.backButtonMinHeight }}
          onClick={topClick}
        >
          ↑ Nach oben
          {topDwell.isGazed && (
            <div
              className="dwell-bar"
              style={{ width: `${topDwell.progress * 100}%` }}
            />
          )}
        </button>
      </div>

      <div className="inbox-view" ref={scrollRef}>
      <ScrollArrows scrollRef={scrollRef} onGazeChange={handleArrowGaze} />
      <h1 className="inbox-title">
        Posteingang ({total} E-Mails)
      </h1>

      <div className="mail-list">
        {messages.map((msg) => (
          <MailCard key={msg.uid} mail={msg} onSelect={onSelectMail} dwellEnabled={!arrowGazed} />
        ))}
        {messages.length === 0 && (
          <div className="empty">Keine E-Mails in diesem Ordner.</div>
        )}
      </div>

      <div className="pagination">
        {page > 1 && (
          <DwellButton label="← Neuere" onActivate={handlePrevPage} dwellTime={config.dwell.pagination} minHeight={config.ui.buttonMinHeight} />
        )}
        <span className="page-info">Seite {page}</span>
        {page * 15 < total && (
          <DwellButton label="Ältere →" onActivate={handleNextPage} dwellTime={config.dwell.pagination} minHeight={config.ui.buttonMinHeight} />
        )}
      </div>
    </div>
    </div>
  );
}

function MailCard({
  mail,
  onSelect,
  dwellEnabled = true,
}: {
  mail: MailSummary;
  onSelect: (uid: number) => void;
  dwellEnabled?: boolean;
}) {
  const config = useConfig();
  const handleActivate = useCallback(() => {
    onSelect(mail.uid);
  }, [mail.uid, onSelect]);

  // handleClick vom Hook verwenden — verhindert Doppelauslösung
  // und stellt sicher, dass die Logik konsistent mit allen anderen Komponenten ist
  const { ref, dwellState, handleClick } = useDwellClick<HTMLDivElement>({
    onActivate: handleActivate,
    dwellTime: config.dwell.mailCard,
    enabled: dwellEnabled,
  });

  const dateStr = mail.date
    ? new Date(mail.date).toLocaleDateString("de-DE", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

  return (
    <div
      ref={ref}
      className={`mail-card ${mail.seen ? "seen" : "unread"} ${dwellState.isGazed ? "gazed" : ""}`}
      style={{
        minHeight: config.ui.cardMinHeight,
        borderColor: dwellState.isGazed
          ? `rgba(59, 130, 246, ${0.4 + dwellState.progress * 0.6})`
          : undefined,
      }}
      onClick={handleClick}
    >
      {dwellState.isGazed && (
        <div
          className="dwell-bar"
          style={{ width: `${dwellState.progress * 100}%` }}
        />
      )}
      <div className="mail-from">{mail.from}</div>
      <div className="mail-subject">{mail.subject}</div>
      <div className="mail-date">{dateStr}</div>
    </div>
  );
}

function DwellButton({
  label,
  onActivate,
  dwellTime,
  minHeight,
}: {
  label: string;
  onActivate: () => void;
  dwellTime?: number;
  minHeight?: number;
}) {
  const { ref, dwellState, handleClick } = useDwellClick<HTMLButtonElement>({
    onActivate,
    dwellTime: dwellTime ?? 1000,
  });

  return (
    <button
      ref={ref}
      className={`dwell-button ${dwellState.isGazed ? "gazed" : ""}`}
      style={minHeight ? { minHeight } : undefined}
      onClick={handleClick}
    >
      {label}
      {dwellState.isGazed && (
        <div
          className="dwell-bar"
          style={{ width: `${dwellState.progress * 100}%` }}
        />
      )}
    </button>
  );
}
