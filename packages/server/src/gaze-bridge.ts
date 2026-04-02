import { ChildProcess, spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { WebSocketServer, WebSocket } from "ws";
import type { Server } from "node:http";

export interface GazePoint {
  x: number;
  y: number;
  ts: number;
}

/**
 * Gaze-Bridge: Verbindet den Tobii Eye Tracker (C-Binary) mit dem Browser.
 *
 * Architektur: tobii-bridge (C) → stdout JSON → Node.js → WebSocket → React Client
 *
 * Wenn TOBII_BRIDGE_PATH gesetzt ist, wird die C-Binary gespawnt und ihre
 * stdout-Zeilen als Gaze-Daten per WebSocket an alle Clients gebroadcastet.
 * Auto-Restart nach 3s bei Absturz der Bridge.
 *
 * Ohne TOBII_BRIDGE_PATH: Kein Spawn, Client nutzt automatisch Maus-Fallback
 * (wichtig für I-Series, wo Windows Control die Maus steuert).
 */
export function createGazeBridge(server: Server): WebSocketServer {
  const wss = new WebSocketServer({ server, path: "/ws" });
  const clients = new Set<WebSocket>();

  wss.on("connection", (ws) => {
    clients.add(ws);
    ws.on("close", () => clients.delete(ws));
  });

  function broadcast(data: GazePoint) {
    const json = JSON.stringify(data);
    for (const ws of clients) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(json);
      }
    }
  }

  // Try to spawn the Tobii bridge executable
  const bridgePath = process.env.TOBII_BRIDGE_PATH;
  if (bridgePath) {
    startTobiiBridge(bridgePath, broadcast);
  } else {
    console.log(
      "[gaze-bridge] No TOBII_BRIDGE_PATH set — using mouse fallback mode in browser"
    );
  }

  return wss;
}

function startTobiiBridge(
  bridgePath: string,
  onGaze: (point: GazePoint) => void
) {
  let proc: ChildProcess | null = null;

  function launch() {
    console.log(`[gaze-bridge] Starting Tobii bridge: ${bridgePath}`);
    proc = spawn(bridgePath, [], { stdio: ["ignore", "pipe", "pipe"] });

    const rl = createInterface({ input: proc.stdout! });
    rl.on("line", (line) => {
      try {
        const data = JSON.parse(line) as GazePoint;
        if (
          typeof data.x === "number" &&
          typeof data.y === "number" &&
          typeof data.ts === "number"
        ) {
          onGaze(data);
        }
      } catch {
        // ignore malformed lines
      }
    });

    proc.stderr?.on("data", (chunk: Buffer) => {
      console.error(`[tobii-bridge] ${chunk.toString().trim()}`);
    });

    proc.on("exit", (code) => {
      console.warn(`[gaze-bridge] Tobii bridge exited with code ${code}`);
      // Auto-restart after 3s
      setTimeout(launch, 3000);
    });
  }

  launch();
}
