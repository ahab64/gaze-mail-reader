import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useConfig } from "../config/ConfigProvider";

export interface GazeData {
  /** Viewport x in pixels */
  x: number;
  /** Viewport y in pixels */
  y: number;
  /** Whether the tracker is actively providing data */
  isTracking: boolean;
  /** true when using mouse fallback instead of eye tracker */
  isMouseFallback: boolean;
}

const GazeContext = createContext<GazeData>({
  x: 0,
  y: 0,
  isTracking: false,
  isMouseFallback: false,
});

export function useGaze(): GazeData {
  return useContext(GazeContext);
}

/**
 * How long (ms) to wait for WebSocket gaze data before falling back to mouse.
 * Set to 0 for instant mouse mode (e.g. Tobii Dynavox I-Series with Windows Control).
 */
const MOUSE_FALLBACK_DELAY = Number(
  import.meta.env.VITE_MOUSE_FALLBACK_DELAY ?? 0
);

/**
 * Zentraler Gaze-Provider: Empfängt Blickdaten vom Tobii Eye Tracker
 * über WebSocket und stellt sie als React Context bereit.
 *
 * Zwei Betriebsarten:
 * 1. Eye Tracker aktiv → WebSocket liefert normalisierte Koordinaten (0–1)
 * 2. Kein Tracker (z.B. Tobii Dynavox I-Series) → Maus-Fallback übernimmt,
 *    da Windows Control den Blick bereits in Mausbewegungen umwandelt.
 *
 * Exponentielles Smoothing glättet die Rohdaten, damit der Cursor
 * bei zittrigen Blickbewegungen nicht springt (wichtig für unsere Nutzer).
 */
export function GazeProvider({ children }: { children: ReactNode }) {
  const { smoothing } = useConfig();
  const [gaze, setGaze] = useState<GazeData>({
    x: 0,
    y: 0,
    isTracking: false,
    isMouseFallback: false,
  });

  // Refs für Smoothing-Wert, damit der WebSocket-Handler immer den aktuellen
  // Config-Wert verwendet, ohne dass die gesamte Verbindung neu aufgebaut wird
  const smoothingRef = useRef(smoothing);
  useEffect(() => {
    smoothingRef.current = smoothing;
  }, [smoothing]);

  // Exponentielles Smoothing: Refs statt State, um bei jedem Frame
  // ohne Re-Render glätten zu können (Performance-kritisch bei 60fps Gaze-Stream)
  const smoothX = useRef(0);
  const smoothY = useRef(0);
  const lastWsData = useRef(0);

  // WebSocket-Verbindung zur Gaze-Bridge (Server spawnt tobii-bridge C-Binary)
  useEffect(() => {
    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${proto}//${window.location.host}/ws`;
    let ws: WebSocket | null = null;
    let reconnectTimer: number;

    function connect() {
      ws = new WebSocket(wsUrl);

      ws.onmessage = (ev) => {
        try {
          const data = JSON.parse(ev.data);
          if (typeof data.x !== "number" || typeof data.y !== "number") return;
          // Tobii liefert normalisierte Koordinaten (0–1), hier in Pixel umrechnen
          const rawX = data.x * window.innerWidth;
          const rawY = data.y * window.innerHeight;
          // Exponentielles Smoothing: Je kleiner der Wert (config.smoothing),
          // desto glatter die Bewegung — wichtig für Nutzer mit instabilem Blick
          smoothX.current += (rawX - smoothX.current) * smoothingRef.current;
          smoothY.current += (rawY - smoothY.current) * smoothingRef.current;
          lastWsData.current = Date.now();

          setGaze({
            x: smoothX.current,
            y: smoothY.current,
            isTracking: true,
            isMouseFallback: false,
          });
        } catch {
          /* ignore */
        }
      };

      ws.onclose = () => {
        reconnectTimer = window.setTimeout(connect, 2000);
      };

      ws.onerror = () => ws?.close();
    }

    connect();
    return () => {
      clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, []);

  // Maus-Fallback: Wenn kein Eye Tracker aktiv ist (z.B. auf der I-Series,
  // wo Windows Control die Blickdaten bereits in Mausbewegungen umwandelt),
  // wird die Mausposition als Gaze-Input verwendet.
  // MOUSE_FALLBACK_DELAY=0 → sofortige Mausübernahme (Standard für I-Series)
  useEffect(() => {
    function onMouseMove(e: MouseEvent) {
      // Nur Maus verwenden wenn kein aktueller Tracker-Stream vorhanden
      if (Date.now() - lastWsData.current < MOUSE_FALLBACK_DELAY) return;

      smoothX.current = e.clientX;
      smoothY.current = e.clientY;
      setGaze({
        x: e.clientX,
        y: e.clientY,
        isTracking: true,
        isMouseFallback: true,
      });
    }

    window.addEventListener("mousemove", onMouseMove);
    return () => window.removeEventListener("mousemove", onMouseMove);
  }, []);

  return <GazeContext.Provider value={gaze}>{children}</GazeContext.Provider>;
}
