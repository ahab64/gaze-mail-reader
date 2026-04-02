import { Router, Request, Response } from "express";
import { getFolders, getMessages, getMessage } from "./imap.js";

export const apiRouter = Router();

apiRouter.get("/folders", async (_req: Request, res: Response) => {
  try {
    const folders = await getFolders();
    res.json(folders);
  } catch (err) {
    console.error("Failed to fetch folders:", err);
    res.status(500).json({ error: "Failed to fetch folders" });
  }
});

apiRouter.get("/messages", async (req: Request, res: Response) => {
  const folder = (req.query.folder as string) || "INBOX";
  const page = Math.max(parseInt(req.query.page as string, 10) || 1, 1);
  const limit = Math.min(
    Math.max(parseInt(req.query.limit as string, 10) || 20, 1),
    50
  );

  try {
    const result = await getMessages(folder, page, limit);
    res.json(result);
  } catch (err) {
    console.error("Failed to fetch messages:", err);
    res.status(500).json({ error: "Failed to fetch messages" });
  }
});

apiRouter.get("/messages/:uid", async (req: Request, res: Response) => {
  const folder = (req.query.folder as string) || "INBOX";
  const rawUid = Array.isArray(req.params.uid) ? req.params.uid[0] : req.params.uid;
  const uid = parseInt(rawUid, 10);

  if (isNaN(uid) || uid < 1) {
    res.status(400).json({ error: "Invalid UID" });
    return;
  }

  try {
    const detail = await getMessage(folder, uid);
    if (!detail) {
      res.status(404).json({ error: "Message not found" });
      return;
    }
    res.json(detail);
  } catch (err) {
    console.error("Failed to fetch message:", err);
    res.status(500).json({ error: "Failed to fetch message" });
  }
});
