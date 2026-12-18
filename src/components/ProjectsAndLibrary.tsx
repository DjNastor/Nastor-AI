import { useRef, useState } from "react";
import {
  Upload,
  Volume2,
  Check,
  Sparkles,
  Loader2,
  Disc3,
  FileAudio,
  Plus,
  Trash2,
  Mic,
} from "lucide-react";
import {
  AuditResult,
  LibraryItem,
  StudioProject,
} from "../types/studio";
import { analyzeLocalAudioFile, audioEngine, formatTime } from "../lib/audioEngine";
import { LocalFolderScanner } from "./LocalFolderScanner";

interface ProjectsViewProps {
  projects: StudioProject[];
  activeProjectId: string;
  onSelectProject: (id: string) => void;
  onAddProject: (project: StudioProject) => void;
  onDeleteProject: (id: string) => void;
  onRunAudit: (payload: {
    assetName: string;
    assetType: string;
    durationSec?: number;
    peakDb?: number;
    notes?: string;
  }) => Promise<AuditResult | null>;
  auditLoading: boolean;
  auditError: string | null;
  auditResult: AuditResult | null;
  onOpenStudio: () => void;
  catalogPrefix?: string;
}

export function ProjectsView({
  projects,
  activeProjectId,
  onSelectProject,
  onAddProject,
  onDeleteProject,
  onRunAudit,
  auditLoading,
  auditError,
  auditResult,
  onOpenStudio,
  catalogPrefix,
}: ProjectsViewProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const memoRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadNote, setUploadNote] = useState<string | null>(null);
  const [transcribing, setTranscribing] = useState(false);
  const [transcript, setTranscript] = useState<string | null>(null);
  const [transcriptError, setTranscriptError] = useState<string | null>(null);
  const [rightsChecked, setRightsChecked] = useState(true);
  const [newTitle, setNewTitle] = useState("");
  const [newGenre, setNewGenre] = useState<"Afro House" | "Afro-Tech" | "3-Step">("Afro House");
  const [newBpm, setNewBpm] = useState(120);
  const [newKey, setNewKey] = useState("A minor");

  const handleTranscribe = async (file: File) => {
    setTranscribing(true);
    setTranscript(null);
    setTranscriptError(null);
    try {
      const buf = await file.arrayBuffer();
      const bytes = new Uint8Array(buf);
      let binary = "";
      for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
      const audioBase64 = btoa(binary);
      const res = await fetch("/api/transcribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audioBase64,
          mimeType: file.type || "audio/mp3",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Transcription failed.");
      setTranscript(data.transcript);
    } catch (err) {
      setTranscriptError(err instanceof Error ? err.message : "Could not transcribe voice memo.");
    } finally {
      setTranscribing(false);
    }
  };

  const activeProject = projects.find((p) => p.id === activeProjectId) ?? projects[0];

  const handleFile = async (file: File) => {
    setUploading(true);
    setUploadNote(null);
    try {
      const ext = file.name.split(".").pop()?.toUpperCase() || "WAV";
      const isAudio = file.type.startsWith("audio/") || /\.(mp3|wav|ogg|m4a|flac)$/i.test(file.name);
      const sourceType: StudioProject["sourceType"] =
        ext === "FLP" ? "FLP" : ext === "ZIP" ? "STEMS" : ext === "MP3" ? "MP3" : "WAV";

      let durationSec = 300;
      let peakDb = -6.0;
      let dynamicsLu = 10.4;
      let waveform = activeProject.waveform;
      let objectUrl: string | undefined;

      if (isAudio) {
        try {
          const analysis = await analyzeLocalAudioFile(file);
          durationSec = analysis.durationSec;
          peakDb = analysis.peakDb;
          dynamicsLu = analysis.dynamicsLu;
          waveform = analysis.waveform;
          objectUrl = URL.createObjectURL(file);
          setUploadNote(
            `Decoded ${file.name} locally · ${formatTime(durationSec)} · Peak ${peakDb.toFixed(1)} dBFS · Crest ${dynamicsLu.toFixed(1)} LU`
          );
        } catch {
          setUploadNote(`Imported ${file.name} metadata. Browser could not decode raw waveform.`);
        }
      } else {
        setUploadNote(`Loaded ${file.name} (${(file.size / 1024).toFixed(0)} KB) as a non-destructive session audit.`);
      }

      const cleanTitle = file.name.replace(/\.[^/.]+$/, "").replace(/[_-]+/g, " ");
      const created: StudioProject = {
        id: `proj-${Date.now()}`,
        title: cleanTitle || "Untitled Session",
        catalog: "Lukulu · Imported",
        genre: newGenre,
        bpm: newBpm,
        musicalKey: newKey,
        length: formatTime(durationSec),
        durationSec,
        goal: sourceType === "FLP" ? "Session audit" : "Finish & release",
        sourceName: file.name,
        sourceType,
        headroomDb: peakDb,
        dynamicsLu,
        phaseValue: 0.8,
        waveform,
        rightsConfirmed: rightsChecked,
        updatedAt: "Just now",
        audioObjectUrl: objectUrl,
        sections: activeProject.sections,
      };
      onAddProject(created);
      onSelectProject(created.id);
    } finally {
      setUploading(false);
    }
  };

  const handleCreateQuickProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const created: StudioProject = {
      id: `proj-${Date.now()}`,
      title: newTitle.trim(),
      catalog: "Lukulu · Draft",
      genre: newGenre,
      bpm: newBpm,
      musicalKey: newKey,
      length: "05:30",
      durationSec: 330,
      goal: "Release pack",
      sourceName: `${newTitle.trim().replace(/\s+/g, "_")}.wav`,
      sourceType: "WAV",
      headroomDb: -6.0,
      dynamicsLu: 10.6,
      phaseValue: 0.84,
      waveform: activeProject.waveform.map((v, i) => Math.max(14, Math.min(96, v + ((i * 7) % 15) - 7))),
      rightsConfirmed: rightsChecked,
      updatedAt: "Just now",
      sections: activeProject.sections,
    };
    onAddProject(created);
    onSelectProject(created.id);
    setNewTitle("");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#b8a89b] mb-1">Session manager · Saved locally</p>
          <h1 className="font-display text-3xl font-semibold text-[#fdfaf6] tracking-tight">
            Projects & source ingest
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => memoRef.current?.click()}
            disabled={transcribing}
            className="px-3.5 py-2 rounded-[4px] bg-[#fdfaf6]/10 text-[#fdfaf6] hover:bg-[#fdfaf6]/18 font-medium text-xs inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            {transcribing ? <Loader2 size={14} className="animate-spin" /> : <Mic size={14} />}
            {transcribing ? "Transcribing..." : "Transcribe memo"}
          </button>
          <input
            ref={memoRef}
            type="file"
            accept="audio/*,.mp3,.wav,.m4a,.ogg,.webm"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleTranscribe(f);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className="px-4 py-2 rounded-[4px] bg-[#e8863c] text-[#15110d] font-semibold text-sm inline-flex items-center gap-2 hover:bg-[#f0954e] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            {uploading ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
            {uploading ? "Analyzing..." : "Upload source"}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="audio/*,.mp3,.wav,.ogg,.m4a,.flp,.zip,.mid"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFile(f);
              e.target.value = "";
            }}
          />
        </div>
      </div>

      {(transcript || transcriptError) && (
        <div className={`rounded-[4px] p-4 text-xs space-y-1.5 border ${transcriptError ? "border-[#8e2b18] bg-[#8e2b18]/20 text-[#fdfaf6]" : "border-[#e8863c]/35 bg-[#1e1813] text-[#fdfaf6]"}`}>
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-[#e8863c]">
              {transcriptError ? "Voice memo transcription error" : "Voice memo transcript (isiZulu + English)"}
            </span>
            <button
              type="button"
              onClick={() => {
                setTranscript(null);
                setTranscriptError(null);
              }}
              className="text-[#9e8e80] hover:text-[#fdfaf6] cursor-pointer"
            >
              Dismiss
            </button>
          </div>
          <p className="text-sm leading-relaxed whitespace-pre-wrap">{transcriptError || transcript}</p>
        </div>
      )}

      {/* Upload Dropzone + Quick Project Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files?.[0];
            if (f) handleFile(f);
          }}
          className="lg:col-span-7 studio-surface-warm rounded-[4px] p-6 flex flex-col justify-between gap-4 border-dashed border-[#e8863c]/40"
        >
          <div className="flex items-start gap-4">
            <div className="h-11 w-11 rounded-[4px] bg-[#e8863c]/15 text-[#e8863c] flex items-center justify-center shrink-0">
              <FileAudio size={20} />
            </div>
            <div className="space-y-1">
              <h2 className="font-display text-lg font-semibold text-[#fdfaf6]">
                Drop MP3, WAV, FLP, or stem ZIP
              </h2>
              <p className="text-sm text-[#b8a89b] leading-relaxed">
                Audio files are decoded locally inside your browser to measure real duration, peak dBFS, crest dynamics, and waveform energy. Original files are never overwritten.
              </p>
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-xs text-[#b8a89b] cursor-pointer">
            <input
              type="checkbox"
              checked={rightsChecked}
              onChange={(e) => setRightsChecked(e.target.checked)}
              className="accent-[#e8863c] h-4 w-4"
            />
            I confirm I own, license, or have permission to remix or process this source.
          </label>

          {uploadNote && (
            <p className="text-xs font-mono-tabular text-[#c9f34a] bg-[#15110d]/80 border border-[#c9f34a]/25 rounded-[4px] px-3 py-2">
              {uploadNote}
            </p>
          )}
        </div>

        <form
          onSubmit={handleCreateQuickProject}
          className="lg:col-span-5 studio-surface rounded-[4px] p-6 space-y-4"
        >
          <h2 className="font-display text-lg font-semibold text-[#fdfaf6]">
            New session brief
          </h2>
          <div className="space-y-3">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Track title (e.g. Tugela Sunset)"
              className="w-full bg-[#15110d] border border-[#fdfaf6]/12 rounded-[4px] px-3 py-2 text-sm text-[#fdfaf6] placeholder:text-[#9e8e80] focus:border-[#e8863c] focus:outline-none"
            />
            <div className="grid grid-cols-3 gap-2">
              <select
                value={newGenre}
                onChange={(e) => setNewGenre(e.target.value as typeof newGenre)}
                className="bg-[#15110d] border border-[#fdfaf6]/12 rounded-[4px] px-2 py-2 text-xs text-[#fdfaf6]"
              >
                <option>Afro House</option>
                <option>Afro-Tech</option>
                <option>3-Step</option>
              </select>
              <input
                type="number"
                min={90}
                max={145}
                value={newBpm}
                onChange={(e) => setNewBpm(Number(e.target.value))}
                className="bg-[#15110d] border border-[#fdfaf6]/12 rounded-[4px] px-2.5 py-2 text-xs font-mono-tabular text-[#fdfaf6]"
                aria-label="BPM"
              />
              <input
                type="text"
                value={newKey}
                onChange={(e) => setNewKey(e.target.value)}
                className="bg-[#15110d] border border-[#fdfaf6]/12 rounded-[4px] px-2.5 py-2 text-xs text-[#fdfaf6]"
                aria-label="Musical Key"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={!newTitle.trim()}
            className="w-full py-2 rounded-[4px] bg-[#fdfaf6]/10 text-[#fdfaf6] hover:bg-[#e8863c] hover:text-[#15110d] text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-40 cursor-pointer"
          >
            <Plus size={15} />
            Create project
          </button>
        </form>
      </div>

      {/* Project Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {projects.map((p) => {
          const isActive = p.id === activeProjectId;
          return (
            <article
              key={p.id}
              className={`studio-surface rounded-[4px] overflow-hidden flex flex-col justify-between transition-colors ${
                isActive ? "border-[#e8863c]/70" : "hover:border-[#fdfaf6]/25"
              }`}
            >
              <div>
                <div className="relative aspect-[16/9] bg-[#1a130f] overflow-hidden vinyl-ring-texture flex items-center justify-center">
                  {p.coverUrl ? (
                    <img
                      src={p.coverUrl}
                      alt={`${p.title} release artwork`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-2 text-[#e8863c]/70">
                      <Disc3 size={34} strokeWidth={1.5} />
                      <span className="font-mono-tabular text-xs text-[#b8a89b]">{p.sourceType}</span>
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#15110d]/90 via-transparent to-transparent" />
                  <span className="absolute bottom-3 left-4 text-xs text-[#fdfaf6]/90 font-mono-tabular">
                    {p.bpm} BPM · {p.musicalKey} · {p.length}
                  </span>
                </div>

                <div className="p-5 space-y-1.5">
                  <p className="text-xs text-[#9e8e80]">
                    {p.catalog} · {p.genre}
                  </p>
                  <h3 className="font-display text-xl font-semibold text-[#fdfaf6] truncate">
                    {p.title}
                  </h3>
                  <p className="text-xs text-[#b8a89b] truncate">
                    {p.sourceName} · {p.updatedAt}
                  </p>
                </div>
              </div>

              <div className="px-5 py-3.5 border-t border-[#fdfaf6]/10 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onSelectProject(p.id);
                    onOpenStudio();
                  }}
                  className={`px-3 py-1.5 rounded-[4px] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                    isActive
                      ? "bg-[#e8863c] text-[#15110d]"
                      : "bg-[#fdfaf6]/10 text-[#fdfaf6] hover:bg-[#e8863c] hover:text-[#15110d]"
                  }`}
                >
                  {isActive && <Check size={13} />}
                  {isActive ? "Active in studio" : "Open session"}
                </button>

                {projects.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onDeleteProject(p.id)}
                    aria-label={`Delete ${p.title}`}
                    className="h-7 w-7 rounded text-[#9e8e80] hover:text-[#fdfaf6] hover:bg-[#8e2b18]/50 flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {/* AI Session & FLP Audit Panel */}
      <section className="studio-surface rounded-[4px] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs text-[#b8a89b]">Gemini session audit</p>
            <h2 className="font-display text-xl font-semibold text-[#fdfaf6]">
              Audit “{activeProject.title}” before opening the DAW
            </h2>
          </div>
          <button
            type="button"
            disabled={auditLoading}
            onClick={() =>
              onRunAudit({
                assetName: activeProject.sourceName,
                assetType: activeProject.sourceType,
                durationSec: activeProject.durationSec,
                peakDb: activeProject.headroomDb,
                notes: `Goal: ${activeProject.goal}. Rights confirmed: ${activeProject.rightsConfirmed}.`,
              })
            }
            className="px-4 py-2 rounded-[4px] bg-[#fdfaf6] text-[#15110d] hover:bg-[#e8863c] text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            {auditLoading ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
            {auditLoading ? "Auditing..." : "Run AI audit"}
          </button>
        </div>

        {auditError && (
          <p className="text-xs text-[#fdfaf6] bg-[#8e2b18]/25 border border-[#8e2b18] rounded-[4px] px-4 py-3">
            {auditError}
          </p>
        )}

        {auditResult && (
          <div className="space-y-4 pt-3 border-t border-[#fdfaf6]/10">
            <p className="text-sm text-[#fdfaf6] leading-relaxed">{auditResult.summary}</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-[#e8863c]">Next producer moves</h3>
                <ul className="space-y-2">
                  {auditResult.nextMoves.map((m, idx) => (
                    <li key={idx} className="text-xs text-[#b8a89b] border-b border-[#fdfaf6]/8 pb-2">
                      <span className="text-[#fdfaf6] font-medium">{idx + 1}. {m.action}</span>
                      <span className="text-[#9e8e80] ml-2">({m.priority})</span>
                      <p className="mt-0.5 text-[#b8a89b]">{m.detail}</p>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="space-y-4">
                <div>
                  <h3 className="text-xs font-semibold text-[#c9f34a] mb-2">Stem grouping plan</h3>
                  <ul className="space-y-1 text-xs text-[#b8a89b]">
                    {auditResult.stemPlan.map((s, idx) => (
                      <li key={idx}>· {s}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-[#e8863c] mb-2">Risk flags</h3>
                  <ul className="space-y-1 text-xs text-[#b8a89b]">
                    {auditResult.riskFlags.map((r, idx) => (
                      <li key={idx}>· {r}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      <LocalFolderScanner
        fallbackWaveform={activeProject.waveform}
        catalogPrefix={catalogPrefix}
        onImportProject={(proj) => {
          onAddProject(proj);
          onSelectProject(proj.id);
        }}
      />
    </div>
  );
}

export function LibraryView({
  items,
  onAskCopilot,
}: {
  items: LibraryItem[];
  onAskCopilot: (prompt: string) => void;
}) {
  const [category, setCategory] = useState<"All" | LibraryItem["category"]>("All");
  const [collection, setCollection] = useState<"All" | LibraryItem["collection"]>("All");
  const [search, setSearch] = useState("");
  const [smartScores, setSmartScores] = useState<Record<string, number> | null>(null);
  const [smartLoading, setSmartLoading] = useState(false);
  const [smartError, setSmartError] = useState<string | null>(null);

  const runSmartSearch = async () => {
    if (!search.trim() || smartLoading) return;
    setSmartLoading(true);
    setSmartError(null);
    try {
      const res = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: search.trim(),
          items: items.map((it) => ({
            id: it.id,
            text: `${it.title}. ${it.category} in ${it.collection}. ${it.description}. Tags: ${it.tags.join(", ")}`,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Smart search failed.");
      const map: Record<string, number> = {};
      for (const r of data.ranked ?? []) {
        map[r.id] = r.score;
      }
      setSmartScores(map);
    } catch (err) {
      setSmartError(err instanceof Error ? err.message : "Could not run smart search.");
    } finally {
      setSmartLoading(false);
    }
  };

  const baseFiltered = items.filter((item) => {
    if (category !== "All" && item.category !== category) return false;
    if (collection !== "All" && item.collection !== collection) return false;
    if (
      !smartScores &&
      search.trim() &&
      !`${item.title} ${item.description} ${item.collection} ${item.tags.join(" ")}`
        .toLowerCase()
        .includes(search.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const filtered = smartScores
    ? [...baseFiltered].sort((a, b) => (smartScores[b.id] ?? 0) - (smartScores[a.id] ?? 0))
    : baseFiltered;

  const collections: Array<LibraryItem["collection"]> = [
    "Cape Town drums",
    "Organic percussion",
    "Log drum studies",
    "Vocal textures",
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#b8a89b] mb-1">Find a starting sound</p>
          <h1 className="font-display text-3xl font-semibold text-[#fdfaf6] tracking-tight">
            Sound & device library
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              if (!e.target.value.trim()) setSmartScores(null);
            }}
            placeholder="Search or describe a vibe..."
            className="flex-1 sm:w-64 bg-[#15110d] border border-[#fdfaf6]/12 rounded-[4px] px-3.5 py-2 text-sm text-[#fdfaf6] placeholder:text-[#9e8e80] focus:border-[#e8863c] focus:outline-none"
          />
          <button
            type="button"
            onClick={runSmartSearch}
            disabled={smartLoading || !search.trim()}
            className="px-3.5 py-2 rounded-[4px] bg-[#e8863c] text-[#15110d] hover:bg-[#f0954e] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            {smartLoading ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
            Smart rank
          </button>
        </div>
      </div>

      {smartError && (
        <p className="text-xs text-[#fdfaf6] bg-[#8e2b18]/25 border border-[#8e2b18] rounded-[4px] px-3 py-2">
          {smartError}
        </p>
      )}
      {smartScores && (
        <div className="flex items-center justify-between text-xs text-[#c9f34a] bg-[#c9f34a]/10 border border-[#c9f34a]/25 rounded-[4px] px-3 py-2">
          <span>Sorted semantically by Gemini embeddings for “{search.trim()}”.</span>
          <button
            type="button"
            onClick={() => setSmartScores(null)}
            className="underline cursor-pointer"
          >
            Clear ranking
          </button>
        </div>
      )}

      {/* Category tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#fdfaf6]/10 pb-3">
        <div className="flex items-center gap-1 p-1 rounded-[4px] bg-[#15110d] border border-[#fdfaf6]/10">
          {(["All", "Sounds", "Devices", "Presets", "Lessons"] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 rounded-[4px] text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                category === cat
                  ? "bg-[#e8863c] text-[#15110d]"
                  : "text-[#b8a89b] hover:text-[#fdfaf6]"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setCollection("All")}
            className={`px-2 py-1 rounded cursor-pointer ${
              collection === "All" ? "text-[#e8863c] underline underline-offset-4" : "text-[#9e8e80] hover:text-[#fdfaf6]"
            }`}
          >
            All crates
          </button>
          {collections.map((col) => (
            <button
              key={col}
              type="button"
              onClick={() => setCollection(col)}
              className={`px-2 py-1 rounded whitespace-nowrap cursor-pointer ${
                collection === col ? "text-[#e8863c] underline underline-offset-4" : "text-[#9e8e80] hover:text-[#fdfaf6]"
              }`}
            >
              {col}
            </button>
          ))}
        </div>
      </div>

      {/* List rows */}
      <div className="studio-surface rounded-[4px] divide-y divide-[#fdfaf6]/10">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#9e8e80]">
            No library items match your current filter. Clear search or choose another crate.
          </div>
        ) : (
          filtered.map((item) => (
            <div
              key={item.id}
              className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 hover:bg-[#fdfaf6]/[0.03] transition-colors"
            >
              <div className="flex items-start gap-4 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => audioEngine.previewHit(item.previewChannel, 0.88, 2)}
                  aria-label={`Preview ${item.title}`}
                  className="h-10 w-10 rounded-[4px] bg-[#e8863c]/15 text-[#e8863c] hover:bg-[#e8863c] hover:text-[#15110d] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                >
                  <Volume2 size={17} />
                </button>
                <div className="min-w-0 space-y-1">
                  <p className="text-xs text-[#9e8e80]">
                    {item.category} · {item.collection}
                    {item.bpm ? ` · ${item.bpm} BPM` : ""}
                    {item.musicalKey ? ` · ${item.musicalKey}` : ""}
                  </p>
                  <h3 className="font-display text-base font-semibold text-[#fdfaf6]">
                    {item.title}
                  </h3>
                  <p className="text-sm text-[#b8a89b] max-w-2xl">{item.description}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  onAskCopilot(
                    `How can I layer "${item.title}" (${item.collection}) into my current track without muddying the midrange?`
                  )
                }
                className="px-3 py-1.5 rounded-[4px] text-xs font-medium text-[#fdfaf6] bg-[#fdfaf6]/8 hover:bg-[#e8863c] hover:text-[#15110d] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Use with Copilot
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
