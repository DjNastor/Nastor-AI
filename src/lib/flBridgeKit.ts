import { AlbumItem, CalendarEvent } from "../types/studio";

export const BRIDGE_PORT = 47200;
export const BRIDGE_BASE_URL = `http://127.0.0.1:${BRIDGE_PORT}`;
export const DEFAULT_WINDOWS_FL_PATH = "C:\\Program Files\\Image-Line\\FL Studio 2026";
export const DEFAULT_WINDOWS_FL_EXE = "C:\\Program Files\\Image-Line\\FL Studio 2026\\FL64.exe";
export const DEFAULT_SAMPLE_PATH = "G:\\AFRO HOUSE SAMPLE PACK";

export function normalizeWindowsPathInput(value: string): string {
  return value.trim().replace(/^"+|"+$/g, "");
}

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

export async function requestLaunchFlStudio(
  preferredFlExe?: string
): Promise<{ ok: boolean; message: string }> {
  try {
    const cleanExe = preferredFlExe ? normalizeWindowsPathInput(preferredFlExe) : "";
    const res = await fetch(`${BRIDGE_BASE_URL}/launch-fl`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cleanExe ? { flExe: cleanExe } : {}),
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

export async function syncBridgeConfig(paths: {
  flPath?: string;
  flExe?: string;
  samplePath?: string;
}): Promise<BridgeHealthResponse | null> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 1600);
  try {
    const res = await fetch(`${BRIDGE_BASE_URL}/config`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        flPath: paths.flPath ? normalizeWindowsPathInput(paths.flPath) : undefined,
        flExe: paths.flExe ? normalizeWindowsPathInput(paths.flExe) : undefined,
        samplePath: paths.samplePath ? normalizeWindowsPathInput(paths.samplePath) : undefined,
      }),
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

export function triggerTextDownload(filename: string, content: string, mime = "text/plain;charset=utf-8") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function generateBridgeServerScript(
  flPath: string,
  flExe: string,
  samplePath: string,
  appOrigin?: string
): string {
  const safeFlPath = JSON.stringify(normalizeWindowsPathInput(flPath));
  const safeFlExe = JSON.stringify(normalizeWindowsPathInput(flExe));
  const safeSamplePath = JSON.stringify(normalizeWindowsPathInput(samplePath));
  const safeAppOrigin = JSON.stringify(appOrigin || "https://nastor-ai-studio.vercel.app");

  return `// Nastor AI Studio — Local Windows FL Studio Bridge (read-only + safe launch)
// Runs locally on http://127.0.0.1:${BRIDGE_PORT}
// Requires Node.js 18+ (https://nodejs.org) — zero external dependencies.

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";

const PORT = ${BRIDGE_PORT};
const CONFIG_FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), "nastor-bridge-config.json");
const APP_ORIGIN = ${safeAppOrigin};
const STARTED_AT = new Date().toISOString();

let FL_PATH = ${safeFlPath};
let FL_EXE = ${safeFlExe};
let SAMPLE_PATH = ${safeSamplePath};

function stripQuotes(v) {
  return typeof v === "string" ? v.trim().replace(/^"+|"+$/g, "") : "";
}

function isAllowedFlBinary(p) {
  const base = path.basename(stripQuotes(p)).toLowerCase();
  return base === "fl64.exe" || base === "fl.exe" || base === "osxfl";
}

try {
  if (fs.existsSync(CONFIG_FILE)) {
    const saved = JSON.parse(fs.readFileSync(CONFIG_FILE, "utf8"));
    if (saved.flPath) FL_PATH = stripQuotes(saved.flPath);
    if (saved.flExe && isAllowedFlBinary(saved.flExe)) FL_EXE = stripQuotes(saved.flExe);
    if (saved.samplePath) SAMPLE_PATH = stripQuotes(saved.samplePath);
  }
} catch {}

function resolveFlExecutable(preferred) {
  const candidates = [
    stripQuotes(preferred),
    FL_EXE,
    "C:\\\\Program Files\\\\Image-Line\\\\FL Studio 2026\\\\FL64.exe",
    "C:\\\\Program Files\\\\Image-Line\\\\FL Studio 2025\\\\FL64.exe",
    "C:\\\\Program Files\\\\Image-Line\\\\FL Studio 2024\\\\FL64.exe",
    "D:\\\\Image-Line\\\\FL Studio\\\\FL64.exe",
  ].filter((c) => c && isAllowedFlBinary(c));

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return stripQuotes(preferred) || FL_EXE;
}

function readJsonBody(req) {
  return new Promise((resolve) => {
    let raw = "";
    req.on("data", (chunk) => {
      if (raw.length < 16384) raw += chunk;
    });
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        resolve({});
      }
    });
  });
}

function setCors(req, res) {
  const origin = req.headers.origin || "";
  if (
    origin === APP_ORIGIN ||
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

const server = http.createServer(async (req, res) => {
  setCors(req, res);
  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.url === "/health" && req.method === "GET") {
    const resolvedExe = resolveFlExecutable(FL_EXE);
    sendJson(res, 200, {
      ok: true,
      app: "Nastor FL Bridge",
      version: "1.2.0",
      flPath: FL_PATH,
      flExe: resolvedExe,
      flExeExists: fs.existsSync(resolvedExe),
      samplePath: SAMPLE_PATH,
      sampleExists: fs.existsSync(SAMPLE_PATH),
      startedAt: STARTED_AT,
    });
    return;
  }

  if (req.url === "/config" && req.method === "POST") {
    const body = await readJsonBody(req);
    if (typeof body.flPath === "string" && body.flPath.trim()) {
      FL_PATH = stripQuotes(body.flPath);
    }
    if (typeof body.flExe === "string" && isAllowedFlBinary(body.flExe)) {
      FL_EXE = stripQuotes(body.flExe);
    }
    if (typeof body.samplePath === "string" && body.samplePath.trim()) {
      SAMPLE_PATH = stripQuotes(body.samplePath);
    }
    try {
      fs.writeFileSync(CONFIG_FILE, JSON.stringify({ flPath: FL_PATH, flExe: FL_EXE, samplePath: SAMPLE_PATH }, null, 2));
    } catch {}
    const resolvedExe = resolveFlExecutable(FL_EXE);
    sendJson(res, 200, {
      ok: true,
      app: "Nastor FL Bridge",
      version: "1.2.0",
      flPath: FL_PATH,
      flExe: resolvedExe,
      flExeExists: fs.existsSync(resolvedExe),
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
    const body = await readJsonBody(req);
    const requestedExe = typeof body.flExe === "string" && isAllowedFlBinary(body.flExe) ? stripQuotes(body.flExe) : "";
    const targetExe = resolveFlExecutable(requestedExe || FL_EXE);
    if (!fs.existsSync(targetExe)) {
      sendJson(res, 404, { ok: false, error: "FL executable not found at " + targetExe });
      return;
    }
    try {
      let responded = false;
      const child = spawn(targetExe, [], {
        cwd: path.dirname(targetExe),
        detached: true,
        stdio: "ignore",
        windowsHide: false,
      });
      child.once("error", (err) => {
        if (responded) return;
        responded = true;
        sendJson(res, 500, { ok: false, error: err.message });
      });
      child.once("spawn", () => {
        child.unref();
        if (responded) return;
        responded = true;
        sendJson(res, 200, { ok: true, message: "FL Studio launched from " + targetExe });
      });
    } catch (err) {
      sendJson(res, 500, { ok: false, error: err instanceof Error ? err.message : String(err) });
    }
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

export function generateWindowsEasyInstallerBat(options: {
  appUrl: string;
  flPath?: string;
  flExe?: string;
  samplePath?: string;
}): string {
  const flPath = normalizeWindowsPathInput(options.flPath || DEFAULT_WINDOWS_FL_PATH);
  const flExe = normalizeWindowsPathInput(options.flExe || DEFAULT_WINDOWS_FL_EXE);
  const samplePath = normalizeWindowsPathInput(options.samplePath || DEFAULT_SAMPLE_PATH);
  const appUrl = options.appUrl || "http://localhost:3000";

  const encodeB64 = (text: string): string => {
    if (typeof window !== "undefined" && typeof window.btoa === "function") {
      return window.btoa(unescape(encodeURIComponent(text)));
    }
    return Buffer.from(text, "utf8").toString("base64");
  };

  const bridgeSource = generateBridgeServerScript(flPath, flExe, samplePath, appUrl);
  const startBridgeBat = [
    "@echo off",
    "title Nastor AI Studio - FL Bridge",
    'cd /d "%~dp0"',
    "node nastor-bridge-server.mjs",
    "",
  ].join("\r\n");

  const launchStudioBat = [
    "@echo off",
    "setlocal",
    `set "APP_URL=${appUrl}"`,
    "powershell -NoProfile -Command \"try { Invoke-WebRequest -Uri 'http://127.0.0.1:47200/health' -TimeoutSec 1 -UseBasicParsing | Out-Null } catch { Start-Process -FilePath 'node' -ArgumentList 'nastor-bridge-server.mjs' -WorkingDirectory '%LOCALAPPDATA%\\NastorAIStudio' -WindowStyle Hidden }\"",
    'if exist "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" (',
    '  start "" "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" --app="%APP_URL%"',
    "  exit /b 0",
    ")",
    'if exist "%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe" (',
    '  start "" "%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe" --app="%APP_URL%"',
    "  exit /b 0",
    ")",
    'if exist "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" (',
    '  start "" "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" --app="%APP_URL%"',
    "  exit /b 0",
    ")",
    'if exist "%LOCALAPPDATA%\\Google\\Chrome\\Application\\chrome.exe" (',
    '  start "" "%LOCALAPPDATA%\\Google\\Chrome\\Application\\chrome.exe" --app="%APP_URL%"',
    "  exit /b 0",
    ")",
    'start "" "%APP_URL%"',
    "",
  ].join("\r\n");

  const bridgeB64 = encodeB64(bridgeSource);
  const startB64 = encodeB64(startBridgeBat);
  const launchB64 = encodeB64(launchStudioBat);

  return [
    "@echo off",
    "setlocal EnableExtensions",
    "title Nastor AI Studio - Easy Windows Installer",
    "",
    "echo ============================================================",
    "echo   NASTOR AI STUDIO - LUKULU HERITAGE RECORD HOUSE",
    "echo   Easy Windows Desktop ^& FL Bridge Installer",
    "echo ============================================================",
    "echo.",
    "",
    "where node >nul 2>nul",
    "if errorlevel 1 (",
    "  echo [1/4] Node.js was not found. Attempting automatic install via winget...",
    "  where winget >nul 2>nul",
    "  if errorlevel 1 (",
    "    echo winget not available. Opening https://nodejs.org so you can install Node.js LTS.",
    '    start "" "https://nodejs.org/en/download"',
    "    pause",
    "    exit /b 1",
    "  )",
    "  winget install OpenJS.NodeJS.LTS -e --accept-package-agreements --accept-source-agreements",
    '  set "PATH=%ProgramFiles%\\nodejs;%PATH%"',
    "  where node >nul 2>nul",
    "  if errorlevel 1 (",
    "    echo Node.js installed. Please close and double-click this installer once more to finish setup.",
    "    pause",
    "    exit /b 0",
    "  )",
    ") else (",
    "  echo [1/4] Node.js detected.",
    ")",
    "",
    'set "INSTALL_DIR=%LOCALAPPDATA%\\NastorAIStudio"',
    'if not exist "%INSTALL_DIR%" mkdir "%INSTALL_DIR%"',
    'echo [2/4] Updating bridge & installing files into "%INSTALL_DIR%"...',
    "powershell -NoProfile -ExecutionPolicy Bypass -Command \"Get-CimInstance Win32_Process -Filter \\\"Name = 'node.exe'\\\" -ErrorAction SilentlyContinue | Where-Object { $_.CommandLine -like '*nastor-bridge-server.mjs*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }\"",
    "",
    `powershell -NoProfile -ExecutionPolicy Bypass -Command "[IO.File]::WriteAllBytes('%INSTALL_DIR%\\nastor-bridge-server.mjs', [Convert]::FromBase64String('${bridgeB64}')); [IO.File]::WriteAllBytes('%INSTALL_DIR%\\start-nastor-bridge.bat', [Convert]::FromBase64String('${startB64}')); [IO.File]::WriteAllBytes('%INSTALL_DIR%\\launch-nastor-studio.bat', [Convert]::FromBase64String('${launchB64}')); [IO.File]::WriteAllText('%INSTALL_DIR%\\nastor-bridge-config.json', (ConvertTo-Json @{ flPath = '${flPath.replace(/'/g, "''")}'; flExe = '${flExe.replace(/'/g, "''")}'; samplePath = '${samplePath.replace(/'/g, "''")}' }))"`,
    "",
    "echo [3/4] Creating Desktop, Start Menu, and Windows Startup shortcuts...",
    `powershell -NoProfile -ExecutionPolicy Bypass -Command "$Wsh = New-Object -ComObject WScript.Shell; $Desktop = [Environment]::GetFolderPath('Desktop'); $StartMenu = [Environment]::GetFolderPath('Programs'); $Startup = [Environment]::GetFolderPath('Startup'); foreach ($dest in @((Join-Path $Desktop 'Nastor AI Studio.lnk'), (Join-Path $StartMenu 'Nastor AI Studio.lnk'))) { $s = $Wsh.CreateShortcut($dest); $s.TargetPath = '%INSTALL_DIR%\\launch-nastor-studio.bat'; $s.WorkingDirectory = '%INSTALL_DIR%'; $s.WindowStyle = 7; $s.Description = 'Nastor AI Studio - Lukulu Heritage Record House'; $s.Save(); } $b = $Wsh.CreateShortcut((Join-Path $Startup 'NastorFLBridge.lnk')); $b.TargetPath = '%INSTALL_DIR%\\start-nastor-bridge.bat'; $b.WorkingDirectory = '%INSTALL_DIR%'; $b.WindowStyle = 7; $b.Description = 'Nastor AI Studio Local FL Bridge'; $b.Save()"`,
    "",
    "echo [4/4] Starting Nastor AI Studio and FL Bridge...",
    'call "%INSTALL_DIR%\\launch-nastor-studio.bat"',
    "",
    "echo.",
    'echo Done! "Nastor AI Studio" is now on your Desktop and Start Menu.',
    "timeout /t 4 >nul",
    "exit /b 0",
    "",
  ].join("\r\n");
}

export function generateUnixEasyInstallerSh(options: {
  appUrl: string;
  flPath?: string;
  flExe?: string;
  samplePath?: string;
}): string {
  const flPath = options.flPath || "$HOME/Documents/Image-Line/FL Studio";
  const flExe = options.flExe || "/Applications/FL Studio 2024.app/Contents/MacOS/OsxFL";
  const samplePath = options.samplePath || "$HOME/Music/AFRO HOUSE SAMPLE PACK";
  const appUrl = options.appUrl || "http://localhost:3000";
  const bridgeSource = generateBridgeServerScript(flPath, flExe, samplePath, appUrl);

  return `#!/usr/bin/env bash
set -euo pipefail

echo "============================================================"
echo "  NASTOR AI STUDIO — Easy Desktop & Companion Installer"
echo "============================================================"

INSTALL_DIR="$HOME/.nastor-ai-studio"
mkdir -p "$INSTALL_DIR"

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js 18+ is required for the local companion bridge."
  echo "Install from https://nodejs.org or via Homebrew (brew install node)."
  exit 1
fi

cat <<'EOF_BRIDGE' > "$INSTALL_DIR/nastor-bridge-server.mjs"
${bridgeSource}
EOF_BRIDGE

cat <<EOF_LAUNCH > "$INSTALL_DIR/launch-nastor-studio.sh"
#!/usr/bin/env bash
if ! curl -fsS http://127.0.0.1:${BRIDGE_PORT}/health >/dev/null 2>&1; then
  nohup node "$INSTALL_DIR/nastor-bridge-server.mjs" >"$INSTALL_DIR/bridge.log" 2>&1 &
fi
APP_URL="${appUrl}"
if [[ "\$(uname -s)" == "Darwin" ]]; then
  if [ -d "/Applications/Google Chrome.app" ]; then
    open -na "Google Chrome" --args --app="\$APP_URL"
  elif [ -d "/Applications/Microsoft Edge.app" ]; then
    open -na "Microsoft Edge" --args --app="\$APP_URL"
  else
    open "\$APP_URL"
  fi
else
  if command -v google-chrome >/dev/null 2>&1; then
    nohup google-chrome --app="\$APP_URL" >/dev/null 2>&1 &
  elif command -v chromium >/dev/null 2>&1; then
    nohup chromium --app="\$APP_URL" >/dev/null 2>&1 &
  else
    xdg-open "\$APP_URL" >/dev/null 2>&1 &
  fi
fi
EOF_LAUNCH
chmod +x "$INSTALL_DIR/launch-nastor-studio.sh"

# Desktop shortcut on Linux
if [[ -d "$HOME/Desktop" && "\$(uname -s)" == "Linux" ]]; then
  cat <<EOF_DESKTOP > "$HOME/Desktop/NastorAIStudio.desktop"
[Desktop Entry]
Type=Application
Name=Nastor AI Studio
Comment=Lukulu Heritage Record House
Exec=$INSTALL_DIR/launch-nastor-studio.sh
Terminal=false
Categories=AudioVideo;Audio;Music;
EOF_DESKTOP
  chmod +x "$HOME/Desktop/NastorAIStudio.desktop"
fi

# Double-clickable .command launcher on macOS Desktop
if [[ -d "$HOME/Desktop" && "\$(uname -s)" == "Darwin" ]]; then
  cp "$INSTALL_DIR/launch-nastor-studio.sh" "$HOME/Desktop/Nastor AI Studio.command"
  chmod +x "$HOME/Desktop/Nastor AI Studio.command"
fi

echo "Installed to $INSTALL_DIR!"
echo "Starting Nastor AI Studio now..."
"$INSTALL_DIR/launch-nastor-studio.sh"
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
