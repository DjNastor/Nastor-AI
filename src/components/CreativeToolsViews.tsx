import { useState } from "react";
import {
  Sparkles,
  Copy,
  Check,
  Loader2,
  Download,
  CheckSquare,
  Square,
  Trash2,
} from "lucide-react";
import {
  DecisionScoreResult,
  HandoffCheckItem,
  LyricDraft,
  PatternChannel,
  PromptRecipe,
  ReferenceTrack,
  StemFader,
  StudioProject,
} from "../types/studio";
import { audioEngine } from "../lib/audioEngine";
import { ASSETS } from "../data/studioData";
import { SpectrumAnalyzer } from "./SpectrumAnalyzer";
import { LevelMeters } from "./LevelMeters";
import { StemSeparatorCard } from "./StemSeparatorCard";

interface LyricsViewProps {
  project: StudioProject;
  drafts: LyricDraft[];
  onSaveDraft: (draft: LyricDraft) => void;
  onDeleteDraft: (id: string) => void;
}

export function LyricsView({ project, drafts, onSaveDraft, onDeleteDraft }: LyricsViewProps) {
  const [theme, setTheme] = useState("Finding stillness after a long journey across KZN hills at dawn");
  const [language, setLanguage] = useState("isiZulu + English");
  const [mood, setMood] = useState("Hypnotic, warm, late-night club");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const generate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!theme.trim() || loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/lyrics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          theme,
          language,
          mood,
          context: {
            title: project.title,
            genre: project.genre,
            bpm: project.bpm,
            musicalKey: project.musicalKey,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not generate lyrics.");
      onSaveDraft({
        id: `lyr-${Date.now()}`,
        title: data.title || "Untitled Vocal Sketch",
        language,
        mood,
        hooks: data.hooks ?? [],
        verse: data.verse ?? [],
        chant: data.chant ?? "",
        deliveryNotes: data.deliveryNotes ?? "",
        vocalChain: data.vocalChain ?? "",
        createdAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate lyrics.");
    } finally {
      setLoading(false);
    }
  };

  const copyDraft = (draft: LyricDraft) => {
    const text = `${draft.title}\n\nHooks:\n${draft.hooks.join("\n")}\n\nVerse:\n${draft.verse.join("\n")}\n\nChant:\n${draft.chant}\n\nDelivery: ${draft.deliveryNotes}\nChain: ${draft.vocalChain}`;
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedId(draft.id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  return (
    <div className="space-y-6">
      <div className="relative rounded-[4px] overflow-hidden border border-[#e8863c]/25 min-h-[140px] flex items-end p-6">
        <img
          src={ASSETS.vocalBooth}
          alt="DJ Nastor in the Lukulu vocal booth"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#15110d]/95 via-[#15110d]/75 to-[#15110d]/25" />
        <div className="relative z-10">
          <p className="text-xs text-[#e8863c] mb-1">Vocal sketchpad · {project.bpm} BPM · {project.musicalKey}</p>
          <h1 className="font-display text-3xl font-semibold text-[#fdfaf6] tracking-tight">
            Lyrics & vocal mantras
          </h1>
        </div>
      </div>

      <form onSubmit={generate} className="studio-surface rounded-[4px] p-6 space-y-4">
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-[#b8a89b]">Theme or feeling</label>
          <textarea
            rows={2}
            value={theme}
            onChange={(e) => setTheme(e.target.value)}
            className="w-full bg-[#15110d] border border-[#fdfaf6]/12 rounded-[4px] px-3.5 py-2.5 text-sm text-[#fdfaf6] focus:border-[#e8863c] focus:outline-none"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#b8a89b]">Language</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full bg-[#15110d] border border-[#fdfaf6]/12 rounded-[4px] px-3 py-2 text-sm text-[#fdfaf6]"
            >
              <option>isiZulu + English</option>
              <option>isiZulu</option>
              <option>English</option>
              <option>Spoken word + chant</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#b8a89b]">Mood</label>
            <input
              type="text"
              value={mood}
              onChange={(e) => setMood(e.target.value)}
              className="w-full bg-[#15110d] border border-[#fdfaf6]/12 rounded-[4px] px-3 py-2 text-sm text-[#fdfaf6]"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !theme.trim()}
            className="py-2.5 px-4 rounded-[4px] bg-[#e8863c] text-[#15110d] font-semibold text-sm inline-flex items-center justify-center gap-2 hover:bg-[#f0954e] disabled:opacity-50 cursor-pointer"
          >
            {loading ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
            {loading ? "Writing..." : "Write vocal sketch"}
          </button>
        </div>
        {error && (
          <p className="text-xs text-[#fdfaf6] bg-[#8e2b18]/25 border border-[#8e2b18] rounded-[4px] px-4 py-2.5">
            {error}
          </p>
        )}
      </form>

      {drafts.length === 0 ? (
        <div className="studio-surface rounded-[4px] p-8 text-center text-sm text-[#9e8e80]">
          No vocal drafts saved yet. Write a sketch above to generate hooks, verses, and vocal chain notes matched to {project.title}.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {drafts.map((d) => (
            <article key={d.id} className="studio-surface rounded-[4px] p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-[#9e8e80]">{d.language} · {d.createdAt}</p>
                  <h2 className="font-display text-xl font-semibold text-[#fdfaf6]">{d.title}</h2>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => copyDraft(d)}
                    className="h-8 px-2.5 rounded bg-[#fdfaf6]/8 text-xs text-[#fdfaf6] hover:bg-[#e8863c] hover:text-[#15110d] inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedId === d.id ? <Check size={13} /> : <Copy size={13} />}
                    {copiedId === d.id ? "Copied" : "Copy"}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteDraft(d.id)}
                    aria-label="Delete draft"
                    className="h-8 w-8 rounded text-[#9e8e80] hover:text-[#fdfaf6] hover:bg-[#8e2b18]/40 flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>

              <div className="space-y-3 text-sm">
                <div>
                  <p className="text-[11px] font-medium text-[#e8863c] mb-1">Hooks</p>
                  {d.hooks.map((line, i) => (
                    <p key={i} className="text-[#fdfaf6] font-medium leading-relaxed">{line}</p>
                  ))}
                </div>
                <div>
                  <p className="text-[11px] font-medium text-[#9e8e80] mb-1">Verse</p>
                  {d.verse.map((line, i) => (
                    <p key={i} className="text-[#b8a89b] leading-relaxed">{line}</p>
                  ))}
                </div>
                <div className="pt-2 border-t border-[#fdfaf6]/10">
                  <p className="text-[11px] font-medium text-[#c9f34a] mb-0.5">Chant</p>
                  <p className="text-[#fdfaf6] italic">{d.chant}</p>
                </div>
                <p className="text-xs text-[#9e8e80] leading-relaxed">
                  <strong className="text-[#b8a89b]">Delivery:</strong> {d.deliveryNotes}
                </p>
                <p className="text-xs text-[#9e8e80] leading-relaxed">
                  <strong className="text-[#b8a89b]">Chain:</strong> {d.vocalChain}
                </p>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export function PromptsView({
  project,
  recipes,
  onAddRecipe,
  onSendToCopilot,
}: {
  project: StudioProject;
  recipes: PromptRecipe[];
  onAddRecipe: (r: PromptRecipe) => void;
  onSendToCopilot: (prompt: string) => void;
}) {
  const [category, setCategory] = useState<PromptRecipe["category"]>("Sound Design");
  const [idea, setIdea] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleBuild = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!idea.trim() || loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/prompts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          idea,
          context: {
            title: project.title,
            genre: project.genre,
            bpm: project.bpm,
            musicalKey: project.musicalKey,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not craft prompt.");
      onAddRecipe({
        id: `pr-${Date.now()}`,
        title: data.title || idea.slice(0, 42),
        category,
        prompt: data.prompt,
        breakdown: data.breakdown ?? [],
      });
      setIdea("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to craft prompt.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs text-[#b8a89b] mb-1">Production prompt desk</p>
        <h1 className="font-display text-3xl font-semibold text-[#fdfaf6] tracking-tight">
          Reusable studio prompts
        </h1>
      </div>

      <form onSubmit={handleBuild} className="studio-surface rounded-[4px] p-5 flex flex-wrap items-center gap-3">
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as PromptRecipe["category"])}
          className="bg-[#15110d] border border-[#fdfaf6]/12 rounded-[4px] px-3 py-2.5 text-xs text-[#fdfaf6]"
        >
          <option>Sound Design</option>
          <option>Arrangement</option>
          <option>FL Studio</option>
          <option>Remix Brief</option>
        </select>
        <input
          type="text"
          value={idea}
          onChange={(e) => setIdea(e.target.value)}
          placeholder="Describe a sound, mix move, or remix brief to turn into a crisp prompt..."
          className="flex-1 min-w-[240px] bg-[#15110d] border border-[#fdfaf6]/12 rounded-[4px] px-3.5 py-2.5 text-sm text-[#fdfaf6] placeholder:text-[#9e8e80] focus:border-[#e8863c] focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading || !idea.trim()}
          className="px-4 py-2.5 rounded-[4px] bg-[#e8863c] text-[#15110d] text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
        >
          {loading ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
          {loading ? "Building..." : "Craft prompt"}
        </button>
        {error && <p className="w-full text-xs text-[#fdfaf6] bg-[#8e2b18]/25 border border-[#8e2b18] rounded px-3 py-2">{error}</p>}
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {recipes.map((r) => (
          <article key={r.id} className="studio-surface rounded-[4px] p-6 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div>
                <p className="text-xs text-[#9e8e80]">{r.category}</p>
                <h2 className="font-display text-lg font-semibold text-[#fdfaf6]">{r.title}</h2>
              </div>
              <p className="text-sm text-[#fdfaf6] leading-relaxed bg-[#15110d]/70 border border-[#fdfaf6]/8 rounded-[4px] p-3.5">
                {r.prompt}
              </p>
              <ul className="space-y-1 text-xs text-[#b8a89b]">
                {r.breakdown.map((step, i) => (
                  <li key={i}>· {step}</li>
                ))}
              </ul>
            </div>

            <div className="flex items-center gap-2 pt-3 border-t border-[#fdfaf6]/10">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(r.prompt).catch(() => {});
                  setCopiedId(r.id);
                  setTimeout(() => setCopiedId(null), 1500);
                }}
                className="px-3 py-1.5 rounded text-xs font-medium bg-[#fdfaf6]/8 text-[#fdfaf6] hover:bg-[#fdfaf6]/16 inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedId === r.id ? <Check size={13} /> : <Copy size={13} />}
                {copiedId === r.id ? "Copied" : "Copy prompt"}
              </button>
              <button
                type="button"
                onClick={() => onSendToCopilot(r.prompt)}
                className="px-3 py-1.5 rounded text-xs font-medium bg-[#e8863c]/15 text-[#e8863c] hover:bg-[#e8863c] hover:text-[#15110d] cursor-pointer"
              >
                Run in Copilot
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

export function ReferenceView({
  project,
  references,
  grooveScore,
  spacePercent,
  onAskCopilot,
}: {
  project: StudioProject;
  references: ReferenceTrack[];
  grooveScore: number;
  spacePercent: number;
  onAskCopilot: (prompt: string) => void;
}) {
  const [selectedRefId, setSelectedRefId] = useState(references[0].id);
  const selectedRef = references.find((r) => r.id === selectedRefId) ?? references[0];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs text-[#b8a89b] mb-1">Reference DNA · Lukulu taste profile</p>
        <h1 className="font-display text-3xl font-semibold text-[#fdfaf6] tracking-tight">
          Compare with your crate
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-5 studio-surface rounded-[4px] divide-y divide-[#fdfaf6]/10">
          {references.map((ref) => {
            const active = ref.id === selectedRef.id;
            return (
              <button
                key={ref.id}
                type="button"
                onClick={() => setSelectedRefId(ref.id)}
                className={`w-full text-left p-4 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                  active ? "bg-[#e8863c]/12" : "hover:bg-[#fdfaf6]/[0.03]"
                }`}
              >
                <div className="min-w-0">
                  <p className="text-xs text-[#9e8e80]">
                    {ref.source} · {ref.genre}
                  </p>
                  <p className="font-display text-base font-semibold text-[#fdfaf6] truncate">
                    {ref.title}
                  </p>
                  <p className="text-xs text-[#b8a89b]">{ref.artist}</p>
                </div>
                <span className="font-mono-tabular text-xs text-[#fdfaf6] shrink-0">
                  {ref.bpm} BPM
                </span>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-7 studio-surface-warm rounded-[4px] p-6 space-y-5 flex flex-col justify-between">
          <div className="space-y-1">
            <p className="text-xs text-[#e8863c]">
              {project.title} vs {selectedRef.title}
            </p>
            <h2 className="font-display text-2xl font-semibold text-[#fdfaf6]">
              Tonal & pocket alignment
            </h2>
            <p className="text-sm text-[#b8a89b]">{selectedRef.note}</p>
          </div>

          <div className="space-y-4">
            {[
              { label: "Tempo (BPM)", cur: project.bpm, ref: selectedRef.bpm, max: 135, unit: " BPM" },
              { label: "Dynamics", cur: project.dynamicsLu, ref: selectedRef.dynamicsLu, max: 16, unit: " LU" },
              { label: "Negative space", cur: spacePercent, ref: selectedRef.spacePercent, max: 100, unit: "%" },
              { label: "Groove index", cur: grooveScore, ref: selectedRef.grooveScore, max: 100, unit: "" },
            ].map((row) => (
              <div key={row.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#b8a89b]">{row.label}</span>
                  <span className="font-mono-tabular text-[#fdfaf6]">
                    You: {row.cur}{row.unit} · Ref: {row.ref}{row.unit}
                  </span>
                </div>
                <div className="h-2 rounded-[4px] bg-[#15110d] relative overflow-hidden">
                  <div
                    className="absolute inset-y-0 left-0 bg-[#e8863c] rounded-[4px]"
                    style={{ width: `${Math.min(100, (row.cur / row.max) * 100)}%` }}
                  />
                  <div
                    className="absolute inset-y-0 w-1 bg-[#c9f34a]"
                    style={{ left: `${Math.min(99, (row.ref / row.max) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[#fdfaf6]/10 text-xs">
            <div className="space-y-1.5">
              <p className="font-semibold text-[#c9f34a]">Listen for</p>
              <p className="text-[#b8a89b]">· Stable four-on-the-floor anchor before decoration.</p>
              <p className="text-[#b8a89b]">· Organic shaker, rim, and vocal-air answers.</p>
              <p className="text-[#b8a89b]">· One useful shift every 8 or 16 bars.</p>
            </div>
            <div className="space-y-1.5">
              <p className="font-semibold text-[#e8863c]">Avoid</p>
              <p className="text-[#b8a89b]">· EDM supersaw drops or busy snare rolls.</p>
              <p className="text-[#b8a89b]">· Excessive chord changes crowding the chant.</p>
              <p className="text-[#b8a89b]">· Sub basslines fighting the 52 Hz kick body.</p>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() =>
                onAskCopilot(
                  `Compare "${project.title}" (${project.bpm} BPM, ${project.dynamicsLu} LU, ${spacePercent}% space) against "${selectedRef.title}" (${selectedRef.bpm} BPM, ${selectedRef.dynamicsLu} LU, ${selectedRef.spacePercent}% space). Give me 3 exact tweaks.`
                )
              }
              className="px-4 py-2 rounded-[4px] bg-[#e8863c] text-[#15110d] text-xs font-semibold cursor-pointer hover:bg-[#f0954e]"
            >
              Get match advice
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function MasteringView({
  project,
  stems,
  onChangeStems,
  checklist,
  onToggleCheck,
  channels,
  bpm,
  swing,
  activeSlot,
  isPlaying = false,
  onTogglePlay,
}: {
  project: StudioProject;
  stems: StemFader[];
  onChangeStems: (stems: StemFader[]) => void;
  checklist: HandoffCheckItem[];
  onToggleCheck: (id: string) => void;
  channels: PatternChannel[];
  bpm: number;
  swing: number;
  activeSlot: "A" | "B";
  isPlaying?: boolean;
  onTogglePlay?: () => void;
}) {
  const [exportingWav, setExportingWav] = useState(false);
  const [evalLoading, setEvalLoading] = useState(false);
  const [evalError, setEvalError] = useState<string | null>(null);
  const [evalResult, setEvalResult] = useState<DecisionScoreResult | null>(null);

  const evaluateReadiness = async () => {
    setEvalLoading(true);
    setEvalError(null);
    try {
      const res = await fetch("/api/decide", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          context: {
            title: project.title,
            genre: project.genre,
            bpm: project.bpm,
            musicalKey: project.musicalKey,
            headroomDb: project.headroomDb,
            dynamicsLu: project.dynamicsLu,
            phaseValue: project.phaseValue,
            rightsConfirmed: project.rightsConfirmed,
          },
          checklistDone: checklist.filter((c) => c.done).length,
          checklistTotal: checklist.length,
          notes: project.notes ?? project.goal,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Readiness evaluation failed.");
      setEvalResult(data as DecisionScoreResult);
    } catch (err) {
      setEvalError(err instanceof Error ? err.message : "Could not evaluate readiness.");
    } finally {
      setEvalLoading(false);
    }
  };

  const downloadManifest = () => {
    const manifest = {
      projectId: project.id,
      title: project.title,
      catalog: project.catalog,
      genre: project.genre,
      bpm: project.bpm,
      key: project.musicalKey,
      length: project.length,
      headroomDb: project.headroomDb,
      dynamicsLu: project.dynamicsLu,
      phase: project.phaseValue,
      rightsConfirmed: project.rightsConfirmed,
      stems: stems.map((s) => ({
        group: s.label,
        gainDb: Number((20 * Math.log10(Math.max(0.01, s.gain))).toFixed(1)),
        muted: s.muted,
        solo: s.solo,
      })),
      handoffChecklist: checklist,
      versions: [
        { name: "Full version", length: "04:30–06:30", target: "Streaming / label master" },
        { name: "DJ extended", length: "05:30–08:00", target: "Club mixing" },
        { name: "Radio edit", length: "02:45–03:30", target: "Radio / playlist" },
        { name: "Dub / instrumental", length: project.length, target: "DJs / sync" },
        { name: "Stemz pack", length: project.length, target: "Drums, Bass, Music, Vocal, FX" },
      ],
      exportedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(manifest, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${project.id}-release-manifest.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadBrief = () => {
    const md = `# ${project.title} — Production Brief\n\n- **Label:** ${project.catalog}\n- **Genre:** ${project.genre}\n- **BPM:** ${project.bpm}\n- **Key:** ${project.musicalKey}\n- **Premaster Headroom:** ${project.headroomDb} dB\n- **Dynamics:** ${project.dynamicsLu} LU\n\n## Arrangement Notes\n${project.sections.map((s) => `- **${s.label}:** ${s.coachNote}`).join("\n")}\n\n## Handoff Checklist\n${checklist.map((c) => `- [${c.done ? "x" : " "}] (${c.category}) ${c.label}`).join("\n")}\n`;
    const blob = new Blob([md], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${project.id}-production-brief.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadWavLoop = async () => {
    setExportingWav(true);
    try {
      const blob = await audioEngine.renderPatternToWavBlob(bpm, swing, channels, activeSlot, 2);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${project.id}-pattern-stem-${bpm}bpm.wav`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExportingWav(false);
    }
  };

  const completedCount = checklist.filter((c) => c.done).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#f09248] term-glow-amber mb-1">Mastering, stemz & FL Studio handoff</p>
          <h1 className="font-display text-3xl font-semibold text-[#fffaf3] term-glow-cream tracking-tight">
            Release pack & export
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={downloadBrief}
            className="px-3.5 py-2 rounded-[4px] bg-[#fdfaf6]/10 text-[#fdfaf6] hover:bg-[#fdfaf6]/18 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download size={14} />
            Brief (.md)
          </button>
          <button
            type="button"
            onClick={downloadWavLoop}
            disabled={exportingWav}
            className="px-3.5 py-2 rounded-[4px] bg-[#fdfaf6]/10 text-[#fdfaf6] hover:bg-[#fdfaf6]/18 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <Download size={14} />
            {exportingWav ? "Rendering..." : "Loop (.wav)"}
          </button>
          <button
            type="button"
            onClick={evaluateReadiness}
            disabled={evalLoading}
            className="px-3.5 py-2 rounded-[4px] bg-[#fdfaf6]/12 text-[#fdfaf6] hover:bg-[#c9f34a] hover:text-[#15110d] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            {evalLoading ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
            {evalLoading ? "Scoring..." : "Check readiness"}
          </button>
          <button
            type="button"
            onClick={downloadManifest}
            className="px-4 py-2 rounded-[4px] bg-[#e8863c] text-[#15110d] hover:bg-[#f0954e] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download size={14} />
            Manifest (.json)
          </button>
        </div>
      </div>

      {evalError && (
        <p className="text-xs text-[#fdfaf6] bg-[#8e2b18]/25 border border-[#8e2b18] rounded-[4px] px-4 py-2.5">
          {evalError}
        </p>
      )}

      {evalResult && (
        <section className="studio-surface-warm rounded-[4px] p-5 grid grid-cols-1 md:grid-cols-3 gap-4 border border-[#c9f34a]/35">
          <div>
            <p className="text-[11px] text-[#b09e8e]">Release-ready probability</p>
            <p className="font-mono-tabular text-2xl font-semibold text-[#c9f34a] term-glow-signal">
              {Math.round(evalResult.releaseReadyProb * 100)}%
            </p>
            <p className="text-[11px] text-[#d2c3b5]">
              Confidence {Math.round(evalResult.releaseReadyConfidence * 100)}%
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#b09e8e]">Detected sonic lane</p>
            <p className="font-display text-lg font-semibold text-[#fffaf3] term-glow-cream capitalize">
              {evalResult.recommendedLane.replace(/_/g, " ")}
            </p>
            <p className="text-[11px] text-[#d2c3b5]">
              Confidence {Math.round(evalResult.laneConfidence * 100)}%
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#b09e8e]">Rubric quality score</p>
            <p className="font-mono-tabular text-2xl font-semibold text-[#f09248] term-glow-amber">
              {evalResult.qualityScore.toFixed(2)} / {evalResult.qualityMax}
            </p>
            <p className="text-[11px] text-[#d2c3b5] leading-snug">{evalResult.qualityLabel}</p>
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8 min-w-0">
          <SpectrumAnalyzer />
        </div>
        <div className="lg:col-span-4 min-w-0">
          <LevelMeters
            variant="mastering"
            isPlaying={isPlaying}
            onTogglePlay={onTogglePlay}
            targetHeadroomDb={project.headroomDb}
          />
        </div>
      </div>

      {/* Stemz Bus Mixer */}
      <section className="studio-surface rounded-[4px] p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#fffaf3] term-glow-cream">
              Stemz balance console
            </h2>
            <p className="text-xs text-[#b09e8e]">
              Set group levels for Drums, Bass, Music, Vocal, and FX before delivery.
            </p>
          </div>
          <span className="font-mono-tabular text-xs text-[#c9f34a] term-glow-signal">
            Headroom {project.headroomDb.toFixed(1)} dB
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {stems.map((stem) => {
            const db = (20 * Math.log10(Math.max(0.01, stem.gain))).toFixed(1);
            return (
              <div
                key={stem.id}
                className="rounded-[4px] bg-[#201914] border border-[#fdfaf6]/12 p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[#fdfaf6]">{stem.label}</h3>
                    <p className="text-[11px] text-[#9e8e80] leading-snug">{stem.role}</p>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <div className="flex justify-between font-mono-tabular text-[11px]">
                    <span className="text-[#9e8e80]">Gain</span>
                    <span className="text-[#fdfaf6]">{db} dB</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={stem.gain}
                    onChange={(e) =>
                      onChangeStems(
                        stems.map((s) =>
                          s.id === stem.id ? { ...s, gain: Number(e.target.value) } : s
                        )
                      )
                    }
                    className="studio-slider w-full"
                  />
                </div>
                <div className="flex items-center gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      onChangeStems(stems.map((s) => (s.id === stem.id ? { ...s, muted: !s.muted } : s)))
                    }
                    className={`flex-1 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                      stem.muted ? "bg-[#8e2b18] text-[#fdfaf6]" : "bg-[#fdfaf6]/8 text-[#b8a89b]"
                    }`}
                  >
                    Mute
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeStems(stems.map((s) => (s.id === stem.id ? { ...s, solo: !s.solo } : s)))
                    }
                    className={`flex-1 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                      stem.solo ? "bg-[#c9a14a] text-[#15110d]" : "bg-[#fdfaf6]/8 text-[#b8a89b]"
                    }`}
                  >
                    Solo
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Version Outputs & FL Studio Checklist */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 studio-surface rounded-[4px] p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-xl font-semibold text-[#fdfaf6]">
              FL Studio handoff checklist
            </h2>
            <span className="font-mono-tabular text-xs text-[#e8863c]">
              {completedCount} / {checklist.length} done
            </span>
          </div>
          <div className="divide-y divide-[#fdfaf6]/10">
            {checklist.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onToggleCheck(item.id)}
                className="w-full py-3 flex items-start gap-3 text-left hover:bg-[#fdfaf6]/[0.02] cursor-pointer"
              >
                {item.done ? (
                  <CheckSquare size={17} className="text-[#c9f34a] shrink-0 mt-0.5" />
                ) : (
                  <Square size={17} className="text-[#9e8e80] shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <p className={`text-sm ${item.done ? "text-[#9e8e80] line-through" : "text-[#fdfaf6]"}`}>
                    {item.label}
                  </p>
                  <p className="text-[11px] text-[#9e8e80]">{item.category}</p>
                </div>
              </button>
            ))}
          </div>
        </section>

        <section className="lg:col-span-5 studio-surface-warm rounded-[4px] p-6 space-y-4">
          <h2 className="font-display text-xl font-semibold text-[#fdfaf6]">
            Version outputs
          </h2>
          <div className="divide-y divide-[#fdfaf6]/10 text-sm">
            {[
              { name: "Full version", length: "4:30–6:30", note: "Complete intro, theme, break, peak & outro." },
              { name: "DJ extended", length: "5:30–8:00", note: "Longer phrase starts for club deck blends." },
              { name: "Radio edit", length: "2:45–3:30", note: "Fast hook entry, tighter break, strong end." },
              { name: "Dub / instrumental", length: project.length, note: "Less vocal, more groove for sets & sync." },
              { name: "Stemz pack", length: "Matched", note: "Drums, bass, music, vocal, FX & master ref." },
            ].map((v) => (
              <div key={v.name} className="py-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-medium text-[#fdfaf6]">{v.name}</span>
                  <span className="font-mono-tabular text-xs text-[#e8863c]">{v.length}</span>
                </div>
                <p className="text-xs text-[#b8a89b] mt-0.5">{v.note}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      <StemSeparatorCard defaultSourceName={project.sourceName} />
    </div>
  );
}
