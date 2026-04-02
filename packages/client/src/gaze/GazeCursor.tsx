import { useGaze } from "./GazeProvider";
import { useRef, useEffect } from "react";
import { useConfig } from "../config/ConfigProvider";

/**
 * Visueller Blick-Cursor: Halbtransparenter blauer Kreis, der der
 * Blickposition folgt. Gibt dem Nutzer Rückmeldung, wohin er schaut.
 *
 * Wird nur angezeigt wenn Tracking aktiv ist (Eye Tracker oder Maus-Fallback).
 * Größe und Farbe sind über gazemail.config.json konfigurierbar.
 * Verwendet transform statt top/left für GPU-beschleunigte Positionierung.
 */
export function GazeCursor() {
  const gaze = useGaze();
  const { cursor } = useConfig();
  const cursorRef = useRef<HTMLDivElement>(null);
  const half = cursor.size / 2;

  // Use requestAnimationFrame for smooth movement
  useEffect(() => {
    if (!cursorRef.current || !gaze.isTracking) return;
    cursorRef.current.style.transform = `translate(${gaze.x - half}px, ${gaze.y - half}px)`;
  }, [gaze.x, gaze.y, gaze.isTracking, half]);

  if (!gaze.isTracking) return null;

  return (
    <div
      ref={cursorRef}
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: cursor.size,
        height: cursor.size,
        borderRadius: "50%",
        background: cursor.background,
        border: `${cursor.borderWidth}px solid ${cursor.color}`,
        pointerEvents: "none",
        zIndex: 99999,
        willChange: "transform",
        transition: "opacity 0.2s",
      }}
    />
  );
}
