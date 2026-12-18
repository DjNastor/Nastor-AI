export class WorkspaceAuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.name = "WorkspaceAuthError";
    this.status = status;
  }
}

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  size?: string;
  webViewLink?: string;
}

export interface GmailMessageSummary {
  id: string;
  threadId: string;
  subject: string;
  from: string;
  date: string;
  snippet: string;
}

async function googleFetch(url: string, token: string, init: RequestInit = {}) {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init.headers ?? {}),
    },
  });
  if (res.status === 401 || res.status === 403) {
    throw new WorkspaceAuthError(
      res.status === 401
        ? "Google session expired. Please sign in again."
        : "Permission denied for this Google Workspace action.",
      res.status
    );
  }
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Google API error (${res.status}): ${errText.slice(0, 200)}`);
  }
  return res;
}

export async function listDriveFiles(
  token: string,
  searchQuery = "",
  pageSize = 25
): Promise<DriveFileItem[]> {
  const qParts = ["trashed = false"];
  if (searchQuery.trim()) {
    const escaped = searchQuery.trim().replace(/'/g, "\\'");
    qParts.push(`name contains '${escaped}'`);
  }
  const params = new URLSearchParams({
    pageSize: String(pageSize),
    fields: "files(id,name,mimeType,modifiedTime,size,webViewLink)",
    orderBy: "modifiedTime desc",
    q: qParts.join(" and "),
  });
  const res = await googleFetch(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    token
  );
  const data = (await res.json()) as { files?: DriveFileItem[] };
  return data.files ?? [];
}

export async function uploadBackupToDrive(
  token: string,
  filename: string,
  content: string | Blob,
  mimeType = "application/json"
): Promise<DriveFileItem> {
  const boundary = "nastor_studio_boundary_" + Date.now();
  const metadata = JSON.stringify({ name: filename, mimeType });

  let body: Blob;
  if (content instanceof Blob) {
    body = new Blob(
      [
        `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n`,
        `--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`,
        content,
        `\r\n--${boundary}--`,
      ],
      { type: `multipart/related; boundary=${boundary}` }
    );
  } else {
    body = new Blob(
      [
        `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n`,
        `--${boundary}\r\nContent-Type: ${mimeType}; charset=UTF-8\r\n\r\n${content}\r\n--${boundary}--`,
      ],
      { type: `multipart/related; boundary=${boundary}` }
    );
  }

  const res = await googleFetch(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,modifiedTime,size,webViewLink",
    token,
    {
      method: "POST",
      headers: {
        "Content-Type": `multipart/related; boundary=${boundary}`,
      },
      body,
    }
  );
  return (await res.json()) as DriveFileItem;
}

export async function deleteDriveFile(token: string, fileId: string): Promise<void> {
  await googleFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
    token,
    { method: "DELETE" }
  );
}

export async function listGmailMessages(
  token: string,
  query = "",
  maxResults = 15
): Promise<GmailMessageSummary[]> {
  const params = new URLSearchParams({ maxResults: String(maxResults) });
  if (query.trim()) params.set("q", query.trim());

  const listRes = await googleFetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?${params.toString()}`,
    token
  );
  const listData = (await listRes.json()) as {
    messages?: Array<{ id: string; threadId: string }>;
  };
  const refs = listData.messages ?? [];
  if (refs.length === 0) return [];

  const details = await Promise.all(
    refs.slice(0, 12).map(async (ref) => {
      try {
        const msgRes = await googleFetch(
          `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(ref.id)}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`,
          token
        );
        const msg = (await msgRes.json()) as {
          id: string;
          threadId: string;
          snippet?: string;
          payload?: { headers?: Array<{ name: string; value: string }> };
        };
        const headers = msg.payload?.headers ?? [];
        const getHeader = (name: string) =>
          headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value ?? "";
        return {
          id: msg.id,
          threadId: msg.threadId,
          subject: getHeader("Subject") || "(No subject)",
          from: getHeader("From") || "Unknown sender",
          date: getHeader("Date") || "",
          snippet: msg.snippet || "",
        };
      } catch {
        return null;
      }
    })
  );

  return details.filter((m): m is GmailMessageSummary => m !== null);
}

function toBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function sendGmailMessage(
  token: string,
  to: string,
  subject: string,
  body: string
): Promise<{ id: string }> {
  const rawEmail = [
    `To: ${to}`,
    `Subject: ${subject}`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=UTF-8",
    "",
    body,
  ].join("\r\n");

  const res = await googleFetch(
    "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
    token,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ raw: toBase64Url(rawEmail) }),
    }
  );
  return (await res.json()) as { id: string };
}
