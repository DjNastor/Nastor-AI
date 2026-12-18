export interface LinkedDriveFolder {
  id: string;
  label: string;
  url: string;
}

export const STUDIO_DRIVE_FOLDER_ID = "131u8uwHA0nkvuMWhtDwanqR-GjOHbFKv";
export const STUDIO_DRIVE_FOLDER_URL =
  "https://drive.google.com/drive/folders/131u8uwHA0nkvuMWhtDwanqR-GjOHbFKv?usp=sharing";

export const STUDIO_DRIVE_FOLDERS: LinkedDriveFolder[] = [
  {
    id: "131u8uwHA0nkvuMWhtDwanqR-GjOHbFKv",
    label: "Studio Folder 1",
    url: "https://drive.google.com/drive/folders/131u8uwHA0nkvuMWhtDwanqR-GjOHbFKv?usp=sharing",
  },
  {
    id: "1imJDau0DBiLp4vgdkwJfoM3pXJy5-GpM",
    label: "Studio Folder 2",
    url: "https://drive.google.com/drive/folders/1imJDau0DBiLp4vgdkwJfoM3pXJy5-GpM?usp=drive_link",
  },
];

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

export interface GoogleCalendarEvent {
  id: string;
  summary: string;
  description?: string;
  htmlLink?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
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
        : "Permission denied for this Google Workspace action. Please sign in again to refresh permissions.",
      res.status
    );
  }
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Google API error (${res.status}): ${errText.slice(0, 200)}`);
  }
  return res;
}

export async function getDriveFolderMeta(
  token: string,
  folderId: string
): Promise<{ id: string; name: string; webViewLink?: string } | null> {
  try {
    const params = new URLSearchParams({
      fields: "id,name,webViewLink",
      supportsAllDrives: "true",
    });
    const res = await googleFetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(folderId)}?${params.toString()}`,
      token
    );
    return (await res.json()) as { id: string; name: string; webViewLink?: string };
  } catch {
    return null;
  }
}

export async function listDriveFiles(
  token: string,
  searchQuery = "",
  pageSize = 25,
  folderId?: string
): Promise<DriveFileItem[]> {
  const qParts = ["trashed = false"];
  if (folderId?.trim()) {
    const escapedFolder = folderId.trim().replace(/'/g, "\\'");
    qParts.push(`'${escapedFolder}' in parents`);
  }
  if (searchQuery.trim()) {
    const escaped = searchQuery.trim().replace(/'/g, "\\'");
    qParts.push(`name contains '${escaped}'`);
  }
  const params = new URLSearchParams({
    pageSize: String(pageSize),
    fields: "files(id,name,mimeType,modifiedTime,size,webViewLink)",
    orderBy: "modifiedTime desc",
    supportsAllDrives: "true",
    includeItemsFromAllDrives: "true",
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
  mimeType = "application/json",
  folderId?: string
): Promise<DriveFileItem> {
  const boundary = "nastor_studio_boundary_" + Date.now();
  const metadataObj: { name: string; mimeType: string; parents?: string[] } = {
    name: filename,
    mimeType,
  };
  if (folderId?.trim()) {
    metadataObj.parents = [folderId.trim()];
  }
  const metadata = JSON.stringify(metadataObj);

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
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id,name,mimeType,modifiedTime,size,webViewLink",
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
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?supportsAllDrives=true`,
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

export async function listGoogleCalendarEvents(
  token: string,
  maxResults = 25
): Promise<GoogleCalendarEvent[]> {
  const params = new URLSearchParams({
    singleEvents: "true",
    orderBy: "startTime",
    maxResults: String(maxResults),
    timeMin: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
  });
  const res = await googleFetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events?${params.toString()}`,
    token
  );
  const data = (await res.json()) as { items?: GoogleCalendarEvent[] };
  return data.items ?? [];
}

export async function createGoogleCalendarEvent(
  token: string,
  payload: {
    summary: string;
    description?: string;
    date: string; // YYYY-MM-DD
    time?: string; // HH:MM
  }
): Promise<GoogleCalendarEvent> {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "Africa/Johannesburg";
  let body: Record<string, unknown>;
  if (payload.time && /^\d{2}:\d{2}$/.test(payload.time)) {
    const start = new Date(`${payload.date}T${payload.time}:00`);
    const end = new Date(start.getTime() + 60 * 60 * 1000);
    body = {
      summary: payload.summary,
      description: payload.description || "Created from Nastor AI Studio",
      start: { dateTime: start.toISOString(), timeZone },
      end: { dateTime: end.toISOString(), timeZone },
    };
  } else {
    body = {
      summary: payload.summary,
      description: payload.description || "Created from Nastor AI Studio",
      start: { date: payload.date },
      end: { date: payload.date },
    };
  }

  const res = await googleFetch(
    "https://www.googleapis.com/calendar/v3/calendars/primary/events",
    token,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }
  );
  return (await res.json()) as GoogleCalendarEvent;
}

export async function deleteGoogleCalendarEvent(
  token: string,
  eventId: string
): Promise<void> {
  await googleFetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}`,
    token,
    { method: "DELETE" }
  );
}
