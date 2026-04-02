import { ImapFlow } from "imapflow";
import { simpleParser, ParsedMail } from "mailparser";

export interface MailFolder {
  name: string;
  path: string;
  messageCount: number;
}

export interface MailSummary {
  uid: number;
  subject: string;
  from: string;
  date: string;
  seen: boolean;
}

export interface MailDetail {
  uid: number;
  subject: string;
  from: string;
  to: string;
  date: string;
  textBody: string;
  htmlBody: string;
}

// Neue IMAP-Verbindung pro Request (kein Connection-Pooling).
// Einfach und robust — bei Verbindungsproblemen betrifft es nur den einen Request.
function createClient(): ImapFlow {
  return new ImapFlow({
    host: "imap.gmx.net",
    port: 993,
    secure: true,
    auth: {
      user: process.env.GMX_EMAIL!,
      pass: process.env.GMX_PASSWORD!,
    },
    logger: false,
  });
}

export async function getFolders(): Promise<MailFolder[]> {
  const client = createClient();
  try {
    await client.connect();
    const mailboxes = await client.list();
    const folders: MailFolder[] = [];
    for (const mb of mailboxes) {
      let messageCount = 0;
      try {
        const status = await client.status(mb.path, { messages: true });
        messageCount = status.messages ?? 0;
      } catch {
        // skip inaccessible mailboxes
      }
      folders.push({
        name: mb.name,
        path: mb.path,
        messageCount,
      });
    }
    return folders;
  } finally {
    await client.logout().catch(() => {});
  }
}

export async function getMessages(
  folder: string,
  page: number,
  limit: number
): Promise<{ messages: MailSummary[]; total: number }> {
  const client = createClient();
  try {
    await client.connect();
    const lock = await client.getMailboxLock(folder);
    try {
      const status = await client.status(folder, { messages: true });
      const total = status.messages ?? 0;

      if (total === 0) return { messages: [], total: 0 };

      // IMAP sequences are 1-based, newest last
      const end = Math.max(total - (page - 1) * limit, 0);
      const start = Math.max(end - limit + 1, 1);
      if (end < 1) return { messages: [], total };

      const range = `${start}:${end}`;
      const messages: MailSummary[] = [];

      for await (const msg of client.fetch(range, {
        envelope: true,
        flags: true,
      })) {
        const env = msg.envelope;
        if (!env) continue;
        const flags = msg.flags ?? new Set<string>();
        messages.push({
          uid: msg.uid,
          subject: env.subject ?? "(kein Betreff)",
          from: env.from?.[0]
            ? `${env.from[0].name || ""} <${env.from[0].address || ""}>`
            : "Unbekannt",
          date: env.date?.toISOString() ?? "",
          seen: flags.has("\\Seen"),
        });
      }

      // newest first
      messages.reverse();
      return { messages, total };
    } finally {
      lock.release();
    }
  } finally {
    await client.logout().catch(() => {});
  }
}

export async function getMessage(
  folder: string,
  uid: number
): Promise<MailDetail | null> {
  const client = createClient();
  try {
    await client.connect();
    const lock = await client.getMailboxLock(folder);
    try {
      const raw = await client.download(String(uid), undefined, { uid: true });
      if (!raw?.content) return null;

      const parsed: ParsedMail = await simpleParser(raw.content);
      return {
        uid,
        subject: parsed.subject ?? "(kein Betreff)",
        from: parsed.from?.text ?? "Unbekannt",
        to: parsed.to
          ? Array.isArray(parsed.to)
            ? parsed.to.map((a: { text: string }) => a.text).join(", ")
            : parsed.to.text
          : "",
        date: parsed.date?.toISOString() ?? "",
        textBody: parsed.text ?? "",
        htmlBody: parsed.html || "",
      };
    } finally {
      lock.release();
    }
  } finally {
    await client.logout().catch(() => {});
  }
}
