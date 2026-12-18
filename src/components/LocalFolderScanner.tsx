import { useMemo, useRef, useState } from "react";
import {
  FolderOpen,
  Search,
  FileAudio,
  FileMusic,
  Archive,
  Plus,
  Loader2,
  X,
} from "lucide-react";
import { StudioProject } from "../types/studio";
import { analyzeLocalAudioFile, formatTime } from "../lib/audioEngine";

interface ScannedFileEntry {
  id: string;
  name: string;
  relativePath: string;
  ext: string;
  category: "flp" | "audio" | "midi" | "archive";
  size: number;
  lastModified: number;
  file: File;
}

function classifyExt(ext: string): ScannedFileEntry["category"] | null {
  if (ext === "flp") return "flp";
  if (["wav", "mp3", "flac", "ogg", "m4a", "aif", "aiff"].includes(ext)) return "audio";
  if (["mid", "midi", "fst", "flm"].includes(ext)) return "midi";
  if (["zip", "rar"].includes(ext)) return "archive";
  return null;
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function LocalFolderScanner({
  fallbackWaveform,
  onImportProject,
  catalogPrefix = "LKL",
}: {
  fallbackWaveform: number[];
  onImportProject: (project: StudioProject) => void;
  catalogPrefix?: string;
}) {
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const [rootFolderName, setRootFolderName] = useState<string>("");
  const [entries, setEntries] = useState<ScannedFileEntry[]>([]);
  const [query, setQuery] = useState("");
  const [filterCat, setFilterCat] = useState<"all" | ScannedFileEntry["category"]>("all");
  const [importingId, setImportingId] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [totalScanned, setTotalScanned] = useState(0);

  const handleFolderSelected = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const scanned: ScannedFileEntry[] = [];
    let firstRoot = "";
    for (let i = 0; i < fileList.length; i++) {
      const f = fileList[i];
      const rel = (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name;
      if (!firstRoot && rel.includes("/")) {
        firstRoot = rel.split("/")[0];
      }
      const ext = f.name.split(".").pop()?.toLowerCase() ?? "";
      const cat = classifyExt(ext);
      if (!cat) continue;
      scanned.push({
        id: `${rel}-${f.size}-${f.lastModified}`,
        name: f.name,
        relativePath: rel,
        ext,
        category: cat,
        size: f.size,
        lastModified: f.lastModified,
        file: f,
      });
    }
    scanned.sort((a, b) => {
      if (a.category === "flp" && b.category !== "flp") return -1;
      if (b.category === "flp" && a.category !== "flp") return 1;
      return b.lastModified - a.lastModified;
    });
    setTotalScanned(fileList.length);
    setRootFolderName(firstRoot || "Selected Folder");
    setEntries(scanned);
    setStatusNote(
      `Scanned ${fileList.length.toLocaleString()} file(s) locally — found ${scanned.length.toLocaleString()} project/audio item(s). Nothing was uploaded.`
    );
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((item) => {
      if (filterCat !== "all" && item.category !== filterCat) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.relativePath.toLowerCase().includes(q) ||
        item.ext.toLowerCase().includes(q)
      );
    });
  }, [entries, query, filterCat]);

  const counts = useMemo(
    () => ({
      flp: entries.filter((e) => e.category === "flp").length,
      audio: entries.filter((e) => e.category === "audio").length,
      midi: entries.filter((e) => e.category === "midi").length,
      archive: entries.filter((e) => e.category === "archive").length,
    }),
    [entries]
  );

  const handleImport = async (entry: ScannedFileEntry) => {
    setImportingId(entry.id);
    setStatusNote(null);
    try {
      const baseTitle = entry.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
      const sourceType: StudioProject["sourceType"] =
        entry.ext === "flp"
          ? "FLP"
          : entry.ext === "zip" || entry.ext === "rar"
          ? "STEMS"
          : entry.ext === "mp3"
          ? "MP3"
          : "WAV";

      let durationSec = 300;
      let peakDb = -6.0;
      let dynamicsLu = 10.4;
      let waveform = fallbackWaveform;
      let objectUrl: string | undefined;

      if (entry.category === "audio") {
        try {
          const analysis = await analyzeLocalAudioFile(entry.file);
          durationSec = analysis.durationSec;
          peakDb = analysis.peakDb;
          dynamicsLu = analysis.dynamicsLu;
          waveform = analysis.waveform;
          objectUrl = URL.createObjectURL(entry.file);
        } catch {
          // keep fallback metadata if browser can't decode codec
        }
      }

      const project: StudioProject = {
        id: `local-${Date.now()}`,
        title: baseTitle || entry.name,
        catalog: `${catalogPrefix} · Local`,
        genre: "Afro House",
        bpm: 120,
        musicalKey: "A minor",
        length: formatTime(durationSec),
        durationSec,
        goal: entry.category === "flp" ? "FL session import" : "Local scan import",
        sourceName: entry.relativePath,
        sourceType,
        headroomDb: peakDb,
        dynamicsLu,
        phaseValue: 0.8,
        waveform,
        rightsConfirmed: true,
        notes: `Imported from local folder "${rootFolderName}" (${formatSize(entry.size)}).`,
        updatedAt: "Just now",
        audioObjectUrl: objectUrl,
        sections: [
          {
            id: "intro",
            label: "Intro",
            startPct: 0,
            widthPct: 15,
            color: "#a95f35",
            coachNote: "Confirm intro bar count matches DJ phrase alignment.",
            jumpTargetId: "foundation",
          },
          {
            id: "foundation",
            label: "Foundation",
            startPct: 15,
            widthPct: 23,
            color: "#e8863c",
            coachNote: "Check kick & log drum separation around 52–120 Hz.",
            jumpTargetId: "vocal",
          },
          {
            id: "vocal",
            label: "Vocal",
            startPct: 38,
            widthPct: 17,
            color: "#e8863c",
            coachNote: "Verify dry vocal presence before adding reverb throws.",
            jumpTargetId: "break",
          },
          {
            id: "break",
            label: "Break",
            startPct: 55,
            widthPct: 13,
            color: "#9b8c7c",
            coachNote: "Leave negative space so the drop lands cleanly.",
            jumpTargetId: "peak",
          },
          {
            id: "peak",
            label: "Peak",
            startPct: 68,
            widthPct: 21,
            color: "#c9f34a",
            coachNote: "Confirm -6 dB premaster headroom before export.",
            jumpTargetId: "outro",
          },
          {
            id: "outro",
            label: "Outro",
            startPct: 89,
            widthPct: 11,
            color: "#8e2b18",
            coachNote: "Check clean drum loop tail for DJ mixing.",
            jumpTargetId: "intro",
          },
        ],
      };

      onImportProject(project);
      setStatusNote(`Imported "${project.title}" into your Projects list.`);
    } finally {
      setImportingId(null);
    }
  };

  return (
    <section className="studio-surface p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#fdfaf6]/8">
        <div className="flex items-start gap-3">
          <div className="h-9 w-9 rounded-[4px] bg-[#0c0907] border border-[#e8863c]/35 text-[#e8863c] flex items-center justify-center shrink-0">
            <FolderOpen size={17} />
          </div>
          <div>
            <p className="text-[10px] font-mono-tabular uppercase tracking-[0.12em] text-[#e8863c]">
              Read-Only Local Browser Scan
            </p>
            <h2 className="font-display text-lg font-bold text-[#fdfaf6]">
              Search projects on your computer
            </h2>
            <p className="text-xs text-[#9e8e80]">
              Pick any folder on your PC (FL Studio projects, Afro House packs, stems). Files stay on your device.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <input
            ref={folderInputRef}
            type="file"
            multiple
            {...({ webkitdirectory: "", directory: "" } as Record<string, string>)}
            className="hidden"
            onChange={(e) => {
              handleFolderSelected(e.target.files);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => folderInputRef.current?.click()}
            className="px-4 py-2 rounded-[4px] bg-[#e8863c] text-[#15110d] hover:bg-[#f0954e] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <FolderOpen size={14} />
            {entries.length > 0 ? "Choose another folder" : "Select folder on PC"}
          </button>
          {entries.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setEntries([]);
                setRootFolderName("");
                setQuery("");
                setTotalScanned(0);
                setStatusNote(null);
              }}
              aria-label="Clear scan results"
              className="h-8 w-8 rounded-[4px] bg-[#0c0907] border border-[#fdfaf6]/12 text-[#9e8e80] hover:text-[#fdfaf6] flex items-center justify-center cursor-pointer"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {statusNote && (
        <p className="text-xs font-mono-tabular text-[#c9f34a] bg-[#c9f34a]/10 border border-[#c9f34a]/25 rounded-[4px] px-3 py-2">
          {statusNote}
        </p>
      )}

      {entries.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9e8e80]" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Search inside "${rootFolderName}" by name, subfolder, or extension...`}
                className="w-full rounded-[4px] bg-[#0c0907] border border-[#fdfaf6]/12 pl-9 pr-3 py-2 text-xs text-[#fdfaf6] placeholder:text-[#9e8e80] focus:border-[#e8863c] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1 p-0.5 rounded-[4px] bg-[#0c0907] border border-[#fdfaf6]/8">
              {[
                { id: "all", label: `All (${entries.length})` },
                { id: "flp", label: `FLP (${counts.flp})` },
                { id: "audio", label: `Audio (${counts.audio})` },
                { id: "midi", label: `MIDI/FX (${counts.midi})` },
                { id: "archive", label: `ZIP (${counts.archive})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterCat(tab.id as typeof filterCat)}
                  className={`px-2.5 py-1 rounded-[3px] text-[10px] font-mono-tabular cursor-pointer ${
                    filterCat === tab.id
                      ? "bg-[#e8863c] text-[#15110d] font-bold"
                      : "text-[#9e8e80] hover:text-[#fdfaf6]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="max-h-[300px] overflow-y-auto divide-y divide-[#fdfaf6]/8 rounded-[4px] bg-[#0c0907] border border-[#fdfaf6]/8">
            {filtered.length === 0 ? (
              <p className="p-5 text-center text-xs text-[#9e8e80]">
                No scanned files match "{query}".
              </p>
            ) : (
              filtered.slice(0, 150).map((entry) => {
                const Icon =
                  entry.category === "flp"
                    ? FileMusic
                    : entry.category === "archive"
                    ? Archive
                    : FileAudio;
                const canImport = entry.category === "flp" || entry.category === "audio" || entry.category === "archive";
                return (
                  <div
                    key={entry.id}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-[#fdfaf6]/[0.03]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        size={14}
                        className={
                          entry.category === "flp"
                            ? "text-[#e8863c] shrink-0"
                            : entry.category === "audio"
                            ? "text-[#c9f34a] shrink-0"
                            : "text-[#9e8e80] shrink-0"
                        }
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#fdfaf6] truncate">{entry.name}</p>
                        <p className="text-[10.5px] font-mono-tabular text-[#9e8e80] truncate">
                          {entry.relativePath} · {formatSize(entry.size)}
                        </p>
                      </div>
                    </div>

                    {canImport && (
                      <button
                        type="button"
                        disabled={importingId === entry.id}
                        onClick={() => handleImport(entry)}
                        className="px-2.5 py-1 rounded-[4px] bg-[#271f19] border border-[#fdfaf6]/12 text-[10px] font-mono-tabular text-[#fdfaf6] hover:border-[#e8863c] hover:text-[#e8863c] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                      >
                        {importingId === entry.id ? (
                          <Loader2 size={11} className="animate-spin" />
                        ) : (
                          <Plus size={11} />
                        )}
                        Import
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
          {filtered.length > 150 && (
            <p className="text-[10.5px] font-mono-tabular text-[#9e8e80]">
              Showing first 150 of {filtered.length.toLocaleString()} matches (total scanned: {totalScanned.toLocaleString()}). Narrow your search to see specific tracks.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
