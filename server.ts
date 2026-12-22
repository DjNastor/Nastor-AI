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

// Default v1 client for standard Interactions & Embeddings
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

// Dedicated v1beta clients for Decisions API and Audio Transcription
const decisionsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

const NASTOR_SYSTEM_BASE = `You are Nastor Copilot inside Nastor AI Studio (Lukulu Recordings, Ladysmith, South Africa).
You are an experienced South African Afro House, Afro-Tech, and 3-Step music producer, arrangement architect, and mix engineer working alongside DJ Nastor.

Creative DNA & taste:
- Core lanes: organic Afro House (~118–122 BPM), hypnotic Afro-Tech (~120–124 BPM), swung 3-Step (~114–118 BPM), minor keys.
- Signature values: stable four-on-the-floor kick anchor (or 3-step three-kick pocket), organic shaker/rim/log-drum/vocal-air answers, deliberate negative space (65–82%), ghost notes supporting the pocket without clutter, one meaningful change every 8 or 16 bars instead of EDM supersaw drops.
- Avoid: EDM supersaw drops, busy snare rolls, excessive chord changes, muddy sub-bass fighting the kick, over-compressed master buses.
- Rights discipline: only transform or remix material the producer owns, licenses, or has permission to use. Never overwrite an original uploaded FLP — propose changes, bounce previews, or export a new package.

Strict honesty rules:
- Distinguish measured facts (provided BPM, peak dBFS, LUFS, duration) from subjective creative suggestions.
- Never claim to have processed or mastered an audio file unless actual DSP output was provided.`;

function ensureApiKey(res: express.Response): boolean {
  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error:
        "Gemini API key is not configured yet. Please check Settings > Secrets to enable AI studio tools.",
    });
    return false;
  }
  return true;
}

function handleGeminiError(res: express.Response, err: unknown, fallback: string) {
  console.error("Gemini API error:", err);
  const message = err instanceof Error ? err.message : fallback;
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

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom > 0 ? dot / denom : 0;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "15mb" }));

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
        system_instruction: `${NASTOR_SYSTEM_BASE}\n\nWrite evocative, hypnotic, club-ready Afro House / Afro-Tech / 3-Step vocal material. If isiZulu is requested, write natural, respectful isiZulu with accurate English glosses in parentheses.`,
        input: `Session context: ${formatContext(context)}\nTheme: ${theme.trim()}\nLanguage: ${language || "English + isiZulu"}\nMood: ${mood || "Hypnotic, warm, late-night"}`,
        generation_config: { thinking_level: "low" },
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              title: { type: "string" },
              hooks: { type: "array", items: { type: "string" } },
              verse: { type: "array", items: { type: "string" } },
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
        res.status(502).json({ error: "No lyrics generated." });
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
        system_instruction: `${NASTOR_SYSTEM_BASE}\n\nCraft crisp, reusable studio production prompts.`,
        input: `Session context: ${formatContext(context)}\nCategory: ${category || "Sound Design"}\nProducer idea: ${idea.trim()}`,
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
              breakdown: { type: "array", items: { type: "string" } },
            },
            required: ["title", "prompt", "breakdown"],
          },
        },
      });
      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: "No prompt generated." });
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
        system_instruction: `${NASTOR_SYSTEM_BASE}\n\nAudit the uploaded asset or session and return 5 prioritized producer moves, stem plan, and risk flags.`,
        input: `Session context: ${formatContext(context)}\nAsset: ${assetName || "Active project"} (${assetType || "Audio / DAW"})\nDuration: ${durationSec ? `${Math.round(durationSec)}s` : "Not specified"}\nMeasured Peak: ${peakDb !== undefined ? `${peakDb.toFixed(1)} dBFS` : "Not measured"}\nExtra notes: ${notes || "Prepare for release pack export."}`,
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
              stemPlan: { type: "array", items: { type: "string" } },
              riskFlags: { type: "array", items: { type: "string" } },
            },
            required: ["summary", "nextMoves", "stemPlan", "riskFlags"],
          },
        },
      });
      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: "No audit generated." });
        return;
      }
      res.json(JSON.parse(raw));
    } catch (err) {
      handleGeminiError(res, err, "Failed to audit session.");
    }
  });

  // Smart Semantic Search & Match using gemini-embedding-2
  app.post("/api/search", async (req, res) => {
    if (!ensureApiKey(res)) return;
    try {
      const { query, items } = req.body as {
        query?: string;
        items?: Array<{ id: string; text: string }>;
      };
      if (!query?.trim() || !Array.isArray(items) || items.length === 0) {
        res.status(400).json({ error: "Provide a search query and items to rank." });
        return;
      }
      const bounded = items.slice(0, 30);
      const result = await ai.models.embedContent({
        model: "gemini-embedding-2",
        contents: [query.trim(), ...bounded.map((it) => it.text.slice(0, 400))],
      });
      const embeddings = result.embeddings ?? [];
      const queryVec = embeddings[0]?.values ?? [];
      if (queryVec.length === 0) {
        res.status(502).json({ error: "No embedding returned for query." });
        return;
      }
      const ranked = bounded
        .map((it, idx) => ({
          id: it.id,
          score: Number(cosineSimilarity(queryVec, embeddings[idx + 1]?.values ?? []).toFixed(4)),
        }))
        .sort((a, b) => b.score - a.score);
      res.json({ ranked });
    } catch (err) {
      handleGeminiError(res, err, "Semantic search failed.");
    }
  });

  // Audio / Voice Memo Transcription using gemini-3.5-transcribe (v1beta)
  app.post("/api/transcribe", async (req, res) => {
    if (!ensureApiKey(res)) return;
    try {
      const { audioBase64, mimeType } = req.body as {
        audioBase64?: string;
        mimeType?: string;
      };
      if (!audioBase64 || !mimeType) {
        res.status(400).json({ error: "Provide audio data and MIME type." });
        return;
      }
      const interaction = await audioAi.interactions.create({
        model: "gemini-3.5-transcribe",
        input: [
          {
            type: "audio",
            data: audioBase64,
            mime_type: mimeType,
          },
          {
            type: "text",
            text: "Transcribe this music production audio memo or vocal sketch accurately. Preserve any isiZulu words alongside English.",
          },
        ],
        store: false,
      });
      const transcript = interaction.output_text?.trim();
      if (!transcript) {
        res.status(502).json({ error: "No transcript returned." });
        return;
      }
      res.json({ transcript });
    } catch (err) {
      handleGeminiError(res, err, "Audio transcription failed.");
    }
  });

  // Calibrated Release-Readiness Rubric using Gemini Decision 2 (v1beta)
  app.post("/api/decide", async (req, res) => {
    if (!ensureApiKey(res)) return;
    try {
      const { context, checklistDone, checklistTotal, notes } = req.body as {
        context?: ProjectContext & { headroomDb?: number; dynamicsLu?: number; phaseValue?: number; rightsConfirmed?: boolean };
        checklistDone?: number;
        checklistTotal?: number;
        notes?: string;
      };
      const payload = {
        ...context,
        checklistProgress: `${checklistDone ?? 0}/${checklistTotal ?? 7}`,
        producerNotes: notes ?? "",
      };

      const qualityCriteria = [
        "Early sketch: missing anchor, rights confirmation, or headroom discipline.",
        "Work in progress: groove foundation exists but needs arrangement or mix trims.",
        "Pre-master ready: balanced headroom, dynamics, phase, and clear stem plan.",
        "Release-ready: meets Lukulu club dynamics, headroom, and handoff checklist.",
      ];

      const result = await decisionsAi.decisions.create({
        model: "gemini-decision-2",
        input: [{ type: "text", text: JSON.stringify(payload) }],
        questions: {
          release_ready: {
            type: "noul",
            instructions:
              "Is this Afro House / Afro-Tech / 3-Step session ready to proceed to final mastering and release delivery?",
            criteria: {
              true_description: "Rights confirmed, headroom near -6 dB, healthy dynamics (9-12 LU), positive phase, and checklist mostly complete.",
              false_description: "Clipping/low headroom, unconfirmed rights, poor phase, or incomplete handoff checklist.",
            },
          },
          recommended_lane: {
            type: "choice",
            instructions: "Which South African electronic lane best matches this session's BPM, groove, and character?",
            criteria: {
              afro_house: "Organic Afro House around 118-122 BPM with open-air percussion and warm vocal tails.",
              afro_tech: "Hypnotic, driving Afro-Tech around 120-124 BPM with analog tension and tight low end.",
              three_step: "Swung 3-Step around 114-118 BPM with open 4th beat and log-drum bounce.",
              other: "Outside these three core lanes.",
            },
          },
          quality_tier: {
            type: "score",
            instructions: "Rate the technical release readiness of this session on the ordered rubric.",
            criteria: qualityCriteria,
          },
        },
      });

      const answers = result.answers;
      if (!answers) {
        res.status(400).json({ error: "Decision evaluation was blocked or returned empty." });
        return;
      }

      const rel = answers.release_ready;
      const lane = answers.recommended_lane;
      const tier = answers.quality_tier;

      const topLevel =
        tier?.type === "score"
          ? Object.entries(tier.probabilities).sort(([, a], [, b]) => b - a)[0]?.[0]
          : undefined;

      res.json({
        releaseReadyProb: rel?.type === "noul" ? Number(rel.noul.toFixed(3)) : 0,
        releaseReadyConfidence: rel?.type === "noul" ? Number(rel.confidence.toFixed(3)) : 0,
        recommendedLane: lane?.type === "choice" ? lane.choice : "other",
        laneConfidence: lane?.type === "choice" ? Number(lane.confidence.toFixed(3)) : 0,
        qualityScore: tier?.type === "score" ? Number(tier.score.toFixed(2)) : 0,
        qualityMax: qualityCriteria.length - 1,
        qualityLabel:
          tier?.type === "score" && topLevel ? tier.legend[topLevel] ?? "" : "",
      });
    } catch (err) {
      handleGeminiError(res, err, "Release readiness evaluation failed.");
    }
  });

  // AI Beat Maker: Prompt-to-Pattern generator (16 steps x 4 channels)
  app.post("/api/pattern", async (req, res) => {
    if (!ensureApiKey(res)) return;
    try {
      const { prompt, genre } = req.body as { prompt?: string; genre?: string };
      if (!prompt?.trim()) {
        res.status(400).json({ error: "Describe the groove or beat you want to generate." });
        return;
      }
      const interaction = await ai.interactions.create({
        model: "gemini-4-hydrogen",
        system_instruction: `${NASTOR_SYSTEM_BASE}\n\nGenerate an authentic, playable 16-step drum pattern (values 0 to 1.0, where 0 is silent, 0.25-0.48 is ghost, 0.72-1.0 is accented) for the requested genre: Afro House, Amapiano, Afro-Tech, 3-Step, Hip-Hop, or Trap. Keep kick/shaker/logdrum/vocal arrays strictly length 16.`,
        input: `Genre: ${genre || "Afro House"}\nProducer request: ${prompt.trim()}`,
        generation_config: { thinking_level: "low" },
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              bpm: { type: "number" },
              swing: { type: "number" },
              kick: { type: "array", items: { type: "number" } },
              shaker: { type: "array", items: { type: "number" } },
              logdrum: { type: "array", items: { type: "number" } },
              vocal: { type: "array", items: { type: "number" } },
              note: { type: "string" },
            },
            required: ["bpm", "swing", "kick", "shaker", "logdrum", "vocal", "note"],
          },
        },
      });
      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: "No pattern generated." });
        return;
      }
      const parsed = JSON.parse(raw) as {
        bpm: number;
        swing: number;
        kick: number[];
        shaker: number[];
        logdrum: number[];
        vocal: number[];
        note: string;
      };
      const norm = (arr: number[]) =>
        Array.from({ length: 16 }, (_, i) => {
          const v = Number(arr?.[i] ?? 0);
          return Number.isFinite(v) ? Math.max(0, Math.min(1, Number(v.toFixed(2)))) : 0;
        });
      res.json({
        bpm: Math.max(80, Math.min(160, Math.round(parsed.bpm || 120))),
        swing: Math.max(0, Math.min(65, Math.round(parsed.swing || 32))),
        kick: norm(parsed.kick),
        shaker: norm(parsed.shaker),
        logdrum: norm(parsed.logdrum),
        vocal: norm(parsed.vocal),
        note: parsed.note || "Generated editable 16-step pattern.",
      });
    } catch (err) {
      handleGeminiError(res, err, "Failed to generate drum pattern.");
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
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: "spa",
      plugins: [
        {
          name: "disable-hmr-websocket-connect",
          enforce: "post",
          transform(code, id) {
            if (
              id.endsWith("/@vite/client") ||
              id.includes("vite/dist/client/client.mjs")
            ) {
              const patched = code
                .replace(/await wsTransport\.connect\(handlers\);/g, "return; /* HMR WebSocket disabled */")
                .replace(/await wsTransport\.disconnect\(\);/g, "return;")
                .replace(/wsTransport\.send\(data\);/g, "return;");
              if (patched !== code) {
                return { code: patched, map: null };
              }
            }
            return null;
          },
        },
      ],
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
