import { useEffect, useRef, useCallback, useState } from "react";
import { useGaze } from "./GazeProvider";
import { useConfig } from "../config/ConfigProvider";

interface DwellClickOptions {
  /** Duration in ms the gaze must stay on the element (default 800) */
  dwellTime?: number;
  /** Called when the dwell click fires */
  onActivate: () => void;
  /** Whether the hook is enabled */
  enabled?: boolean;
}

export interface DwellState {
  /** Progress from 0 to 1 while the gaze is on the element */
  progress: number;
  /** Whether the gaze is currently on this element */
  isGazed: boolean;
}

/**
 * Kern-Hook für Blicksteuerung: "Verweilen = Klicken"
 *
 * Zwei Betriebsarten (gesteuert über config.dwell.useNativeDwell):
 *
 * 1. useNativeDwell = false (Eye Tracker 5 / Entwicklung):
 *    GazeMails eigene Dwell-Logik misst die Verweildauer und löst
 *    onActivate() aus wenn dwellTime erreicht ist. onClick wird ignoriert.
 *
 * 2. useNativeDwell = true (Tobii Dynavox I-Series):
 *    Windows Control Dwell-Click bleibt aktiv und erzeugt echte Mausklicks.
 *    Der Hook zeigt nur visuelles Feedback (Dwell-Bar), löst aber NICHT
 *    selbst aus. Stattdessen liefert handleClick() den onClick-Handler,
 *    der auf den von Windows Control erzeugten Klick reagiert.
 *    → So funktionieren auch alle anderen Programme weiterhin per Blick.
 *
 * Toleranzzone: Das Element wird um `config.dwell.tolerance` Pixel
 * in alle Richtungen vergrößert, da der Blick nie pixelgenau trifft.
 * Dies ist entscheidend für Nutzer mit eingeschränkter Blickkontrolle.
 */
export function useDwellClick<T extends HTMLElement>({
  dwellTime = 800,
  onActivate,
  enabled = true,
}: DwellClickOptions): {
  ref: React.RefCallback<T>;
  dwellState: DwellState;
  /** onClick-Handler für Elemente: Aktiviert nur im nativen Dwell-Modus
   *  (Windows Control), ignoriert Klicks im eigenen Dwell-Modus. */
  handleClick: () => void;
} {
  const gaze = useGaze();
  const config = useConfig();
  const elementRef = useRef<T | null>(null);
  const enterTime = useRef<number | null>(null);
  const animRef = useRef<number>(0);
  const firedRef = useRef(false);
  const [dwellState, setDwellState] = useState<DwellState>({
    progress: 0,
    isGazed: false,
  });

  const ref = useCallback((node: T | null) => {
    elementRef.current = node;
  }, []);

  useEffect(() => {
    if (!enabled || !gaze.isTracking) {
      enterTime.current = null;
      firedRef.current = false;
      setDwellState({ progress: 0, isGazed: false });
      return;
    }

    const el = elementRef.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    // Toleranzzone: Element-Grenzen um `pad` Pixel erweitern,
    // damit unpräziser Blick trotzdem als "auf dem Element" zählt
    const pad = config.dwell.tolerance;
    const isInside =
      gaze.x >= rect.left - pad &&
      gaze.x <= rect.right + pad &&
      gaze.y >= rect.top - pad &&
      gaze.y <= rect.bottom + pad;

    if (isInside) {
      if (enterTime.current === null) {
        enterTime.current = Date.now();
        firedRef.current = false;
      }

      // Dwell-Fortschritt berechnen (0–1) für die visuelle Dwell-Bar
      const elapsed = Date.now() - enterTime.current;
      const progress = Math.min(elapsed / dwellTime, 1);

      setDwellState({ progress, isGazed: true });

      // Bei 100% Fortschritt: Aktion auslösen — aber NUR im eigenen Dwell-Modus.
      // Im nativen Modus (I-Series) übernimmt Windows Control den Klick,
      // die Dwell-Bar dient nur als visuelles Feedback.
      if (progress >= 1 && !firedRef.current && !config.dwell.useNativeDwell) {
        firedRef.current = true;
        onActivate();
      }
    } else {
      if (enterTime.current !== null) {
        enterTime.current = null;
        firedRef.current = false;
        setDwellState({ progress: 0, isGazed: false });
      }
    }
  }, [gaze.x, gaze.y, gaze.isTracking, dwellTime, onActivate, enabled]);

  // Cleanup animation frame on unmount
  useEffect(() => {
    return () => cancelAnimationFrame(animRef.current);
  }, []);

  // onClick-Handler: Aktiviert nur im nativen Dwell-Modus (Windows Control).
  // Im eigenen Dwell-Modus wird onClick ignoriert, da der Hook bereits auslöst.
  // Verhindert Doppelauslösung wenn beide Mechanismen aktiv wären.
  const handleClick = useCallback(() => {
    if (config.dwell.useNativeDwell) {
      onActivate();
    }
  }, [config.dwell.useNativeDwell, onActivate]);

  return { ref, dwellState, handleClick };
}
