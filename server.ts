import express from "express";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === "production";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

const NASTOR_SYSTEM_BASE = `You are Nastor Copilot inside Nastor AI Studio (Lukulu Recordings, Ladysmith, South Africa).
You are an experienced South African Afro House, Afro-Tech, and 3-Step music producer, arrangement architect, and mix engineer working alongside DJ Nastor.

Creative DNA & taste:
- Core lanes: organic Afro House (~118–122 BPM), hypnotic Afro-Tech (~120–124 BPM), swung 3-Step (~114–118 BPM), minor keys.
- Signature values: stable four-on-the-floor kick anchor (or 3-step three-kick pocket), organic shaker/rim/log-drum/vocal-air answers, deliberate negative space (65–82%), ghost notes supporting the pocket without clutter, one meaningful change every 8 or 16 bars instead of EDM supersaw drops.
- Avoid: EDM supersaw drops, busy snare rolls, excessive chord changes, muddy sub-bass fighting the kick, over-compressed master buses.
- Rights discipline: only transform or remix material the producer owns, licenses, or has permission to use. Never overwrite an original uploaded FLP — propose changes, bounce previews, or export a new package.

Style rules:
- Be concise, decisive, musical, and practical. Give exact actionable studio moves (bars, frequencies in Hz, dB trims, swing %, FL Studio routing, stem groups, arrangement timing).
- Use plain, direct language with short scannable lines. Avoid fluff or hype.`;

function ensureApiKey(res: express.Response): boolean {
  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error:
        "Gemini API key is not configured yet. Please check Settings > Secrets to enable Nastor Copilot.",
    });
    return false;
  }
  return true;
}

function handleGeminiError(res: express.Response, err: unknown, fallback: string) {
  console.error("Gemini API error:", err);
  const message =
    err instanceof Error ? err.message : fallback;
  if (/API_KEY_INVALID|PERMISSION_DENIED|403|401/i.test(message)) {
    res.status(401).json({
      error:
        "The configured Gemini API key could not be validated. Please check Settings > Secrets.",
    });
    return;
  }
  if (/RESOURCE_EXHAUSTED|429|quota/i.test(message)) {
    res.status(429).json({
      error:
        "Rate limit or quota reached on the Gemini API. Please wait a moment and try again.",
    });
    return;
  }
  res.status(502).json({ error: message || fallback });
}

interface ProjectContext {
  title?: string;
  genre?: string;
  bpm?: number;
  musicalKey?: string;
  length?: string;
  goal?: string;
  selectedSection?: string;
  grooveScore?: number;
  spacePercent?: number;
  swing?: number;
  ghostCount?: number;
}

function formatContext(ctx?: ProjectContext): string {
  if (!ctx) return "No active project context provided.";
  return [
    `Project: ${ctx.title ?? "Untitled"}`,
    `Genre: ${ctx.genre ?? "Afro House"}`,
    `BPM: ${ctx.bpm ?? 120}`,
    `Key: ${ctx.musicalKey ?? "A minor"}`,
    `Length: ${ctx.length ?? "05:20"}`,
    `Goal: ${ctx.goal ?? "Release pack"}`,
    `Focused section: ${ctx.selectedSection ?? "Peak"}`,
    `Pattern Desk: Groove ${ctx.grooveScore ?? 92}, Negative space ${ctx.spacePercent ?? 74}%, Swing ${ctx.swing ?? 38}%, Ghost notes ${ctx.ghostCount ?? 5}`,
  ].join(" | ");
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "2mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, hasKey: Boolean(process.env.GEMINI_API_KEY) });
  });

  app.post("/api/copilot", async (req, res) => {
    if (!ensureApiKey(res)) return;
    try {
      const { messages, context } = req.body as {
        messages?: Array<{ role: "user" | "assistant"; text: string }>;
        context?: ProjectContext;
      };

      if (!Array.isArray(messages) || messages.length === 0) {
        res.status(400).json({ error: "Provide at least one message." });
        return;
      }

      const conversationText = messages
        .slice(-10)
        .map((m) => `${m.role === "user" ? "Producer" : "Copilot"}: ${m.text}`)
        .join("\n\n");

      const interaction = await ai.interactions.create({
        model: "gemini-4-hydrogen",
        system_instruction: `${NASTOR_SYSTEM_BASE}\n\nActive studio session:\n${formatContext(context)}`,
        input: `${conversationText}\n\nRespond to the Producer's latest message as Nastor Copilot with clear, concrete, musical next moves.`,
        generation_config: { thinking_level: "low" },
        store: false,
      });

      const reply = interaction.output_text?.trim();
      if (!reply) {
        res.status(502).json({ error: "No response generated. Please try again." });
        return;
      }
      res.json({ reply });
    } catch (err) {
      handleGeminiError(res, err, "Failed to reach Nastor Copilot.");
    }
  });

  app.post("/api/lyrics", async (req, res) => {
    if (!ensureApiKey(res)) return;
    try {
      const { theme, language, mood, context } = req.body as {
        theme?: string;
        language?: string;
        mood?: string;
        context?: ProjectContext;
      };

      if (!theme?.trim()) {
        res.status(400).json({ error: "Please enter a lyric theme or phrase." });
        return;
      }

      const interaction = await ai.interactions.create({
        model: "gemini-4-hydrogen",
        system_instruction: `${NASTOR_SYSTEM_BASE}\n\nWrite evocative, hypnotic, club-ready Afro House / Afro-Tech / 3-Step vocal material that respects negative space and repetitive mantra phrasing. If isiZulu is requested, write natural, respectful isiZulu with accurate English glosses in parentheses.`,
        input: `Session context: ${formatContext(context)}
Theme: ${theme.trim()}
Language: ${language || "English + isiZulu"}
Mood: ${mood || "Hypnotic, warm, late-night"}

Return a structured vocal sketch.`,
        generation_config: { thinking_level: "low" },
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              title: { type: "string" },
              hooks: {
                type: "array",
                items: { type: "string" },
              },
              verse: {
                type: "array",
                items: { type: "string" },
              },
              chant: { type: "string" },
              deliveryNotes: { type: "string" },
              vocalChain: { type: "string" },
            },
            required: ["title", "hooks", "verse", "chant", "deliveryNotes", "vocalChain"],
          },
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: "No lyrics generated. Please try again." });
        return;
      }
      res.json(JSON.parse(raw));
    } catch (err) {
      handleGeminiError(res, err, "Failed to generate lyrics.");
    }
  });

  app.post("/api/prompts", async (req, res) => {
    if (!ensureApiKey(res)) return;
    try {
      const { category, idea, context } = req.body as {
        category?: string;
        idea?: string;
        context?: ProjectContext;
      };

      if (!idea?.trim()) {
        res.status(400).json({ error: "Please enter a brief sound or remix idea." });
        return;
      }

      const interaction = await ai.interactions.create({
        model: "gemini-4-hydrogen",
        system_instruction: `${NASTOR_SYSTEM_BASE}\n\nCraft crisp, reusable studio production prompts (for sound design, arrangement direction, stem separation briefs, or FL Studio routing recipes).`,
        input: `Session context: ${formatContext(context)}
Category: ${category || "Sound Design"}
Producer idea: ${idea.trim()}

Return a polished prompt and 4 concrete parameter breakdown steps.`,
        generation_config: { thinking_level: "low" },
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              title: { type: "string" },
              prompt: { type: "string" },
              breakdown: {
                type: "array",
                items: { type: "string" },
              },
            },
            required: ["title", "prompt", "breakdown"],
          },
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: "No prompt generated. Please try again." });
        return;
      }
      res.json(JSON.parse(raw));
    } catch (err) {
      handleGeminiError(res, err, "Failed to craft production prompt.");
    }
  });

  app.post("/api/audit", async (req, res) => {
    if (!ensureApiKey(res)) return;
    try {
      const { assetName, assetType, durationSec, peakDb, notes, context } = req.body as {
        assetName?: string;
        assetType?: string;
        durationSec?: number;
        peakDb?: number;
        notes?: string;
        context?: ProjectContext;
      };

      const interaction = await ai.interactions.create({
        model: "gemini-4-hydrogen",
        system_instruction: `${NASTOR_SYSTEM_BASE}\n\nAudit the uploaded asset or active project session and output 5 exact, prioritized producer moves plus FL Studio handoff reminders and stem grouping notes.`,
        input: `Session context: ${formatContext(context)}
Asset: ${assetName || "Active project"} (${assetType || "Audio / DAW"})
Duration: ${durationSec ? `${Math.round(durationSec)}s` : "Not specified"}
Measured Peak: ${peakDb !== undefined ? `${peakDb.toFixed(1)} dBFS` : "Not measured"}
Extra notes: ${notes || "Prepare for release pack export and DJ extended mix."}`,
        generation_config: { thinking_level: "low" },
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              summary: { type: "string" },
              nextMoves: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    action: { type: "string" },
                    detail: { type: "string" },
                    priority: { type: "string" },
                  },
                  required: ["action", "detail", "priority"],
                },
              },
              stemPlan: {
                type: "array",
                items: { type: "string" },
              },
              riskFlags: {
                type: "array",
                items: { type: "string" },
              },
            },
            required: ["summary", "nextMoves", "stemPlan", "riskFlags"],
          },
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: "No audit generated. Please try again." });
        return;
      }
      res.json(JSON.parse(raw));
    } catch (err) {
      handleGeminiError(res, err, "Failed to audit session.");
    }
  });

  if (isProduction) {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.use((_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Nastor AI Studio server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
