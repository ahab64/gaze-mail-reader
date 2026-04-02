import { useCallback, useRef, useEffect } from "react";
import { useDwellClick } from "../gaze/useDwellClick";
import { useConfig } from "../config/ConfigProvider";

interface ScrollArrowsProps {
  scrollRef: React.RefObject<HTMLElement | null>;
  /** Callback wenn sich der Gaze-Status eines Pfeils ändert.
   *  true = ein Pfeil wird gerade angeschaut → andere Elemente sollen nicht auslösen */
  onGazeChange?: (isGazed: boolean) => void;
}

/**
 * Pfeil-Navigation am rechten Bildrand: Alternative zum Rand-Scrollen.
 * Aktiviert über config.scroll.useArrowButtons — zwei große Pfeil-Buttons
 * (oben/unten) die per Dwell-Click die Ansicht um eine Mail-Karte weiter springen.
 *
 * Besonders hilfreich für Nutzer, denen das Rand-Scrollen schwer fällt,
 * weil sie den Blick nicht präzise an den Bildschirmrand lenken können.
 */
export function ScrollArrows({ scrollRef, onGazeChange }: ScrollArrowsProps) {
  const config = useConfig();

  // Nur anzeigen wenn in der Config aktiviert
  if (!config.scroll.useArrowButtons) return null;

  // Sprungweite = eine Mail-Karte (Höhe + Abstand)
  const stepSize = config.ui.cardMinHeight + config.ui.cardGap;

  return (
    <div className="scroll-arrows">
      <ScrollArrowButton
        direction="up"
        scrollRef={scrollRef}
        stepSize={stepSize}
        onGazeChange={onGazeChange}
      />
      <ScrollArrowButton
        direction="down"
        scrollRef={scrollRef}
        stepSize={stepSize}
        onGazeChange={onGazeChange}
      />
    </div>
  );
}

function ScrollArrowButton({
  direction,
  scrollRef,
  stepSize,
  onGazeChange,
}: {
  direction: "up" | "down";
  scrollRef: React.RefObject<HTMLElement | null>;
  stepSize: number;
  onGazeChange?: (isGazed: boolean) => void;
}) {
  const config = useConfig();
  const prevGazed = useRef(false);

  // Beim Aktivieren (Dwell abgeschlossen): Genau eine Mail-Karte weiter springen
  const handleActivate = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const amount = direction === "up" ? -stepSize : stepSize;
    el.scrollBy({ top: amount, behavior: "smooth" });
  }, [scrollRef, direction, stepSize]);

  const { ref, dwellState, handleClick } = useDwellClick<HTMLButtonElement>({
    onActivate: handleActivate,
    dwellTime: config.dwell.arrowButtons,
  });

  // Eltern-Komponente informieren wenn sich der Gaze-Status ändert,
  // damit andere Elemente (z.B. MailCards) ihre Dwell-Erkennung pausieren
  useEffect(() => {
    if (dwellState.isGazed !== prevGazed.current) {
      prevGazed.current = dwellState.isGazed;
      onGazeChange?.(dwellState.isGazed);
    }
  }, [dwellState.isGazed, onGazeChange]);

  return (
    <button
      ref={ref}
      className={`scroll-arrow scroll-arrow-${direction} ${dwellState.isGazed ? "gazed" : ""}`}
      style={{ width: config.scroll.arrowWidth, height: config.scroll.arrowHeight }}
      onClick={handleClick}
      aria-label={direction === "up" ? "Vorherige E-Mail" : "Nächste E-Mail"}
    >
      {direction === "up" ? "▲" : "▼"}
      {dwellState.isGazed && (
        <div
          className="dwell-bar"
          style={{ width: `${dwellState.progress * 100}%` }}
        />
      )}
    </button>
  );
}
