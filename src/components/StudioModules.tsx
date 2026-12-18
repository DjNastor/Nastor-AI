import { useEffect, useRef, useState } from "react";
import {
  CalendarDays,
  Plus,
  Trash2,
  Check,
  Sliders,
  Palette,
  Copy,
  Sparkles,
  Cable,
  FolderOpen,
  Cpu,
  ShieldCheck,
  Download,
  Upload,
  LogOut,
  LogIn,
  RefreshCw,
  AlertTriangle,
  Disc3,
  Power,
  Rocket,
} from "lucide-react";
import {
  AlbumItem,
  CalendarEvent,
  CoverPrompt,
  PresetItem,
  SoundProfile,
  StudioProject,
} from "../types/studio";
import { ConfirmRequest } from "./IntegrationsView";
import { PatcherLab } from "./PatcherLab";
import { ASSETS } from "../data/studioData";
import {
  BridgeHealthResponse,
  buildCalendarIcs,
  generateBridgeServerScript,
  generateStartBatchScript,
  generateStartupInstallerScript,
  pingLocalBridge,
  requestLaunchFlStudio,
  triggerTextDownload,
} from "../lib/flBridgeKit";

/* ============================================================================
 * 1. Production Calendar
 * ============================================================================ */
export function CalendarView({
  events,
  projects,
  albums,
  onAddEvent,
  onAdvanceStatus,
  onDeleteEvent,
  onAddAlbum,
  onDeleteAlbum,
  onUpdateAlbumStatus,
  onRequestConfirm,
  cloudSignedIn,
}: {
  events: CalendarEvent[];
  projects: StudioProject[];
  albums: AlbumItem[];
  onAddEvent: (ev: CalendarEvent) => void;
  onAdvanceStatus: (id: string) => void;
  onDeleteEvent: (id: string) => void;
  onAddAlbum: (album: AlbumItem) => void;
  onDeleteAlbum: (id: string) => void;
  onUpdateAlbumStatus: (id: string, status: AlbumItem["status"]) => void;
  onRequestConfirm: (req: ConfirmRequest) => void;
  cloudSignedIn: boolean;
}) {
  const [sectionTab, setSectionTab] = useState<"calendar" | "albums">("calendar");
  const [title, setTitle] = useState("");
  const [eventType, setEventType] = useState<CalendarEvent["eventType"]>("Session");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [time, setTime] = useState("19:00");
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const [notes, setNotes] = useState("");
  const [filterStatus, setFilterStatus] = useState<"All" | CalendarEvent["status"]>("All");

  // Album creation state
  const [albumTitle, setAlbumTitle] = useState("");
  const [albumCatalog, setAlbumCatalog] = useState(() => `LKL-${String(albums.length + 10).padStart(3, "0")}`);
  const [albumFormat, setAlbumFormat] = useState<AlbumItem["format"]>("Album");
  const [albumReleaseDate, setAlbumReleaseDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().slice(0, 10);
  });
  const [albumTracks, setAlbumTracks] = useState<string[]>(() => (projects[0] ? [projects[0].id] : []));
  const [albumNotes, setAlbumNotes] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 2600);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const proj = projects.find((p) => p.id === projectId);
    onAddEvent({
      id: `cal-${Date.now()}`,
      title: title.trim(),
      eventType,
      date,
      time,
      projectId: proj?.id,
      projectTitle: proj?.title,
      notes: notes.trim(),
      status: "Planned",
    });
    setTitle("");
    setNotes("");
    flash("Saved work calendar slot.");
  };

  const handleCreateAlbum = (e: React.FormEvent) => {
    e.preventDefault();
    if (!albumTitle.trim()) return;
    const item: AlbumItem = {
      id: `alb-${Date.now()}`,
      title: albumTitle.trim(),
      catalog: albumCatalog.trim() || `LKL-${albums.length + 1}`,
      format: albumFormat,
      releaseDate: albumReleaseDate,
      status: "Concept",
      trackIds: albumTracks,
      notes: albumNotes.trim(),
      createdAt: new Date().toISOString().slice(0, 10),
    };
    onAddAlbum(item);
    setAlbumTitle("");
    setAlbumNotes("");
    setAlbumCatalog(`LKL-${String(albums.length + 11).padStart(3, "0")}`);
    flash(`Created ${item.format} "${item.title}" (${item.catalog}).`);
  };

  const scheduleAlbumMilestones = (album: AlbumItem) => {
    const base = new Date(`${album.releaseDate}T12:00:00`);
    const offsetDate = (days: number) => {
      const d = new Date(base);
      d.setDate(d.getDate() + days);
      return d.toISOString().slice(0, 10);
    };
    const milestones: Array<{ label: string; type: CalendarEvent["eventType"]; days: number }> = [
      { label: `${album.title} — Recording Lock`, type: "Session", days: -28 },
      { label: `${album.title} — Mix Review`, type: "Mix", days: -14 },
      { label: `${album.title} — Master Handoff`, type: "Master", days: -7 },
      { label: `${album.title} (${album.catalog}) — Release Day`, type: "Release", days: 0 },
    ];
    milestones.forEach((m, idx) => {
      onAddEvent({
        id: `cal-${album.id}-${idx}-${Date.now()}`,
        title: m.label,
        eventType: m.type,
        date: offsetDate(m.days),
        time: m.type === "Release" ? "00:00" : "18:00",
        projectTitle: `${album.format} · ${album.catalog}`,
        notes: `${album.trackIds.length} linked track(s)`,
        status: "Planned",
      });
    });
    setSectionTab("calendar");
    flash(`Scheduled 4 release milestones for "${album.title}".`);
  };

  const handleSaveCalendarIcs = () => {
    const ics = buildCalendarIcs(events, albums);
    triggerTextDownload("nastor-work-album-calendar.ics", ics, "text/calendar;charset=utf-8");
    flash("Downloaded .ics calendar file for Windows / Google Calendar.");
  };

  const visible = events
    .filter((ev) => (filterStatus === "All" ? true : ev.status === filterStatus))
    .sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#f0ece1]/15 pb-4">
        <div>
          <p className="text-[10px] font-mono-tabular uppercase tracking-[0.14em] text-[#ff6b2b] mb-1">
            Work Calendar & Releases · {cloudSignedIn ? "Synced to Firestore" : "Saved locally"}
          </p>
          <h1 className="font-display text-3xl font-extrabold uppercase text-[#f0ece1] tracking-tight">
            Calendar & Albums
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center p-0.5 bg-black border border-[#f0ece1]/20">
            <button
              type="button"
              onClick={() => setSectionTab("calendar")}
              className={`px-3 py-1.5 text-[10px] font-mono-tabular uppercase tracking-wider cursor-pointer ${
                sectionTab === "calendar"
                  ? "bg-[#ff6b2b] text-[#0e0d0c] font-bold"
                  : "text-[#b8b1a5] hover:text-[#f0ece1]"
              }`}
            >
              Work Calendar ({events.length})
            </button>
            <button
              type="button"
              onClick={() => setSectionTab("albums")}
              className={`px-3 py-1.5 text-[10px] font-mono-tabular uppercase tracking-wider cursor-pointer ${
                sectionTab === "albums"
                  ? "bg-[#ff6b2b] text-[#0e0d0c] font-bold"
                  : "text-[#b8b1a5] hover:text-[#f0ece1]"
              }`}
            >
              Albums ({albums.length})
            </button>
          </div>
          <button
            type="button"
            onClick={handleSaveCalendarIcs}
            className="px-3 py-2 bg-[#0e0d0c] border border-[#f0ece1]/25 text-[10px] font-mono-tabular uppercase tracking-wider text-[#f0ece1] hover:border-[#ff6b2b] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download size={12} />
            Save .ics
          </button>
        </div>
      </div>

      {notice && (
        <div className="border border-[#d4ff32]/40 bg-[#d4ff32]/10 px-4 py-2 text-xs font-mono-tabular text-[#d4ff32]">
          {notice}
        </div>
      )}

      {sectionTab === "calendar" ? (
        <>
          <div className="flex items-center gap-1 p-1 bg-black border border-[#f0ece1]/15 w-fit">
            {(["All", "Planned", "In Progress", "Done"] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setFilterStatus(st)}
                className={`px-3 py-1.5 text-[10px] font-mono-tabular uppercase tracking-wider whitespace-nowrap cursor-pointer ${
                  filterStatus === st ? "bg-[#ff6b2b] text-[#0e0d0c] font-bold" : "text-[#b8b1a5] hover:text-[#f0ece1]"
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="studio-surface p-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-4 space-y-1">
              <label className="text-[10px] font-mono-tabular uppercase text-[#938b7f]">Session / milestone</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Mix vocals & check 52 Hz kick tail"
                className="w-full bg-black border border-[#f0ece1]/20 px-3 py-2 text-xs text-[#f0ece1] placeholder:text-[#938b7f] focus:border-[#ff6b2b] focus:outline-none"
              />
            </div>
            <div className="md:col-span-2 space-y-1">
              <label className="text-[10px] font-mono-tabular uppercase text-[#938b7f]">Type</label>
              <select
                value={eventType}
                onChange={(e) => setEventType(e.target.value as CalendarEvent["eventType"])}
                className="w-full bg-black border border-[#f0ece1]/20 px-2.5 py-2 text-xs text-[#f0ece1]"
              >
                <option>Session</option>
                <option>Mix</option>
                <option>Master</option>
                <option>Release</option>
                <option>Collab</option>
                <option>Task</option>
              </select>
            </div>
            <div className="md:col-span-2 space-y-1">
              <label className="text-[10px] font-mono-tabular uppercase text-[#938b7f]">Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full bg-black border border-[#f0ece1]/20 px-2.5 py-2 text-xs font-mono-tabular text-[#f0ece1]"
              />
            </div>
            <div className="md:col-span-2 space-y-1">
              <label className="text-[10px] font-mono-tabular uppercase text-[#938b7f]">Project</label>
              <select
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="w-full bg-black border border-[#f0ece1]/20 px-2.5 py-2 text-xs text-[#f0ece1]"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.title}</option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2">
              <button
                type="submit"
                className="w-full py-2 px-3 bg-[#ff6b2b] text-[#0e0d0c] hover:bg-[#ff7f45] text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus size={14} />
                Add slot
              </button>
            </div>
          </form>

          <div className="studio-surface divide-y divide-[#f0ece1]/12">
            {visible.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#938b7f]">
                No studio dates match this filter. Schedule a session above or add album milestones from the Albums tab.
              </div>
            ) : (
              visible.map((ev) => (
                <div key={ev.id} className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="h-9 w-9 bg-black border border-[#ff6b2b]/50 text-[#ff6b2b] flex items-center justify-center shrink-0">
                      <CalendarDays size={16} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] text-[#938b7f] font-mono-tabular uppercase">
                        {ev.date}{ev.time ? ` · ${ev.time}` : ""} · {ev.eventType}
                        {ev.projectTitle ? ` · ${ev.projectTitle}` : ""}
                      </p>
                      <h3 className={`text-sm font-semibold ${ev.status === "Done" ? "text-[#938b7f] line-through" : "text-[#f0ece1]"}`}>
                        {ev.title}
                      </h3>
                      {ev.notes && <p className="text-xs text-[#b8b1a5] mt-0.5">{ev.notes}</p>}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {ev.status !== "Done" ? (
                      <button
                        type="button"
                        onClick={() => onAdvanceStatus(ev.id)}
                        className="px-3 py-1.5 border border-[#f0ece1]/20 bg-[#0e0d0c] text-[10px] font-mono-tabular uppercase font-semibold text-[#f0ece1] hover:bg-[#ff6b2b] hover:border-[#ff6b2b] hover:text-[#0e0d0c] cursor-pointer"
                      >
                        {ev.status === "Planned" ? "Start" : "Mark Done"}
                      </button>
                    ) : (
                      <span className="text-[10px] font-mono-tabular uppercase text-[#d4ff32] inline-flex items-center gap-1 px-2">
                        <Check size={13} />
                        Done (locked)
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        onRequestConfirm({
                          title: "Delete calendar event?",
                          description: "Remove this production slot from your schedule?",
                          items: [`${ev.date} · ${ev.title}`],
                          confirmLabel: "Delete event",
                          destructive: true,
                          onConfirm: () => onDeleteEvent(ev.id),
                        })
                      }
                      aria-label={`Delete ${ev.title}`}
                      className="h-7 w-7 border border-[#f0ece1]/15 text-[#938b7f] hover:text-[#f0ece1] hover:bg-[#b83b24] flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
          <p className="text-[11px] text-[#938b7f]">
            Once a calendar milestone is marked Done, Firestore security rules lock its status permanently. Click <strong>Save .ics</strong> to save your full work and album schedule into Windows or Google Calendar.
          </p>
        </>
      ) : (
        <div className="space-y-5">
          <form onSubmit={handleCreateAlbum} className="studio-surface p-5 space-y-4">
            <div>
              <p className="text-[10px] font-mono-tabular uppercase tracking-[0.14em] text-[#ff6b2b]">
                Lukulu Recordings Release Planner
              </p>
              <h2 className="font-display text-lg font-bold uppercase text-[#f0ece1]">
                Create Album, EP or Single
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-4 space-y-1">
                <label className="text-[10px] font-mono-tabular uppercase text-[#938b7f]">Title</label>
                <input
                  required
                  type="text"
                  value={albumTitle}
                  onChange={(e) => setAlbumTitle(e.target.value)}
                  placeholder="e.g. Emakhosini Sessions Vol. 1"
                  className="w-full bg-black border border-[#f0ece1]/20 px-3 py-2 text-xs text-[#f0ece1]"
                />
              </div>
              <div className="md:col-span-2 space-y-1">
                <label className="text-[10px] font-mono-tabular uppercase text-[#938b7f]">Catalog</label>
                <input
                  type="text"
                  value={albumCatalog}
                  onChange={(e) => setAlbumCatalog(e.target.value)}
                  className="w-full bg-black border border-[#f0ece1]/20 px-3 py-2 text-xs font-mono-tabular text-[#f0ece1]"
                />
              </div>
              <div className="md:col-span-2 space-y-1">
                <label className="text-[10px] font-mono-tabular uppercase text-[#938b7f]">Format</label>
                <select
                  value={albumFormat}
                  onChange={(e) => setAlbumFormat(e.target.value as AlbumItem["format"])}
                  className="w-full bg-black border border-[#f0ece1]/20 px-2.5 py-2 text-xs text-[#f0ece1]"
                >
                  <option value="Album">Album</option>
                  <option value="EP">EP</option>
                  <option value="Single">Single</option>
                </select>
              </div>
              <div className="md:col-span-2 space-y-1">
                <label className="text-[10px] font-mono-tabular uppercase text-[#938b7f]">Release Date</label>
                <input
                  type="date"
                  value={albumReleaseDate}
                  onChange={(e) => setAlbumReleaseDate(e.target.value)}
                  className="w-full bg-black border border-[#f0ece1]/20 px-2.5 py-2 text-xs font-mono-tabular text-[#f0ece1]"
                />
              </div>
              <div className="md:col-span-2 flex items-end">
                <button
                  type="submit"
                  className="w-full py-2 px-3 bg-[#ff6b2b] text-[#0e0d0c] hover:bg-[#ff7f45] text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Disc3 size={14} />
                  Create
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-[10px] font-mono-tabular uppercase text-[#938b7f]">
                Link Studio Tracks ({albumTracks.length} selected)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {projects.map((p) => {
                  const selected = albumTracks.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() =>
                        setAlbumTracks((prev) =>
                          prev.includes(p.id) ? prev.filter((id) => id !== p.id) : [...prev, p.id]
                        )
                      }
                      className={`px-2.5 py-1 border text-[10px] font-mono-tabular cursor-pointer ${
                        selected
                          ? "bg-[#d4ff32] text-[#0e0d0c] border-[#d4ff32] font-bold"
                          : "bg-black text-[#b8b1a5] border-[#f0ece1]/20 hover:text-[#f0ece1]"
                      }`}
                    >
                      {p.title} ({p.bpm} BPM)
                    </button>
                  );
                })}
              </div>
            </div>

            <input
              type="text"
              value={albumNotes}
              onChange={(e) => setAlbumNotes(e.target.value)}
              placeholder="Release notes, distribution plan, cover art mood..."
              className="w-full bg-black border border-[#f0ece1]/20 px-3 py-2 text-xs text-[#f0ece1]"
            />
          </form>

          {albums.length === 0 ? (
            <div className="studio-surface p-8 text-center text-xs text-[#938b7f]">
              No albums created yet. Create an Album, EP, or Single above and schedule its milestones directly onto your work calendar.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {albums.map((alb) => (
                <article key={alb.id} className="studio-surface p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[10px] font-mono-tabular uppercase text-[#ff6b2b]">
                        {alb.format} · {alb.catalog} · Release {alb.releaseDate}
                      </p>
                      <h3 className="font-display text-lg font-bold uppercase text-[#f0ece1]">
                        {alb.title}
                      </h3>
                    </div>
                    <select
                      value={alb.status}
                      onChange={(e) => onUpdateAlbumStatus(alb.id, e.target.value as AlbumItem["status"])}
                      className="bg-black border border-[#f0ece1]/20 px-2 py-1 text-[10px] font-mono-tabular uppercase text-[#d4ff32]"
                    >
                      <option value="Concept">Concept</option>
                      <option value="Recording">Recording</option>
                      <option value="Mixing">Mixing</option>
                      <option value="Mastering">Mastering</option>
                      <option value="Released">Released</option>
                    </select>
                  </div>

                  <div className="text-[11px] text-[#b8b1a5] space-y-1">
                    <p className="font-mono-tabular text-[10px] uppercase text-[#938b7f]">
                      Tracklist ({alb.trackIds.length})
                    </p>
                    {alb.trackIds.length === 0 ? (
                      <p className="text-[#938b7f]">No tracks linked yet.</p>
                    ) : (
                      <ul className="space-y-0.5 font-mono-tabular text-[11px]">
                        {alb.trackIds.map((tid, idx) => {
                          const p = projects.find((item) => item.id === tid);
                          return (
                            <li key={tid}>
                              {String(idx + 1).padStart(2, "0")}. {p ? `${p.title} (${p.bpm} BPM · ${p.musicalKey})` : tid}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                    {alb.notes && <p className="pt-1 text-xs">{alb.notes}</p>}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#f0ece1]/12">
                    <button
                      type="button"
                      onClick={() => scheduleAlbumMilestones(alb)}
                      className="px-3 py-1.5 bg-[#ff6b2b] text-[#0e0d0c] hover:bg-[#ff7f45] text-[10px] font-mono-tabular uppercase font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <CalendarDays size={12} />
                      Add Milestones to Calendar
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onRequestConfirm({
                          title: "Delete album?",
                          description: "Remove this album from your planner? Scheduled calendar events remain intact.",
                          items: [`${alb.catalog} · ${alb.title}`],
                          confirmLabel: "Delete album",
                          destructive: true,
                          onConfirm: () => onDeleteAlbum(alb.id),
                        })
                      }
                      className="h-7 w-7 border border-[#f0ece1]/20 text-[#938b7f] hover:text-[#f0ece1] hover:bg-[#b83b24] flex items-center justify-center cursor-pointer"
                      aria-label={`Delete ${alb.title}`}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 2. Preset & Template Manager
 * ============================================================================ */
export function PresetsView({
  presets,
  onAddPreset,
  onLoadPreset,
  onOpenModal,
  onAskCopilot,
  cloudSignedIn,
}: {
  presets: PresetItem[];
  onAddPreset: (p: PresetItem) => void;
  onLoadPreset?: (p: PresetItem) => void;
  onOpenModal?: () => void;
  onAskCopilot: (prompt: string) => void;
  cloudSignedIn: boolean;
}) {
  const [category, setCategory] = useState<"All" | PresetItem["category"]>("All");
  const [search, setSearch] = useState("");
  const [name, setName] = useState("");
  const [newCat, setNewCat] = useState<PresetItem["category"]>("Mix Chain");
  const [targetPlugin, setTargetPlugin] = useState("FL Studio Parametric EQ 2");
  const [bpm, setBpm] = useState(120);
  const [musicalKey, setMusicalKey] = useState("A minor");
  const [notes, setNotes] = useState("");

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !targetPlugin.trim()) return;
    onAddPreset({
      id: `pre-${Date.now()}`,
      name: name.trim(),
      category: newCat,
      targetPlugin: targetPlugin.trim(),
      genre: "Afro House",
      musicalKey,
      bpm,
      notes: notes.trim(),
    });
    setName("");
    setNotes("");
  };

  const filtered = presets.filter((p) => {
    if (category !== "All" && p.category !== category) return false;
    if (search.trim() && !`${p.name} ${p.targetPlugin} ${p.notes ?? ""}`.toLowerCase().includes(search.toLowerCase())) {
      return false;
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#f0ece1]/15 pb-4">
        <div>
          <p className="text-[10px] font-mono-tabular uppercase tracking-[0.14em] text-[#ff6b2b] mb-1">
            Preset Vault · {cloudSignedIn ? "Synced to Firestore" : "Saved locally"}
          </p>
          <h1 className="font-display text-3xl font-extrabold uppercase text-[#f0ece1] tracking-tight">
            Presets & templates
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search presets or plugins..."
            className="w-full sm:w-60 bg-black border border-[#f0ece1]/20 px-3 py-2 text-xs text-[#f0ece1] placeholder:text-[#938b7f] focus:border-[#ff6b2b] focus:outline-none"
          />
          {onOpenModal && (
            <button
              type="button"
              onClick={onOpenModal}
              className="px-3.5 py-2 bg-[#ff6b2b] text-[#0e0d0c] hover:bg-[#ff7f45] text-[10px] font-mono-tabular uppercase font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Sliders size={13} />
              Routing & VST Modal
            </button>
          )}
        </div>
      </div>

      <form onSubmit={handleAdd} className="studio-surface rounded-none p-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
        <div className="md:col-span-3 space-y-1">
          <label className="text-[11px] text-[#938b7f]">Preset name</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Warm Afro Kick Bus"
            className="w-full bg-[#0e0d0c] border border-[#f0ece1]/12 rounded-none px-3 py-2 text-xs text-[#f0ece1]"
          />
        </div>
        <div className="md:col-span-2 space-y-1">
          <label className="text-[11px] text-[#938b7f]">Category</label>
          <select
            value={newCat}
            onChange={(e) => setNewCat(e.target.value as PresetItem["category"])}
            className="w-full bg-[#0e0d0c] border border-[#f0ece1]/12 rounded-none px-2.5 py-2 text-xs text-[#f0ece1]"
          >
            <option>Synth</option>
            <option>Drums</option>
            <option>Mix Chain</option>
            <option>Mastering</option>
            <option>Template</option>
            <option>Effect</option>
          </select>
        </div>
        <div className="md:col-span-3 space-y-1">
          <label className="text-[11px] text-[#938b7f]">Target plugin / DAW</label>
          <input
            type="text"
            required
            value={targetPlugin}
            onChange={(e) => setTargetPlugin(e.target.value)}
            className="w-full bg-[#0e0d0c] border border-[#f0ece1]/12 rounded-none px-3 py-2 text-xs text-[#f0ece1]"
          />
        </div>
        <div className="md:col-span-2 space-y-1">
          <label className="text-[11px] text-[#938b7f]">Key / BPM</label>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={musicalKey}
              onChange={(e) => setMusicalKey(e.target.value)}
              className="w-1/2 bg-[#0e0d0c] border border-[#f0ece1]/12 rounded-none px-2 py-2 text-xs text-[#f0ece1]"
            />
            <input
              type="number"
              value={bpm}
              onChange={(e) => setBpm(Number(e.target.value))}
              className="w-1/2 bg-[#0e0d0c] border border-[#f0ece1]/12 rounded-none px-2 py-2 text-xs font-mono-tabular text-[#f0ece1]"
            />
          </div>
        </div>
        <div className="md:col-span-2">
          <button
            type="submit"
            className="w-full py-2 px-3 rounded-none bg-[#ff6b2b] text-[#0e0d0c] hover:bg-[#ff7f45] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus size={14} />
            Save preset
          </button>
        </div>
        <div className="md:col-span-12">
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional chain settings or notes (e.g. HPF 32 Hz, subtle 1.5 dB dip at 240 Hz, soft tape glue)"
            className="w-full bg-[#0e0d0c] border border-[#f0ece1]/12 rounded-none px-3 py-2 text-xs text-[#f0ece1] placeholder:text-[#938b7f]"
          />
        </div>
      </form>

      <div className="flex flex-wrap items-center gap-1 p-1 rounded-none bg-[#0e0d0c] border border-[#f0ece1]/10 w-fit">
        {(["All", "Synth", "Drums", "Mix Chain", "Mastering", "Template", "Effect"] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`px-3 py-1.5 rounded-none text-xs font-medium whitespace-nowrap cursor-pointer ${
              category === cat ? "bg-[#ff6b2b] text-[#0e0d0c]" : "text-[#b8b1a5] hover:text-[#f0ece1]"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((p) => (
          <article key={p.id} className="studio-surface rounded-none p-5 flex flex-col justify-between gap-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs text-[#938b7f]">
                <span>{p.category}</span>
                <span className="font-mono-tabular">{p.bpm ?? 120} BPM · {p.musicalKey ?? "Any"}</span>
              </div>
              <h3 className="font-display text-lg font-semibold text-[#f0ece1]">{p.name}</h3>
              <p className="text-xs text-[#ff6b2b] inline-flex items-center gap-1.5">
                <Sliders size={12} />
                {p.targetPlugin}
              </p>
              {p.notes && <p className="text-xs text-[#b8b1a5] leading-relaxed pt-1">{p.notes}</p>}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#f0ece1]/12">
              {onLoadPreset && (
                <button
                  type="button"
                  onClick={() => onLoadPreset(p)}
                  className="px-2.5 py-1 bg-[#ff6b2b] text-[#0e0d0c] hover:bg-[#ff7f45] text-[10px] font-mono-tabular uppercase font-bold cursor-pointer"
                >
                  Load
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  onAskCopilot(
                    `Suggest exact starting parameters for my "${p.name}" preset on ${p.targetPlugin} (${p.category}, ${p.bpm} BPM, ${p.musicalKey}).`
                  )
                }
                className="text-xs font-medium text-[#f0ece1] hover:text-[#ff6b2b] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles size={13} />
                Dial in
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

/* ============================================================================
 * 3. Cover Art Prompt Studio
 * ============================================================================ */
export function CoverArtView({
  project,
  savedPrompts,
  onSavePrompt,
  onAskCopilot,
}: {
  project: StudioProject;
  savedPrompts: CoverPrompt[];
  onSavePrompt: (p: CoverPrompt) => void;
  onAskCopilot: (prompt: string) => void;
}) {
  const [format, setFormat] = useState("Vinyl Sleeve (1:1)");
  const [mood, setMood] = useState("Warm dusk over KwaZulu-Natal hills, deep analog shadow");
  const [palette, setPalette] = useState("Deep espresso, burnt ochre, terracotta, muted gold");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const builtPrompt = `Album cover art for "${project.title}" (${project.genre}, ${project.bpm} BPM) on Lukulu Recordings. Format: ${format}. Visual mood: ${mood}. Color palette: ${palette}. Subtle Zulu geometric textile grain, raw analog vinyl sleeve patina, minimal typography space, no clutter, no neon cyberpunk.`;

  const handleSave = () => {
    onSavePrompt({
      id: `cov-${Date.now()}`,
      title: `${project.title} — ${format}`,
      format,
      genre: project.genre,
      mood,
      palette,
      aspectRatio: format.includes("16:9") ? "16:9" : format.includes("9:16") ? "9:16" : "1:1",
      promptText: builtPrompt,
      projectTitle: project.title,
      createdAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    });
  };

  const copyText = (id: string, text: string) => {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs text-[#b8b1a5] mb-1">Visual direction · Lukulu Recordings palette</p>
        <h1 className="font-display text-3xl font-semibold text-[#f0ece1] tracking-tight">
          Cover art prompt studio
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-4 studio-surface rounded-none overflow-hidden flex flex-col">
          <img
            src={ASSETS.artistArt}
            alt="Lukulu Recordings visual mood reference"
            referrerPolicy="no-referrer"
            className="w-full h-56 lg:h-full object-cover"
          />
        </div>
        <section className="lg:col-span-8 studio-surface-warm rounded-none p-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="space-y-1">
            <label className="text-[11px] text-[#938b7f]">Format</label>
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value)}
              className="w-full bg-[#0e0d0c] border border-[#f0ece1]/12 rounded-none px-3 py-2 text-xs text-[#f0ece1]"
            >
              <option>Vinyl Sleeve (1:1)</option>
              <option>Streaming Single (1:1)</option>
              <option>YouTube Visualiser (16:9)</option>
              <option>Instagram Reel Cover (9:16)</option>
            </select>
          </div>
          <div className="space-y-1 md:col-span-2">
            <label className="text-[11px] text-[#938b7f]">Visual mood & story</label>
            <input
              type="text"
              value={mood}
              onChange={(e) => setMood(e.target.value)}
              className="w-full bg-[#0e0d0c] border border-[#f0ece1]/12 rounded-none px-3 py-2 text-xs text-[#f0ece1]"
            />
          </div>
          <div className="space-y-1 md:col-span-3">
            <label className="text-[11px] text-[#938b7f]">Color palette</label>
            <input
              type="text"
              value={palette}
              onChange={(e) => setPalette(e.target.value)}
              className="w-full bg-[#0e0d0c] border border-[#f0ece1]/12 rounded-none px-3 py-2 text-xs text-[#f0ece1]"
            />
          </div>
        </div>

        <div className="rounded-none bg-[#0e0d0c]/80 border border-[#f0ece1]/10 p-4 text-sm text-[#f0ece1] leading-relaxed">
          {builtPrompt}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleSave}
            className="px-4 py-2 rounded-none bg-[#ff6b2b] text-[#0e0d0c] hover:bg-[#ff7f45] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Palette size={14} />
            Save prompt
          </button>
          <button
            type="button"
            onClick={() => copyText("live", builtPrompt)}
            className="px-3.5 py-2 rounded-none bg-[#f0ece1]/10 text-[#f0ece1] hover:bg-[#f0ece1]/18 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            {copiedId === "live" ? <Check size={14} /> : <Copy size={14} />}
            {copiedId === "live" ? "Copied" : "Copy prompt"}
          </button>
          <button
            type="button"
            onClick={() => onAskCopilot(`Refine this cover art direction for "${project.title}": ${builtPrompt}`)}
            className="px-3.5 py-2 rounded-none bg-[#f0ece1]/8 text-[#b8b1a5] hover:text-[#f0ece1] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles size={14} />
            Critique in Copilot
          </button>
        </div>
      </section>
      </div>

      {savedPrompts.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {savedPrompts.map((cp) => (
            <article key={cp.id} className="studio-surface rounded-none p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] text-[#938b7f]">{cp.format} · {cp.createdAt}</p>
                  <h3 className="font-display text-base font-semibold text-[#f0ece1]">{cp.title}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => copyText(cp.id, cp.promptText)}
                  className="px-2.5 py-1 rounded bg-[#f0ece1]/10 text-xs text-[#f0ece1] hover:bg-[#ff6b2b] hover:text-[#0e0d0c] cursor-pointer"
                >
                  {copiedId === cp.id ? "Copied" : "Copy"}
                </button>
              </div>
              <p className="text-xs text-[#b8b1a5] leading-relaxed">{cp.promptText}</p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 4. FL Studio Bridge & FL Cloud Workflow Plan
 * ============================================================================ */
export function FLBridgeView({ onAskCopilot }: { onAskCopilot: (prompt: string) => void }) {
  const DEFAULT_FL_PATH = "D:\\Image-Line\\FL Studio";
  const DEFAULT_FL_EXE = "D:\\Image-Line\\FL Studio\\FL64.exe";
  const DEFAULT_SAMPLE_PATH = "G:\\AFRO HOUSE SAMPLE PACK";

  const [flFolderNote, setFlFolderNote] = useState(() => {
    try {
      const saved = localStorage.getItem("nastor_fl_folder_note");
      if (!saved || saved.includes("C:\\Users\\Nastor\\Documents")) return DEFAULT_FL_PATH;
      return saved;
    } catch {
      return DEFAULT_FL_PATH;
    }
  });
  const [flExePath, setFlExePath] = useState(() => {
    try {
      return localStorage.getItem("nastor_fl_exe_note") || DEFAULT_FL_EXE;
    } catch {
      return DEFAULT_FL_EXE;
    }
  });
  const [sampleFolderNote, setSampleFolderNote] = useState(() => {
    try {
      return localStorage.getItem("nastor_sample_folder_note") || DEFAULT_SAMPLE_PATH;
    } catch {
      return DEFAULT_SAMPLE_PATH;
    }
  });
  const [savedNotice, setSavedNotice] = useState(false);
  const [copiedKey, setCopiedKey] = useState<"fl" | "sample" | null>(null);
  const [bridgeStatus, setBridgeStatus] = useState<BridgeHealthResponse | null>(null);
  const [checkingBridge, setCheckingBridge] = useState(false);
  const [bridgeMsg, setBridgeMsg] = useState<string | null>(null);
  const [scanSummary, setScanSummary] = useState<{
    source: string;
    total: number;
    flp: number;
    wav: number;
    mp3: number;
    mid: number;
    fst: number;
    zip: number;
    preview: string[];
  } | null>(null);

  const flPickerRef = useRef<HTMLInputElement | null>(null);
  const samplePickerRef = useRef<HTMLInputElement | null>(null);

  const savePaths = () => {
    try {
      localStorage.setItem("nastor_fl_folder_note", flFolderNote.trim() || DEFAULT_FL_PATH);
      localStorage.setItem("nastor_fl_exe_note", flExePath.trim() || DEFAULT_FL_EXE);
      localStorage.setItem("nastor_sample_folder_note", sampleFolderNote.trim() || DEFAULT_SAMPLE_PATH);
    } catch {
      // ignore
    }
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleTestBridge = async () => {
    setCheckingBridge(true);
    setBridgeMsg(null);
    const res = await pingLocalBridge();
    setBridgeStatus(res);
    setCheckingBridge(false);
    if (res) {
      setBridgeMsg(`Connected to ${res.app} v${res.version} on 127.0.0.1:47200.`);
    } else {
      setBridgeMsg(
        "Local bridge not detected on 127.0.0.1:47200. Download the setup kit below and run start-nastor-bridge.bat on your PC."
      );
    }
  };

  const handleLaunchFl = async () => {
    setBridgeMsg(null);
    const res = await requestLaunchFlStudio();
    setBridgeMsg(res.message);
  };

  const copyPath = (key: "fl" | "sample", value: string) => {
    navigator.clipboard.writeText(value).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const handleFolderPick = (label: string, fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    let flp = 0;
    let wav = 0;
    let mp3 = 0;
    let mid = 0;
    let fst = 0;
    let zip = 0;
    const audioOrProject: string[] = [];

    for (const f of files) {
      const lower = f.name.toLowerCase();
      const rel = (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name;
      if (lower.endsWith(".flp")) {
        flp++;
        if (audioOrProject.length < 18) audioOrProject.push(rel);
      } else if (lower.endsWith(".wav") || lower.endsWith(".flac") || lower.endsWith(".aif") || lower.endsWith(".aiff")) {
        wav++;
        if (audioOrProject.length < 18) audioOrProject.push(rel);
      } else if (lower.endsWith(".mp3") || lower.endsWith(".m4a") || lower.endsWith(".ogg")) {
        mp3++;
        if (audioOrProject.length < 18) audioOrProject.push(rel);
      } else if (lower.endsWith(".mid") || lower.endsWith(".midi")) {
        mid++;
      } else if (lower.endsWith(".fst")) {
        fst++;
      } else if (lower.endsWith(".zip")) {
        zip++;
      }
    }

    setScanSummary({
      source: label,
      total: files.length,
      flp,
      wav,
      mp3,
      mid,
      fst,
      zip,
      preview: audioOrProject,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#f0ece1]/15 pb-4">
        <div>
          <p className="text-[10px] font-mono-tabular uppercase tracking-[0.14em] text-[#ff6b2b] mb-1">
            Permanent Windows Companion Setup · Non-destructive
          </p>
          <h1 className="font-display text-3xl font-extrabold uppercase text-[#f0ece1] tracking-tight">
            FL Studio Bridge & local folders
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleTestBridge}
            disabled={checkingBridge}
            className="px-3.5 py-2 bg-[#0e0d0c] border border-[#f0ece1]/25 text-[10px] font-mono-tabular uppercase tracking-wider text-[#f0ece1] hover:border-[#ff6b2b] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Power size={13} className={bridgeStatus ? "text-[#d4ff32]" : "text-[#ff6b2b]"} />
            {checkingBridge ? "Checking..." : "Test Local Bridge"}
          </button>
          <button
            type="button"
            onClick={handleLaunchFl}
            disabled={!bridgeStatus}
            className="px-4 py-2 bg-[#ff6b2b] text-[#0e0d0c] hover:bg-[#ff7f45] text-[10px] font-mono-tabular uppercase font-bold tracking-wider inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
          >
            <Rocket size={13} />
            Launch FL Studio
          </button>
        </div>
      </div>

      {/* Live Connection Status */}
      <section
        className={`p-5 border space-y-2 ${
          bridgeStatus
            ? "bg-[#d4ff32]/10 border-[#d4ff32]/50"
            : "studio-surface-warm border-[#ff6b2b]/45"
        }`}
      >
        <div className="flex items-start gap-3">
          <Cable
            size={18}
            className={bridgeStatus ? "text-[#d4ff32] shrink-0 mt-0.5" : "text-[#ff6b2b] shrink-0 mt-0.5"}
          />
          <div className="space-y-1">
            <h2 className="font-display text-base font-bold uppercase text-[#f0ece1]">
              {bridgeStatus
                ? "Local Bridge Connected (127.0.0.1:47200)"
                : "Local Bridge Not Detected — Install Companion Kit Once on Your PC"}
            </h2>
            <p className="text-xs text-[#b8b1a5] leading-relaxed">
              {bridgeMsg ||
                "A web browser cannot launch FL64.exe or watch D:\\ and G:\\ directly without a tiny local Windows helper. Download the 3-file bridge kit below and run the PowerShell startup installer once so it starts automatically every time Windows boots."}
            </p>
            {bridgeStatus && (
              <p className="text-[11px] font-mono-tabular text-[#d4ff32]">
                FL Executable: {bridgeStatus.flExeExists ? "Found" : "Missing"} ({bridgeStatus.flExe}) · Samples: {bridgeStatus.sampleExists ? "Found" : "Missing"}
              </p>
            )}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 studio-surface p-6 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FolderOpen size={17} className="text-[#ff6b2b]" />
              <h2 className="font-display text-lg font-bold uppercase text-[#f0ece1]">
                Saved Windows folder bookmarks
              </h2>
            </div>
            <button
              type="button"
              onClick={savePaths}
              className="px-4 py-1.5 bg-[#ff6b2b] text-[#0e0d0c] hover:bg-[#ff7f45] text-[10px] font-mono-tabular uppercase font-bold cursor-pointer whitespace-nowrap shrink-0"
            >
              {savedNotice ? "Saved" : "Save paths"}
            </button>
          </div>

          <div className="space-y-4">
            {/* FL Studio folder */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-mono-tabular uppercase text-[#b8b1a5]">
                FL Studio installation & projects folder
              </label>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={flFolderNote}
                  onChange={(e) => setFlFolderNote(e.target.value)}
                  className="flex-1 min-w-[200px] bg-black border border-[#f0ece1]/20 px-3 py-2 text-xs font-mono-tabular text-[#f0ece1]"
                />
                <button
                  type="button"
                  onClick={() => copyPath("fl", flFolderNote)}
                  className="px-3 py-2 bg-[#0e0d0c] border border-[#f0ece1]/20 text-[#f0ece1] hover:border-[#ff6b2b] text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  {copiedKey === "fl" ? <Check size={13} /> : <Copy size={13} />}
                  {copiedKey === "fl" ? "Copied" : "Copy"}
                </button>
                <button
                  type="button"
                  onClick={() => flPickerRef.current?.click()}
                  className="px-3 py-2 bg-[#0e0d0c] border border-[#ff6b2b]/50 text-[#ff6b2b] hover:bg-[#ff6b2b] hover:text-[#0e0d0c] text-[10px] font-mono-tabular uppercase font-bold cursor-pointer whitespace-nowrap shrink-0"
                >
                  Scan read-only
                </button>
                <input
                  ref={flPickerRef}
                  type="file"
                  multiple
                  {...({ webkitdirectory: "", directory: "" } as Record<string, string>)}
                  className="hidden"
                  onChange={(e) => {
                    handleFolderPick(flFolderNote || "FL Studio folder", e.target.files);
                    e.target.value = "";
                  }}
                />
              </div>
            </div>

            {/* FL Studio executable */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-mono-tabular uppercase text-[#b8b1a5]">
                FL Studio executable (used by Launch FL Studio)
              </label>
              <input
                type="text"
                value={flExePath}
                onChange={(e) => setFlExePath(e.target.value)}
                className="w-full bg-black border border-[#f0ece1]/20 px-3 py-2 text-xs font-mono-tabular text-[#f0ece1]"
              />
            </div>

            {/* Afro House Sample Pack folder */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-mono-tabular uppercase text-[#b8b1a5]">
                Afro House sample pack folder
              </label>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={sampleFolderNote}
                  onChange={(e) => setSampleFolderNote(e.target.value)}
                  className="flex-1 min-w-[200px] bg-black border border-[#f0ece1]/20 px-3 py-2 text-xs font-mono-tabular text-[#f0ece1]"
                />
                <button
                  type="button"
                  onClick={() => copyPath("sample", sampleFolderNote)}
                  className="px-3 py-2 bg-[#0e0d0c] border border-[#f0ece1]/20 text-[#f0ece1] hover:border-[#ff6b2b] text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  {copiedKey === "sample" ? <Check size={13} /> : <Copy size={13} />}
                  {copiedKey === "sample" ? "Copied" : "Copy"}
                </button>
                <button
                  type="button"
                  onClick={() => samplePickerRef.current?.click()}
                  className="px-3 py-2 bg-[#0e0d0c] border border-[#ff6b2b]/50 text-[#ff6b2b] hover:bg-[#ff6b2b] hover:text-[#0e0d0c] text-[10px] font-mono-tabular uppercase font-bold cursor-pointer whitespace-nowrap shrink-0"
                >
                  Scan read-only
                </button>
                <input
                  ref={samplePickerRef}
                  type="file"
                  multiple
                  {...({ webkitdirectory: "", directory: "" } as Record<string, string>)}
                  className="hidden"
                  onChange={(e) => {
                    handleFolderPick(sampleFolderNote || "Afro House Sample Pack", e.target.files);
                    e.target.value = "";
                  }}
                />
              </div>
            </div>
          </div>

          {scanSummary && (
            <div className="bg-black border border-[#d4ff32]/30 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#d4ff32] truncate">
                  Indexed locally: {scanSummary.source}
                </p>
                <span className="text-[11px] font-mono-tabular text-[#b8b1a5]">
                  {scanSummary.total.toLocaleString()} total files
                </span>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center font-mono-tabular">
                {[
                  { label: "FLP", value: scanSummary.flp },
                  { label: "WAV/FLAC", value: scanSummary.wav },
                  { label: "MP3/OGG", value: scanSummary.mp3 },
                  { label: "MIDI", value: scanSummary.mid },
                  { label: "FST", value: scanSummary.fst },
                  { label: "ZIP", value: scanSummary.zip },
                ].map((stat) => (
                  <div key={stat.label} className="bg-[#141311] border border-[#f0ece1]/12 py-2 px-1">
                    <p className="text-sm font-semibold text-[#f0ece1]">{stat.value}</p>
                    <p className="text-[10px] text-[#938b7f]">{stat.label}</p>
                  </div>
                ))}
              </div>
              {scanSummary.preview.length > 0 && (
                <ul className="max-h-36 overflow-y-auto text-[11px] font-mono-tabular text-[#b8b1a5] space-y-1 pt-1 border-t border-[#f0ece1]/10">
                  {scanSummary.preview.map((name, i) => (
                    <li key={i} className="truncate">· {name}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>

        {/* Downloadable Permanent Windows Bridge Kit */}
        <section className="lg:col-span-5 studio-surface p-6 space-y-4">
          <div>
            <p className="text-[10px] font-mono-tabular uppercase tracking-[0.14em] text-[#d4ff32]">
              Permanent PC Setup Kit
            </p>
            <h2 className="font-display text-lg font-bold uppercase text-[#f0ece1]">
              Auto-start bridge with Windows
            </h2>
          </div>

          <p className="text-xs text-[#b8b1a5] leading-relaxed">
            Save these 3 small files into one folder on your PC (for example <span className="font-mono-tabular text-[#f0ece1]">D:\NastorBridge\</span>). They use Node.js (zero extra packages) and stay bound strictly to <span className="font-mono-tabular text-[#f0ece1]">127.0.0.1:47200</span>.
          </p>

          <div className="space-y-2">
            <button
              type="button"
              onClick={() =>
                triggerTextDownload(
                  "nastor-bridge-server.mjs",
                  generateBridgeServerScript(flFolderNote, flExePath, sampleFolderNote),
                  "application/javascript;charset=utf-8"
                )
              }
              className="w-full px-3.5 py-2.5 bg-black border border-[#f0ece1]/25 hover:border-[#ff6b2b] text-xs font-mono-tabular text-[#f0ece1] flex items-center justify-between cursor-pointer"
            >
              <span>1. nastor-bridge-server.mjs</span>
              <Download size={13} className="text-[#ff6b2b]" />
            </button>
            <button
              type="button"
              onClick={() =>
                triggerTextDownload("start-nastor-bridge.bat", generateStartBatchScript())
              }
              className="w-full px-3.5 py-2.5 bg-black border border-[#f0ece1]/25 hover:border-[#ff6b2b] text-xs font-mono-tabular text-[#f0ece1] flex items-center justify-between cursor-pointer"
            >
              <span>2. start-nastor-bridge.bat</span>
              <Download size={13} className="text-[#ff6b2b]" />
            </button>
            <button
              type="button"
              onClick={() =>
                triggerTextDownload(
                  "install-permanent-bridge.ps1",
                  generateStartupInstallerScript()
                )
              }
              className="w-full px-3.5 py-2.5 bg-black border border-[#f0ece1]/25 hover:border-[#d4ff32] text-xs font-mono-tabular text-[#f0ece1] flex items-center justify-between cursor-pointer"
            >
              <span>3. install-permanent-bridge.ps1</span>
              <Download size={13} className="text-[#d4ff32]" />
            </button>
          </div>

          <ol className="text-[11px] text-[#b8b1a5] space-y-1.5 border-t border-[#f0ece1]/12 pt-3 list-decimal list-inside">
            <li>Put all 3 files in the same folder on Windows (requires Node.js 18+).</li>
            <li>Double-click <strong className="text-[#f0ece1]">start-nastor-bridge.bat</strong>, then click <strong className="text-[#f0ece1]">Test Local Bridge</strong> above.</li>
            <li>Right-click <strong className="text-[#f0ece1]">install-permanent-bridge.ps1</strong> &rarr; Run with PowerShell so it starts automatically at login.</li>
          </ol>

          <button
            type="button"
            onClick={() =>
              onAskCopilot(
                `Help me connect a Python MIDI Controller Script inside FL Studio with my local Nastor FL Bridge on 127.0.0.1:47200 using "${flFolderNote}" and "${sampleFolderNote}".`
              )
            }
            className="text-xs font-medium text-[#ff6b2b] hover:text-[#f0ece1] inline-flex items-center gap-1.5 cursor-pointer pt-1"
          >
            <Sparkles size={13} />
            Design FL MIDI script step
          </button>
        </section>
      </div>
    </div>
  );
}

/* ============================================================================
 * 5. Plugin Development Lab (JUCE 8 / HISE Safe Blueprint)
 * ============================================================================ */
export function PluginLabView({ onAskCopilot }: { onAskCopilot: (prompt: string) => void }) {
  const templates = [
    { name: "Lukulu Sub Tilt EQ", type: "EQ / Filter", framework: "JUCE 8 (C++ / CMake)", desc: "Clean 32 Hz high-pass with gentle 52 Hz kick-safe bell & warm top-shelf tilt." },
    { name: "3-Step Bus Glue", type: "Compressor", framework: "JUCE 8 (C++ / CMake)", desc: "Slow attack, auto-release drum bus compressor tuned for swung organic shakers." },
    { name: "Analog Tape Warmth", type: "Saturation", framework: "HISE / FAUST", desc: "Soft asymmetric waveshaping with dry/wet blend for log drums and rhodes." },
    { name: "True Peak Guard", type: "Limiter", framework: "JUCE 8 (C++ / CMake)", desc: "Oversampled look-ahead limiter targeting -1.0 dBTP for streaming club masters." },
    { name: "Mid-Side Pocket Width", type: "Stereo Imager", framework: "JUCE 8 (C++ / CMake)", desc: "Mono everything below 120 Hz while opening shaker air above 3.5 kHz." },
    { name: "KZN Dub Delay", type: "Delay / Reverb", framework: "HISE / C++", desc: "Tempo-synced dotted-eighth filtered delay with vocal ducking envelope." },
  ];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs text-[#ff6b2b] mb-1">Desktop build toolchain required (CMake / JUCE 8 / VST3 SDK)</p>
        <h1 className="font-display text-3xl font-semibold text-[#f0ece1] tracking-tight">
          Plugin development lab
        </h1>
      </div>

      <section className="studio-surface rounded-none p-5 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3 max-w-3xl">
          <Cpu size={18} className="text-[#ff6b2b] shrink-0 mt-0.5" />
          <p className="text-xs text-[#b8b1a5] leading-relaxed">
            Compiling native VST3 / AU plugins happens outside the browser using Visual Studio C++ + CMake + JUCE 8 (or HISE). Keep source files in isolated <span className="font-mono-tabular text-[#f0ece1]">src/</span> directories and compiled binaries inside <span className="font-mono-tabular text-[#f0ece1]">build/</span>. Use these blueprints to design DSP specs and parameter layouts with Nastor Copilot.
          </p>
        </div>
      </section>

      <PatcherLab onAskCopilot={onAskCopilot} />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {templates.map((t) => (
          <article key={t.name} className="studio-surface rounded-none p-5 flex flex-col justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-[11px] font-mono-tabular text-[#938b7f]">{t.type} · {t.framework}</p>
              <h3 className="font-display text-lg font-semibold text-[#f0ece1]">{t.name}</h3>
              <p className="text-xs text-[#b8b1a5] leading-relaxed">{t.desc}</p>
            </div>
            <button
              type="button"
              onClick={() =>
                onAskCopilot(
                  `Design a complete ${t.framework} plugin architecture spec for "${t.name}" (${t.type}): DSP signal flow, parameters with ranges, CPU safety notes, and CMake folder layout.`
                )
              }
              className="self-start text-xs font-medium text-[#ff6b2b] hover:text-[#f0ece1] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles size={13} />
              Generate DSP spec
            </button>
          </article>
        ))}
      </div>
    </div>
  );
}

/* ============================================================================
 * 6. Settings, Personal Sound Profile & Diagnostics
 * ============================================================================ */
export function SettingsView({
  profile,
  onSaveProfile,
  onDeleteProfile,
  onBuildBackupJson,
  onRestoreBackupJson,
  userEmail,
  onSignIn,
  onLogout,
  onRequestConfirm,
  cloudSignedIn,
}: {
  profile: SoundProfile;
  onSaveProfile: (p: SoundProfile) => Promise<void> | void;
  onDeleteProfile: () => Promise<void> | void;
  onBuildBackupJson: () => string;
  onRestoreBackupJson: (jsonText: string) => void;
  userEmail: string | null;
  onSignIn: () => void;
  onLogout: () => void;
  onRequestConfirm: (req: ConfirmRequest) => void;
  cloudSignedIn: boolean;
}) {
  const [draft, setDraft] = useState<SoundProfile>(profile);
  const [genresText, setGenresText] = useState(profile.preferredGenres.join(", "));
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [health, setHealth] = useState<{ ok: boolean; hasKey: boolean } | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);
  const importRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDraft(profile);
    setGenresText(profile.preferredGenres.join(", "));
  }, [profile]);

  const checkHealth = async () => {
    setHealthError(null);
    try {
      const res = await fetch("/api/health");
      const data = (await res.json()) as { ok: boolean; hasKey: boolean };
      setHealth(data);
    } catch {
      setHealthError("Could not reach local backend health endpoint.");
    }
  };

  useEffect(() => {
    checkHealth();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const next: SoundProfile = {
        ...draft,
        preferredGenres: genresText
          .split(",")
          .map((g) => g.trim())
          .filter(Boolean),
      };
      await onSaveProfile(next);
      setNotice(cloudSignedIn ? "Personal Sound Profile saved locally & synced to Firestore." : "Personal Sound Profile saved locally.");
    } finally {
      setSaving(false);
    }
  };

  const downloadBackup = () => {
    const json = onBuildBackupJson();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `nastor-studio-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs text-[#b8b1a5] mb-1">Preferences, memory & studio health</p>
        <h1 className="font-display text-3xl font-semibold text-[#f0ece1] tracking-tight">
          Settings & Personal Sound Profile
        </h1>
      </div>

      {/* Personal Sound Profile */}
      <form onSubmit={handleSave} className="studio-surface rounded-none p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#f0ece1]">
              Personal Sound Profile
            </h2>
            <p className="text-xs text-[#938b7f]">
              Inspect, edit, export, or clear the creative taste profile used to guide your sessions.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const blob = new Blob([JSON.stringify(draft, null, 2)], { type: "application/json" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = "nastor-sound-profile.json";
                a.click();
                URL.revokeObjectURL(url);
              }}
              className="px-3 py-1.5 rounded-none bg-[#f0ece1]/10 text-[#f0ece1] hover:bg-[#f0ece1]/18 text-xs font-medium cursor-pointer"
            >
              Export JSON
            </button>
            <button
              type="button"
              onClick={() =>
                onRequestConfirm({
                  title: "Clear Personal Sound Profile?",
                  description:
                    "This deletes your saved creative taste profile locally and in Firestore (if signed in). You can recreate it anytime.",
                  confirmLabel: "Clear profile",
                  destructive: true,
                  onConfirm: async () => {
                    await onDeleteProfile();
                    setNotice("Sound Profile cleared.");
                  },
                })
              }
              className="px-3 py-1.5 rounded-none bg-[#b83b24]/25 text-[#f0ece1] hover:bg-[#b83b24] text-xs font-medium cursor-pointer"
            >
              Delete
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-[11px] text-[#938b7f]">Producer name</label>
            <input
              type="text"
              value={draft.producerName}
              onChange={(e) => setDraft({ ...draft, producerName: e.target.value })}
              className="w-full bg-[#0e0d0c] border border-[#f0ece1]/12 rounded-none px-3 py-2 text-xs text-[#f0ece1]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] text-[#938b7f]">Preferred genres (comma-separated)</label>
            <input
              type="text"
              value={genresText}
              onChange={(e) => setGenresText(e.target.value)}
              className="w-full bg-[#0e0d0c] border border-[#f0ece1]/12 rounded-none px-3 py-2 text-xs text-[#f0ece1]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] text-[#938b7f]">Target BPM range</label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={60}
                max={200}
                value={draft.targetBpmMin}
                onChange={(e) => setDraft({ ...draft, targetBpmMin: Number(e.target.value) })}
                className="w-full bg-[#0e0d0c] border border-[#f0ece1]/12 rounded-none px-3 py-2 text-xs font-mono-tabular text-[#f0ece1]"
              />
              <span className="text-[#938b7f] text-xs">to</span>
              <input
                type="number"
                min={60}
                max={220}
                value={draft.targetBpmMax}
                onChange={(e) => setDraft({ ...draft, targetBpmMax: Number(e.target.value) })}
                className="w-full bg-[#0e0d0c] border border-[#f0ece1]/12 rounded-none px-3 py-2 text-xs font-mono-tabular text-[#f0ece1]"
              />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-[11px] text-[#938b7f]">Preferred musical keys</label>
            <input
              type="text"
              value={draft.preferredKeys}
              onChange={(e) => setDraft({ ...draft, preferredKeys: e.target.value })}
              className="w-full bg-[#0e0d0c] border border-[#f0ece1]/12 rounded-none px-3 py-2 text-xs text-[#f0ece1]"
            />
          </div>
          <div className="space-y-1 md:col-span-2">
            <label className="text-[11px] text-[#938b7f]">Signature instruments & textures</label>
            <input
              type="text"
              value={draft.signatureInstruments}
              onChange={(e) => setDraft({ ...draft, signatureInstruments: e.target.value })}
              className="w-full bg-[#0e0d0c] border border-[#f0ece1]/12 rounded-none px-3 py-2 text-xs text-[#f0ece1]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] text-[#938b7f]">Mixing preferences</label>
            <textarea
              rows={2}
              value={draft.mixingNotes}
              onChange={(e) => setDraft({ ...draft, mixingNotes: e.target.value })}
              className="w-full bg-[#0e0d0c] border border-[#f0ece1]/12 rounded-none px-3 py-2 text-xs text-[#f0ece1]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] text-[#938b7f]">Elements to avoid</label>
            <textarea
              rows={2}
              value={draft.avoidanceNotes}
              onChange={(e) => setDraft({ ...draft, avoidanceNotes: e.target.value })}
              className="w-full bg-[#0e0d0c] border border-[#f0ece1]/12 rounded-none px-3 py-2 text-xs text-[#f0ece1]"
            />
          </div>
        </div>

        {notice && (
          <p className="text-xs text-[#d4ff32] bg-[#d4ff32]/10 border border-[#d4ff32]/25 rounded-none px-3 py-2">
            {notice}
          </p>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-none bg-[#ff6b2b] text-[#0e0d0c] hover:bg-[#ff7f45] text-xs font-semibold cursor-pointer disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save sound profile"}
          </button>
        </div>
      </form>

      {/* Studio Theme Switcher */}
      <section className="studio-surface rounded-none p-6 space-y-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#f0ece1]">Studio theme</h2>
          <p className="text-xs text-[#938b7f]">
            Switch console accent palette. Saved automatically for your next session.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            { id: "heritage", name: "Industrial Hardware", desc: "Charcoal grid, #ff6b2b signal orange & lime peaks", swatch: "bg-[#ff6b2b]" },
            { id: "midnight", name: "Midnight Blue", desc: "Deep studio navy & crisp sky blue meters", swatch: "bg-[#38bdf8]" },
            { id: "neon", name: "Neon Purple", desc: "Late-night violet console & teal peaks", swatch: "bg-[#c084fc]" },
          ].map((th) => {
            const current =
              (typeof window !== "undefined" && localStorage.getItem("nastor_studio_theme")) || "heritage";
            const active = current === th.id;
            return (
              <button
                key={th.id}
                type="button"
                onClick={() => {
                  try {
                    localStorage.setItem("nastor_studio_theme", th.id);
                  } catch {
                    // ignore
                  }
                  if (th.id === "heritage") delete document.documentElement.dataset.theme;
                  else document.documentElement.dataset.theme = th.id;
                  setNotice(`Switched studio theme to ${th.name}.`);
                }}
                className={`rounded-none p-3.5 text-left border transition-colors cursor-pointer ${
                  active
                    ? "bg-[#f0ece1]/[0.08] border-[#ff6b2b]"
                    : "bg-[#0e0d0c]/75 border-[#f0ece1]/10 hover:border-[#f0ece1]/25"
                }`}
              >
                <div className="flex items-center gap-2 mb-1">
                  <span className={`h-3 w-3 rounded-none ${th.swatch}`} />
                  <span className="text-xs font-semibold text-[#f0ece1]">{th.name}</span>
                </div>
                <p className="text-[11px] text-[#938b7f] leading-snug">{th.desc}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Account, Backup & Diagnostics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-6 studio-surface rounded-none p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-[#f0ece1]">
            Account & local backup
          </h2>
          <div className="rounded-none bg-[#0e0d0c]/70 border border-[#f0ece1]/10 p-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-[#938b7f]">Google account</p>
              <p className="text-sm font-medium text-[#f0ece1] truncate">
                {userEmail ?? "Working offline locally"}
              </p>
            </div>
            {userEmail ? (
              <button
                type="button"
                onClick={onLogout}
                className="px-3 py-1.5 rounded-none bg-[#f0ece1]/10 text-[#f0ece1] hover:bg-[#b83b24] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut size={13} />
                Sign out
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="px-3 py-1.5 rounded-none bg-[#ff6b2b] text-[#0e0d0c] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <LogIn size={13} />
                Sign in
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={downloadBackup}
              className="px-3.5 py-2 rounded-none bg-[#f0ece1]/10 text-[#f0ece1] hover:bg-[#f0ece1]/18 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download size={14} />
              Export full backup (.json)
            </button>
            <button
              type="button"
              onClick={() => importRef.current?.click()}
              className="px-3.5 py-2 rounded-none bg-[#f0ece1]/10 text-[#f0ece1] hover:bg-[#f0ece1]/18 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Upload size={14} />
              Restore backup
            </button>
            <input
              ref={importRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const text = await file.text();
                onRestoreBackupJson(text);
                setNotice(`Restored backup from ${file.name}.`);
                e.target.value = "";
              }}
            />
          </div>
        </section>

        <section className="lg:col-span-6 studio-surface rounded-none p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-[#f0ece1]">
              Studio diagnostics
            </h2>
            <button
              type="button"
              onClick={checkHealth}
              className="h-7 w-7 rounded bg-[#f0ece1]/10 text-[#f0ece1] hover:bg-[#f0ece1]/18 flex items-center justify-center cursor-pointer"
              aria-label="Refresh diagnostics"
            >
              <RefreshCw size={13} />
            </button>
          </div>
          {healthError && (
            <p className="text-xs text-[#f0ece1] bg-[#b83b24]/25 border border-[#b83b24] rounded px-3 py-2 inline-flex items-center gap-2">
              <AlertTriangle size={14} />
              {healthError}
            </p>
          )}
          <div className="divide-y divide-[#f0ece1]/10 text-xs">
            <div className="py-2 flex items-center justify-between">
              <span className="text-[#b8b1a5]">Express API backend</span>
              <span className={health?.ok ? "text-[#d4ff32] font-mono-tabular" : "text-[#938b7f]"}>
                {health?.ok ? "Online" : "Checking..."}
              </span>
            </div>
            <div className="py-2 flex items-center justify-between">
              <span className="text-[#b8b1a5]">Gemini AI server key</span>
              <span className={health?.hasKey ? "text-[#d4ff32] font-mono-tabular" : "text-[#ff6b2b]"}>
                {health ? (health.hasKey ? "Configured" : "Missing") : "Checking..."}
              </span>
            </div>
            <div className="py-2 flex items-center justify-between">
              <span className="text-[#b8b1a5]">Firestore cloud sync</span>
              <span className={cloudSignedIn ? "text-[#d4ff32] font-mono-tabular" : "text-[#938b7f]"}>
                {cloudSignedIn ? "Connected (europe-west2)" : "Offline local mode"}
              </span>
            </div>
            <div className="py-2 flex items-center justify-between">
              <span className="text-[#b8b1a5]">Audio engine</span>
              <span className="text-[#d4ff32] font-mono-tabular inline-flex items-center gap-1">
                <ShieldCheck size={12} />
                Web Audio ready
              </span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
