#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

echo "============================================================"
echo "  NASTOR AI STUDIO — Lukulu Heritage Record House"
echo "  Easy Local Computer Setup (macOS / Linux)"
echo "============================================================"

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js 20+ is required. Install it from https://nodejs.org or Homebrew (brew install node)."
  exit 1
fi

if [[ ! -f ".env" && -f ".env.example" ]]; then
  cp .env.example .env
  echo "[1/3] Created .env from .env.example."
fi

echo "[2/3] Installing dependencies and building production bundle..."
npm install
npm run build

echo "[3/3] Starting Nastor AI Studio on http://localhost:3000 ..."
(
  sleep 2
  if command -v open >/dev/null 2>&1; then
    open "http://localhost:3000"
  elif command -v xdg-open >/dev/null 2>&1; then
    xdg-open "http://localhost:3000" >/dev/null 2>&1 &
  fi
) &

NODE_ENV=production npx tsx server.ts
