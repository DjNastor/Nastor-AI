import { AlbumItem, CalendarEvent } from "../types/studio";

export const BRIDGE_PORT = 47200;
export const BRIDGE_BASE_URL = `http://127.0.0.1:${BRIDGE_PORT}`;

export interface BridgeHealthResponse {
  ok: boolean;
  app: string;
  version: string;
  flPath: string;
  flExe: string;
  flExeExists: boolean;
  samplePath: string;
  sampleExists: boolean;
  startedAt: string;
}

export async function pingLocalBridge(): Promise<BridgeHealthResponse | null> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 1600);
  try {
    const res = await fetch(`${BRIDGE_BASE_URL}/health`, {
      method: "GET",
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as BridgeHealthResponse;
    return data?.ok ? data : null;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timeout);
  }
}

export async function requestLaunchFlStudio(): Promise<{ ok: boolean; message: string }> {
  try {
    const res = await fetch(`${BRIDGE_BASE_URL}/launch-fl`, {
      method: "POST",
    });
    const data = (await res.json()) as { ok?: boolean; error?: string; message?: string };
    if (!res.ok || !data.ok) {
      return { ok: false, message: data.error || "Local bridge could not launch FL Studio." };
    }
    return { ok: true, message: data.message || "FL Studio launch requested." };
  } catch {
    return { ok: false, message: "Local bridge is not running on 127.0.0.1:47200." };
  }
}

export function triggerTextDownload(filename: string, content: string, mime = "text/plain;charset=utf-8") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function generateBridgeServerScript(flPath: string, flExe: string, samplePath: string): string {
  const safeFlPath = JSON.stringify(flPath);
  const safeFlExe = JSON.stringify(flExe);
  const safeSamplePath = JSON.stringify(samplePath);

  return `// Nastor AI Studio — Local Windows FL Studio Bridge (read-only + safe launch)
// Runs locally on http://127.0.0.1:${BRIDGE_PORT}
// Requires Node.js 18+ (https://nodejs.org) — zero external dependencies.

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";

const PORT = ${BRIDGE_PORT};
const FL_PATH = ${safeFlPath};
const FL_EXE = ${safeFlExe};
const SAMPLE_PATH = ${safeSamplePath};
const STARTED_AT = new Date().toISOString();

function setCors(req, res) {
  const origin = req.headers.origin || "";
  if (
    origin.startsWith("http://localhost") ||
    origin.startsWith("http://127.0.0.1") ||
    origin.includes("run.app") ||
    origin.includes("nastor-ai-studio.vercel.app")
  ) {
    res.setHeader("Access-Control-Allow-Origin", origin);
  }
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

function sendJson(res, status, payload) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(payload));
}

function countAudioAssets(dir, depth = 0, stats = { total: 0, flp: 0, wav: 0, mp3: 0, mid: 0, fst: 0, zip: 0 }) {
  if (depth > 4 || stats.total > 20000) return stats;
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return stats;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      countAudioAssets(full, depth + 1, stats);
    } else if (entry.isFile()) {
      stats.total++;
      const lower = entry.name.toLowerCase();
      if (lower.endsWith(".flp")) stats.flp++;
      else if (lower.endsWith(".wav") || lower.endsWith(".flac") || lower.endsWith(".aif") || lower.endsWith(".aiff")) stats.wav++;
      else if (lower.endsWith(".mp3") || lower.endsWith(".m4a") || lower.endsWith(".ogg")) stats.mp3++;
      else if (lower.endsWith(".mid") || lower.endsWith(".midi")) stats.mid++;
      else if (lower.endsWith(".fst")) stats.fst++;
      else if (lower.endsWith(".zip")) stats.zip++;
    }
  }
  return stats;
}

const server = http.createServer((req, res) => {
  setCors(req, res);
  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.url === "/health" && req.method === "GET") {
    sendJson(res, 200, {
      ok: true,
      app: "Nastor FL Bridge",
      version: "1.0.0",
      flPath: FL_PATH,
      flExe: FL_EXE,
      flExeExists: fs.existsSync(FL_EXE),
      samplePath: SAMPLE_PATH,
      sampleExists: fs.existsSync(SAMPLE_PATH),
      startedAt: STARTED_AT,
    });
    return;
  }

  if (req.url === "/scan" && req.method === "GET") {
    const flStats = fs.existsSync(FL_PATH) ? countAudioAssets(FL_PATH) : null;
    const sampleStats = fs.existsSync(SAMPLE_PATH) ? countAudioAssets(SAMPLE_PATH) : null;
    sendJson(res, 200, { ok: true, flStats, sampleStats });
    return;
  }

  if (req.url === "/launch-fl" && req.method === "POST") {
    if (!fs.existsSync(FL_EXE)) {
      sendJson(res, 404, { ok: false, error: "FL executable not found at " + FL_EXE });
      return;
    }
    execFile(FL_EXE, [], { detached: true, windowsHide: false }, (err) => {
      if (err) {
        sendJson(res, 500, { ok: false, error: err.message });
        return;
      }
      sendJson(res, 200, { ok: true, message: "FL Studio launched from " + FL_EXE });
    });
    return;
  }

  sendJson(res, 404, { ok: false, error: "Not found" });
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(\`Nastor FL Bridge listening on http://127.0.0.1:\${PORT}\`);
  console.log(\`FL Studio folder : \${FL_PATH}\`);
  console.log(\`FL Executable    : \${FL_EXE}\`);
  console.log(\`Sample pack      : \${SAMPLE_PATH}\`);
});
`;
}

export function generateStartBatchScript(): string {
  return `@echo off
title Nastor AI Studio - FL Bridge
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is required. Install Node.js LTS from https://nodejs.org
  pause
  exit /b 1
)
node nastor-bridge-server.mjs
pause
`;
}

export function generateStartupInstallerScript(): string {
  return `# Nastor AI Studio — Permanent Windows Startup Setup
# Place this file in the same folder as nastor-bridge-server.mjs and start-nastor-bridge.bat
# Right-click -> Run with PowerShell

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$TargetBat = Join-Path $ScriptDir "start-nastor-bridge.bat"

if (-not (Test-Path $TargetBat)) {
  Write-Host "Could not find start-nastor-bridge.bat in $ScriptDir" -ForegroundColor Red
  exit 1
}

$StartupDir = [Environment]::GetFolderPath("Startup")
$ShortcutPath = Join-Path $StartupDir "NastorFLBridge.lnk"

$WshShell = New-Object -ComObject WScript.Shell
$Shortcut = $WshShell.CreateShortcut($ShortcutPath)
$Shortcut.TargetPath = $TargetBat
$Shortcut.WorkingDirectory = $ScriptDir
$Shortcut.WindowStyle = 7  # Start minimized
$Shortcut.Description = "Nastor AI Studio Local FL Studio Bridge"
$Shortcut.Save()

Write-Host "Installed startup shortcut at: $ShortcutPath" -ForegroundColor Green
Write-Host "Nastor FL Bridge will now start automatically whenever you sign in to Windows." -ForegroundColor Cyan
`;
}

function escapeIcs(val: string): string {
  return val.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
}

function toIcsDate(dateStr: string): string {
  const clean = (dateStr || new Date().toISOString().slice(0, 10)).replace(/-/g, "");
  return clean.slice(0, 8);
}

export function buildCalendarIcs(events: CalendarEvent[], albums: AlbumItem[]): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Nastor AI Studio//Lukulu Recordings//EN",
    "CALSCALE:GREGORIAN",
    "X-WR-CALNAME:Nastor AI Studio — Work & Album Calendar",
  ];

  const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";

  for (const ev of events) {
    const dt = toIcsDate(ev.date);
    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${ev.id}@nastor-ai-studio`);
    lines.push(`DTSTAMP:${stamp}`);
    lines.push(`DTSTART;VALUE=DATE:${dt}`);
    lines.push(`SUMMARY:${escapeIcs(`[${ev.eventType}] ${ev.title}`)}`);
    const desc = [
      ev.projectTitle ? `Project: ${ev.projectTitle}` : "",
      `Status: ${ev.status}`,
      ev.notes || "",
    ]
      .filter(Boolean)
      .join(" | ");
    if (desc) lines.push(`DESCRIPTION:${escapeIcs(desc)}`);
    lines.push("END:VEVENT");
  }

  for (const album of albums) {
    const dt = toIcsDate(album.releaseDate);
    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${album.id}@nastor-ai-studio`);
    lines.push(`DTSTAMP:${stamp}`);
    lines.push(`DTSTART;VALUE=DATE:${dt}`);
    lines.push(`SUMMARY:${escapeIcs(`[${album.format} Release] ${album.title} (${album.catalog})`)}`);
    lines.push(
      `DESCRIPTION:${escapeIcs(
        `Status: ${album.status} | Tracks: ${album.trackIds.length} | ${album.notes || "Lukulu Recordings"}`
      )}`
    );
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}
