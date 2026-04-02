import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from "react";

export interface GazeMailConfig {
  dwell: {
    mailCard: number;
    backButton: number;
    /** Dwell-Zeit für den Vorlesen-Button (ms) */
    speakButton: number;
    pagination: number;
    /** Dwell-Zeit für Scroll-Pfeil-Buttons (ms) */
    arrowButtons: number;
    tolerance: number;
    dwellBarHeight: number;
    /** true = Windows Control Dwell-Click bleibt aktiv, GazeMail nutzt onClick.
     *  false = GazeMails eigene Dwell-Logik löst aus (für Eye Tracker 5 / Entwicklung). */
    useNativeDwell: boolean;
  };
  scroll: {
    edgeSize: number;
    speed: number;
    /** false = Rand-Scrollen deaktiviert */
    edgeScrollEnabled: boolean;
    /** true = Pfeil-Buttons am rechten Rand */
    useArrowButtons: boolean;
    /** Breite der Pfeil-Buttons in Pixel */
    arrowWidth: number;
    /** Höhe der Pfeil-Buttons in Pixel */
    arrowHeight: number;
  };
  cursor: {
    size: number;
    color: string;
    background: string;
    borderWidth: number;
  };
  ui: {
    fontSize: number;
    cardMinHeight: number;
    buttonMinHeight: number;
    backButtonMinHeight: number;
    cardGap: number;
  };
  theme: {
    bg: string;
    bgCard: string;
    bgCardHover: string;
    text: string;
    textMuted: string;
    accent: string;
    accentGlow: string;
    unread: string;
  };
  smoothing: number;
}

const DEFAULT_CONFIG: GazeMailConfig = {
  dwell: { mailCard: 1300, backButton: 1000, speakButton: 1200, pagination: 1500, arrowButtons: 800, tolerance: 30, dwellBarHeight: 10, useNativeDwell: false },
  scroll: { edgeSize: 150, speed: 2, edgeScrollEnabled: true, useArrowButtons: false, arrowWidth: 80, arrowHeight: 120 },
  cursor: {
    size: 75,
    color: "rgba(59, 130, 246, 0.8)",
    background: "rgba(59, 130, 246, 0.3)",
    borderWidth: 3,
  },
  ui: {
    fontSize: 22,
    cardMinHeight: 150,
    buttonMinHeight: 90,
    backButtonMinHeight: 100,
    cardGap: 24,
  },
  theme: {
    bg: "#0f172a",
    bgCard: "#1e293b",
    bgCardHover: "#334155",
    text: "#e2e8f0",
    textMuted: "#94a3b8",
    accent: "#3b82f6",
    accentGlow: "rgba(59, 130, 246, 0.4)",
    unread: "#60a5fa",
  },
  smoothing: 0.15,
};

interface ConfigContextValue {
  config: GazeMailConfig;
  reload: () => Promise<void>;
}

const ConfigContext = createContext<ConfigContextValue>({
  config: DEFAULT_CONFIG,
  reload: async () => {},
});

export function useConfig(): GazeMailConfig {
  return useContext(ConfigContext).config;
}

export function useConfigReload(): () => Promise<void> {
  return useContext(ConfigContext).reload;
}

export function ConfigProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<GazeMailConfig>(DEFAULT_CONFIG);
  const [configError, setConfigError] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/config");
      if (res.ok) {
        const data = await res.json();
        setConfig(data);
        setConfigError(false);
      } else {
        setConfigError(true);
      }
    } catch {
      setConfigError(true);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Theme als CSS Custom Properties setzen, damit index.css die Werte nutzen kann.
  // So wirken Config-Änderungen sofort ohne Rebuild (nur Browser-Refresh nötig).
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--bg", config.theme.bg);
    root.style.setProperty("--bg-card", config.theme.bgCard);
    root.style.setProperty("--bg-card-hover", config.theme.bgCardHover);
    root.style.setProperty("--text", config.theme.text);
    root.style.setProperty("--text-muted", config.theme.textMuted);
    root.style.setProperty("--accent", config.theme.accent);
    root.style.setProperty("--accent-glow", config.theme.accentGlow);
    root.style.setProperty("--unread", config.theme.unread);
    root.style.setProperty("--card-gap", `${config.ui.cardGap}px`);
    root.style.setProperty("--dwell-bar-height", `${config.dwell.dwellBarHeight}px`);
    root.style.fontSize = `${config.ui.fontSize}px`;
  }, [config]);

  return (
    <ConfigContext.Provider value={{ config, reload: load }}>
      {/* Visueller Hinweis für Betreuer: Config konnte nicht geladen werden */}
      {configError && (
        <div style={{
          background: "#7f1d1d",
          color: "#fecaca",
          padding: "0.5rem 1rem",
          fontSize: "0.9rem",
          textAlign: "center",
        }}>
          ⚠ Konfiguration konnte nicht geladen werden — Standardwerte aktiv
        </div>
      )}
      {children}
    </ConfigContext.Provider>
  );
}
