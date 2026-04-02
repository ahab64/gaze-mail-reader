import { config } from "dotenv";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(__dirname, "../../../.env") });

import express from "express";
import cors from "cors";
import { createServer } from "node:http";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { apiRouter } from "./api.js";
import { createGazeBridge } from "./gaze-bridge.js";

const PORT = parseInt(process.env.PORT || "3001", 10);
const configPath = resolve(__dirname, "../../../gazemail.config.json");

const app = express();
app.use(cors());
app.use(express.json());
app.use("/api", apiRouter);

// Config-Endpunkt: Liest/schreibt gazemail.config.json zur Laufzeit.
// Ermöglicht Live-Anpassung aller UI-Parameter (Dwell-Zeiten, Farben, Größen)
// ohne Rebuild — besonders wichtig für Therapeuten, die die App an
// die individuellen Fähigkeiten des Nutzers anpassen.
app.get("/config", (_req, res) => {
  try {
    const raw = readFileSync(configPath, "utf-8");
    res.json(JSON.parse(raw));
  } catch {
    res.status(500).json({ error: "Config not found" });
  }
});

app.put("/config", (req, res) => {
  try {
    const updated = JSON.stringify(req.body, null, 2) + "\n";
    writeFileSync(configPath, updated, "utf-8");
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: "Failed to write config" });
  }
});

// Production: Express liefert den gebauten React-Client als statische Dateien aus.
// Dadurch läuft alles auf einem Port (:3001) — wichtig für die I-Series,
// wo die App über ein einfaches Batch-Script gestartet wird.
const clientDist = resolve(__dirname, "../../client/dist");
if (existsSync(clientDist)) {
  app.use(express.static(clientDist));
  // SPA catch-all: serve index.html for non-API routes
  app.get("*", (_req, res) => {
    res.sendFile(resolve(clientDist, "index.html"));
  });
  console.log(`[server] Serving static client from ${clientDist}`);
}

const server = createServer(app);
createGazeBridge(server);

server.listen(PORT, () => {
  console.log(`[server] Listening on http://localhost:${PORT}`);
  console.log(`[server] WebSocket gaze bridge on ws://localhost:${PORT}/ws`);
});
