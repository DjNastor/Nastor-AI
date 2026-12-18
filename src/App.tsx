import { useEffect, useRef, useState } from "react";
import {
  Home,
  SlidersHorizontal,
  FolderKanban,
  Library,
  Sparkles,
  PenLine,
  TerminalSquare,
  Headphones,
  Disc3,
  Search,
  Upload,
  ChevronRight,
  Menu,
  X,
  Check,
  Clock3,
  Activity,
  Download,
  Keyboard,
  Link2,
} from "lucide-react";
import {
  AuditResult,
  CopilotMessage,
  HandoffCheckItem,
  LyricDraft,
  NavView,
  PatternChannel,
  PromptRecipe,
  QueueJob,
  StemFader,
  StudioProject,
} from "./types/studio";
import {
  ASSETS,
  DEFAULT_PROJECTS,
  INITIAL_HANDOFF_CHECKLIST,
  INITIAL_JOBS,
  INITIAL_STEMS,
  LIBRARY_ITEMS,
  PATTERN_PRESETS,
  PROMPT_RECIPES,
  REFERENCE_TRACKS,
  computePatternStats,
} from "./data/studioData";
import { audioEngine } from "./lib/audioEngine";
import { BrandMark } from "./components/BrandMark";
import { WaveformConsole } from "./components/WaveformConsole";
import { PatternDesk } from "./components/PatternDesk";
import { CopilotPanel } from "./components/CopilotDrawer";
import { LibraryView, ProjectsView } from "./components/ProjectsAndLibrary";
import {
  LyricsView,
  MasteringView,
  PromptsView,
  ReferenceView,
} from "./components/CreativeToolsViews";
import { CommandPalette, ShortcutsModal } from "./components/Modals";
import ArtistConnections from "./components/ArtistConnections";

const STORAGE_KEY = "nastor_ai_studio_v1";

function loadStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(`${STORAGE_KEY}_${key}`);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function saveStored<T>(key: string, value: T) {
  try {
    localStorage.setItem(`${STORAGE_KEY}_${key}`, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

export default function App() {
  const [view, setView] = useState<NavView>("home");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  const [projects, setProjects] = useState<StudioProject[]>(() =>
    loadStored("projects", DEFAULT_PROJECTS)
  );
  const [activeProjectId, setActiveProjectId] = useState<string>(() =>
    loadStored("activeProjectId", DEFAULT_PROJECTS[0].id)
  );
  const [selectedSectionId, setSelectedSectionId] = useState("peak");

  const [jobs, setJobs] = useState<QueueJob[]>(INITIAL_JOBS);
  const [activeJobsOnly, setActiveJobsOnly] = useState(false);

  const [activePreset, setActivePreset] = useState<"Afro House" | "Afro-Tech" | "3-Step">(() =>
    loadStored("preset", "Afro House")
  );
  const [bpm, setBpm] = useState<number>(() => loadStored("bpm", 120));
  const [swing, setSwing] = useState<number>(() => loadStored("swing", 38));
  const [channels, setChannels] = useState<PatternChannel[]>(() =>
    loadStored("channels", PATTERN_PRESETS["Afro House"].channels)
  );
  const [activeSlot, setActiveSlot] = useState<"A" | "B">("A");

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [trackProgressPct, setTrackProgressPct] = useState(58);

  const [stems, setStems] = useState<StemFader[]>(() => loadStored("stems", INITIAL_STEMS));
  const [checklist, setChecklist] = useState<HandoffCheckItem[]>(() =>
    loadStored("checklist", INITIAL_HANDOFF_CHECKLIST)
  );
  const [lyricsDrafts, setLyricsDrafts] = useState<LyricDraft[]>(() =>
    loadStored("lyricsDrafts", [])
  );
  const [promptRecipes, setPromptRecipes] = useState<PromptRecipe[]>(() =>
    loadStored("promptRecipes", PROMPT_RECIPES)
  );
  const [messages, setMessages] = useState<CopilotMessage[]>(() =>
    loadStored("messages", [])
  );
  const [copilotLoading, setCopilotLoading] = useState(false);
  const [copilotError, setCopilotError] = useState<string | null>(null);

  const [auditResult, setAuditResult] = useState<AuditResult | null>(null);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);

  const activeProject = projects.find((p) => p.id === activeProjectId) ?? projects[0];
  const patternStats = computePatternStats(channels, bpm, swing);

  // Refs for live sequencer tick
  const seqStateRef = useRef({ bpm, swing, channels, activeSlot });
  useEffect(() => {
    seqStateRef.current = { bpm, swing, channels, activeSlot };
  }, [bpm, swing, channels, activeSlot]);

  // Persist workspace locally
  useEffect(() => {
    const cleanProjects = projects.map(({ audioObjectUrl: _, ...rest }) => rest);
    saveStored("projects", cleanProjects);
  }, [projects]);
  useEffect(() => saveStored("activeProjectId", activeProjectId), [activeProjectId]);
  useEffect(() => saveStored("preset", activePreset), [activePreset]);
  useEffect(() => saveStored("bpm", bpm), [bpm]);
  useEffect(() => saveStored("swing", swing), [swing]);
  useEffect(() => saveStored("channels", channels), [channels]);
  useEffect(() => saveStored("stems", stems), [stems]);
  useEffect(() => saveStored("checklist", checklist), [checklist]);
  useEffect(() => saveStored("lyricsDrafts", lyricsDrafts), [lyricsDrafts]);
  useEffect(() => saveStored("promptRecipes", promptRecipes), [promptRecipes]);
  useEffect(() => saveStored("messages", messages), [messages]);

  // Advance track playhead while playing
  useEffect(() => {
    if (!isPlaying) return;
    const id = window.setInterval(() => {
      setTrackProgressPct((prev) => (prev >= 100 ? 0 : Number((prev + 0.32).toFixed(2))));
    }, 250);
    return () => window.clearInterval(id);
  }, [isPlaying]);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      audioEngine.stopSequencer();
    };
  }, []);

  const togglePlay = () => {
    if (isPlaying) {
      audioEngine.stopSequencer();
      setIsPlaying(false);
    } else {
      setIsPlaying(true);
      audioEngine.startSequencer(() => seqStateRef.current, setCurrentStep);
    }
  };

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const typing = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
        return;
      }
      if (e.key === "Escape") {
        setPaletteOpen(false);
        setShortcutsOpen(false);
        setCopilotOpen(false);
        setMobileNavOpen(false);
        return;
      }
      if (typing) return;
      if (e.key === "?") {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
      } else if (e.code === "Space") {
        e.preventDefault();
        togglePlay();
      } else if (e.key === "1") setView("home");
      else if (e.key === "2") setView("studio");
      else if (e.key === "3") setView("projects");
      else if (e.key === "4") setView("library");
      else if (e.key === "5") setView("assistant");
      else if (e.key === "6") setView("connections");
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const handleApplyPreset = (preset: "Afro House" | "Afro-Tech" | "3-Step") => {
    const config = PATTERN_PRESETS[preset];
    setActivePreset(preset);
    setBpm(config.bpm);
    setSwing(config.swing);
    setChannels(
      config.channels.map((c) => ({
        ...c,
        stepsA: [...c.stepsA],
        stepsB: [...c.stepsB],
      }))
    );
  };

  const handleSendCopilot = async (text: string) => {
    const userMsg: CopilotMessage = {
      id: `m-${Date.now()}`,
      role: "user",
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setCopilotLoading(true);
    setCopilotError(null);

    try {
      const res = await fetch("/api/copilot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: nextHistory.map((m) => ({ role: m.role, text: m.text })),
          context: {
            title: activeProject.title,
            genre: activeProject.genre,
            bpm,
            musicalKey: activeProject.musicalKey,
            length: activeProject.length,
            goal: activeProject.goal,
            selectedSection:
              activeProject.sections.find((s) => s.id === selectedSectionId)?.label ?? "Peak",
            grooveScore: patternStats.grooveScore,
            spacePercent: patternStats.spacePercent,
            swing,
            ghostCount: patternStats.ghostCount,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not reach Nastor Copilot.");
      setMessages((prev) => [
        ...prev,
        {
          id: `m-${Date.now() + 1}`,
          role: "assistant",
          text: data.reply,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ]);
    } catch (err) {
      setCopilotError(err instanceof Error ? err.message : "Failed to reach Copilot.");
    } finally {
      setCopilotLoading(false);
    }
  };

  const askCopilotWithPrompt = (prompt: string) => {
    if (view !== "assistant") setCopilotOpen(true);
    handleSendCopilot(prompt);
  };

  const handleRunAudit = async (payload: {
    assetName: string;
    assetType: string;
    durationSec?: number;
    peakDb?: number;
    notes?: string;
  }): Promise<AuditResult | null> => {
    setAuditLoading(true);
    setAuditError(null);
    try {
      const res = await fetch("/api/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...payload,
          context: {
            title: activeProject.title,
            genre: activeProject.genre,
            bpm,
            musicalKey: activeProject.musicalKey,
            grooveScore: patternStats.grooveScore,
            spacePercent: patternStats.spacePercent,
            swing,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Audit failed.");
      setAuditResult(data as AuditResult);
      setJobs((prev) => [
        {
          id: `j-${Date.now()}`,
          title: `${payload.assetName} audit`,
          subtitle: "Session check & stem grouping plan",
          status: "done",
        },
        ...prev.slice(0, 4),
      ]);
      return data as AuditResult;
    } catch (err) {
      setAuditError(err instanceof Error ? err.message : "Failed to audit session.");
      return null;
    } finally {
      setAuditLoading(false);
    }
  };

  const primaryNav: Array<{ id: NavView; label: string; icon: typeof Home }> = [
    { id: "home", label: "Home", icon: Home },
    { id: "studio", label: "Studio", icon: SlidersHorizontal },
    { id: "projects", label: "Projects", icon: FolderKanban },
    { id: "library", label: "Library", icon: Library },
  ];

  const productionNav: Array<{ id: NavView; label: string; icon: typeof Home }> = [
    { id: "assistant", label: "AI Assistant", icon: Sparkles },
    { id: "lyrics", label: "Lyrics", icon: PenLine },
    { id: "prompts", label: "Prompts", icon: TerminalSquare },
    { id: "reference", label: "Reference", icon: Headphones },
    { id: "mastering", label: "Mastering", icon: Disc3 },
    { id: "connections", label: "Artist & Platform Connections", icon: Link2 },
  ];

  const visibleJobs = activeJobsOnly ? jobs.filter((j) => j.status !== "done") : jobs;
  const viewTitle =
    [...primaryNav, ...productionNav].find((n) => n.id === view)?.label ?? "Control room";

  const sidebarContent = (
    <div className="flex flex-col h-full p-4 gap-6">
      <div className="flex items-center justify-between gap-2 px-1">
        <button
          type="button"
          onClick={() => {
            setView("home");
            setMobileNavOpen(false);
          }}
          className="cursor-pointer"
        >
          <BrandMark />
        </button>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Close navigation"
          className="lg:hidden text-[#c3b5a4] hover:text-[#f4eae0] p-1 cursor-pointer"
        >
          <X size={18} />
        </button>
      </div>

      <nav className="space-y-6 flex-1 overflow-y-auto" aria-label="Studio navigation">
        <div className="space-y-1">
          {primaryNav.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setView(item.id);
                  setMobileNavOpen(false);
                }}
                aria-current={active ? "page" : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? "bg-[#e8863c]/16 text-[#f4eae0]"
                    : "text-[#c3b5a4] hover:text-[#f4eae0] hover:bg-[#f4eae0]/[0.05]"
                }`}
              >
                <Icon size={17} className={active ? "text-[#e8863c]" : "text-[#938574]"} />
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="space-y-1">
          <p className="px-3 text-[11px] font-medium text-[#938574] mb-2">Production</p>
          {productionNav.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setView(item.id);
                  setMobileNavOpen(false);
                }}
                aria-current={active ? "page" : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? "bg-[#e8863c]/16 text-[#f4eae0]"
                    : "text-[#c3b5a4] hover:text-[#f4eae0] hover:bg-[#f4eae0]/[0.05]"
                }`}
              >
                <Icon size={17} className={active ? "text-[#e8863c]" : "text-[#938574]"} />
                {item.label}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Bottom Shortcuts & Producer Profile */}
      <div className="space-y-3 pt-4 border-t border-[#f4eae0]/10">
        <button
          type="button"
          onClick={() => setShortcutsOpen(true)}
          className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs text-[#c3b5a4] hover:text-[#f4eae0] hover:bg-[#f4eae0]/[0.05] cursor-pointer"
        >
          <span className="inline-flex items-center gap-2">
            <Keyboard size={14} className="text-[#938574]" />
            Shortcuts
          </span>
          <kbd className="font-mono-tabular text-[10px] px-1.5 py-0.5 rounded bg-[#f4eae0]/8 text-[#c3b5a4]">
            ?
          </kbd>
        </button>

        <div className="flex items-center gap-3 px-2 pt-1">
          <div className="h-9 w-9 rounded-full overflow-hidden border border-[#c87a32]/40 bg-[#221a15] shrink-0">
            <img
              src={ASSETS.avatar}
              alt="DJ Nastor portrait"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-[#f4eae0] truncate">DJ Nastor</p>
            <p className="text-[11px] text-[#938574] truncate">Lukulu · Ladysmith, ZA</p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[244px] shrink-0 studio-rail sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-black/70 backdrop-blur-sm flex"
          onClick={() => setMobileNavOpen(false)}
        >
          <aside
            className="w-[260px] h-full studio-rail"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumb — Search — Primary Action */}
        <header className="studio-header sticky top-0 z-30 h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden h-9 w-9 rounded-lg text-[#c3b5a4] hover:text-[#f4eae0] hover:bg-[#f4eae0]/8 flex items-center justify-center shrink-0 cursor-pointer"
            >
              <Menu size={19} />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-[#938574] whitespace-nowrap shrink-0">{viewTitle}</span>
              <span className="text-[#938574]/60" aria-hidden="true">/</span>
              <span className="font-display font-semibold text-[#f4eae0] truncate">
                {activeProject.title}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#f4eae0]/[0.06] border border-[#f4eae0]/10 text-xs text-[#c3b5a4] hover:text-[#f4eae0] hover:border-[#f4eae0]/20 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Search size={13} />
              <span>Search tools</span>
              <kbd className="font-mono-tabular text-[10px] text-[#938574] ml-1">Ctrl K</kbd>
            </button>

            <button
              type="button"
              onClick={() => setView("mastering")}
              className="px-4 py-2 rounded-lg bg-[#e8863c] text-[#120d0a] hover:bg-[#f0964f] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <Download size={13} />
              Export
            </button>
          </div>
        </header>

        {/* Main Viewport Content */}
        <main className="flex-1 w-full max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 space-y-6">
          {view === "home" && (
            <>
              {/* Hero Split: Control Room Banner + Current Project Card */}
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                <div className="lg:col-span-8 relative rounded-xl overflow-hidden border border-[#c87a32]/25 min-h-[260px] flex items-end">
                  <img
                    src={ASSETS.studioBanner}
                    alt="Lukulu Recordings analog control room at dusk"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#120d0a] via-[#120d0a]/75 to-[#120d0a]/25" />
                  <div className="relative z-10 p-6 sm:p-8 max-w-2xl space-y-4">
                    <div className="space-y-2">
                      <p className="text-xs font-medium text-[#e8863c]">
                        Start here · Ladysmith Control Room
                      </p>
                      <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#f4eae0] tracking-tight leading-tight">
                        One clear next move.
                      </h1>
                      <p className="text-sm sm:text-[15px] text-[#c3b5a4] leading-relaxed max-w-xl">
                        Upload the source, choose the mission, get producer decisions grounded in Afro House, Afro-Tech & 3-Step craft, then export the right versions.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => setView("projects")}
                        className="px-5 py-2.5 rounded-lg bg-[#e8863c] text-[#120d0a] hover:bg-[#f0964f] text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                      >
                        Start project
                      </button>
                      <button
                        type="button"
                        onClick={() => setCopilotOpen(true)}
                        className="px-5 py-2.5 rounded-lg bg-[#f4eae0]/12 backdrop-blur-sm border border-[#f4eae0]/20 text-[#f4eae0] hover:bg-[#f4eae0]/20 text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                      >
                        <Sparkles size={15} />
                        Ask Copilot
                      </button>
                    </div>
                  </div>
                </div>

                {/* Current Project Card */}
                <aside
                  className="lg:col-span-4 studio-surface-warm rounded-xl p-6 flex flex-col justify-between gap-5"
                  aria-label="Current project"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs text-[#938574] mb-1">Current project</p>
                      <h2 className="font-display text-2xl font-semibold text-[#f4eae0] truncate">
                        {activeProject.title}
                      </h2>
                      <p className="text-xs text-[#c3b5a4] mt-0.5">{activeProject.genre}</p>
                    </div>
                    {activeProject.coverUrl && (
                      <img
                        src={activeProject.coverUrl}
                        alt={`${activeProject.title} cover`}
                        referrerPolicy="no-referrer"
                        className="h-14 w-14 rounded-lg object-cover border border-[#c87a32]/30 shrink-0"
                      />
                    )}
                  </div>

                  <dl className="grid grid-cols-3 gap-3 py-4 border-y border-[#f4eae0]/10">
                    <div>
                      <dt className="text-[11px] text-[#938574]">BPM</dt>
                      <dd className="font-mono-tabular text-base font-semibold text-[#f4eae0]">
                        {bpm}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-[#938574]">Key</dt>
                      <dd className="font-mono-tabular text-sm font-medium text-[#f4eae0]">
                        {activeProject.musicalKey}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-[#938574]">Goal</dt>
                      <dd className="text-xs font-medium text-[#e8863c] leading-snug">
                        {activeProject.goal}
                      </dd>
                    </div>
                  </dl>

                  <button
                    type="button"
                    onClick={() => setView("mastering")}
                    className="w-full flex items-center justify-between text-sm font-medium text-[#f4eae0] hover:text-[#e8863c] transition-colors cursor-pointer"
                  >
                    <span>Open export options</span>
                    <ChevronRight size={16} />
                  </button>
                </aside>
              </section>

              {/* Three Quick-Start Cards */}
              <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[
                  {
                    icon: Upload,
                    title: "Upload source",
                    desc: "Start with an MP3, WAV, FLP package, stems or remix reference.",
                    onClick: () => setView("projects"),
                  },
                  {
                    icon: Headphones,
                    title: "Reference music",
                    desc: "Compare the track with your local crate, Traxsource, Beatport and Splice ideas.",
                    onClick: () => setView("reference"),
                  },
                  {
                    icon: Sparkles,
                    title: "Ask Copilot",
                    desc: "Get the next production decision without opening every tool.",
                    onClick: () => setCopilotOpen(true),
                  },
                ].map((card) => {
                  const Icon = card.icon;
                  return (
                    <button
                      key={card.title}
                      type="button"
                      onClick={card.onClick}
                      className="studio-surface rounded-xl p-5 text-left flex items-start gap-4 hover:border-[#e8863c]/55 transition-colors cursor-pointer group"
                    >
                      <div className="h-10 w-10 rounded-lg bg-[#e8863c]/12 text-[#e8863c] flex items-center justify-center shrink-0">
                        <Icon size={18} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-display text-base font-semibold text-[#f4eae0] group-hover:text-[#e8863c] transition-colors">
                            {card.title}
                          </h3>
                          <ChevronRight size={15} className="text-[#938574] shrink-0" />
                        </div>
                        <p className="text-xs text-[#c3b5a4] leading-relaxed mt-1">
                          {card.desc}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </section>

              {/* Queue */}
              <section className="studio-surface rounded-xl p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs text-[#938574]">Queue</p>
                    <h2 className="font-display text-xl font-semibold text-[#f4eae0]">
                      Recent jobs
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveJobsOnly((v) => !v)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                      activeJobsOnly
                        ? "bg-[#e8863c] text-[#120d0a]"
                        : "bg-[#f4eae0]/8 text-[#c3b5a4] hover:text-[#f4eae0]"
                    }`}
                  >
                    {activeJobsOnly ? "Showing active" : "Filter active"}
                  </button>
                </div>

                <div className="divide-y divide-[#f4eae0]/10">
                  {visibleJobs.map((job) => (
                    <div key={job.id} className="py-3 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <span
                          className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                            job.status === "live"
                              ? "bg-[#c9f34a]/15 text-[#c9f34a]"
                              : job.status === "done"
                              ? "bg-[#e8863c]/15 text-[#e8863c]"
                              : "bg-[#f4eae0]/8 text-[#938574]"
                          }`}
                        >
                          {job.status === "live" ? (
                            <Activity size={15} />
                          ) : job.status === "done" ? (
                            <Check size={15} />
                          ) : (
                            <Clock3 size={15} />
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#f4eae0] truncate">{job.title}</p>
                          <p className="text-xs text-[#938574] truncate">{job.subtitle}</p>
                        </div>
                      </div>
                      <span
                        className={`text-xs font-mono-tabular shrink-0 ${
                          job.status === "live"
                            ? "text-[#c9f34a]"
                            : job.status === "done"
                            ? "text-[#e8863c]"
                            : "text-[#938574]"
                        }`}
                      >
                        {job.status === "live" ? "Live" : job.status === "done" ? "Done" : "Wait"}
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              {/* Waveform & Phase Console */}
              <WaveformConsole
                project={{ ...activeProject, bpm }}
                selectedSectionId={selectedSectionId}
                onSelectSection={setSelectedSectionId}
                isPlaying={isPlaying}
                onTogglePlay={togglePlay}
                progressPct={trackProgressPct}
                onSeekPct={setTrackProgressPct}
                grooveScore={patternStats.grooveScore}
                onAskCopilot={askCopilotWithPrompt}
              />

              {/* Interactive Pattern Desk */}
              <PatternDesk
                bpm={bpm}
                onChangeBpm={setBpm}
                swing={swing}
                onChangeSwing={setSwing}
                channels={channels}
                onChangeChannels={setChannels}
                activeSlot={activeSlot}
                onChangeSlot={setActiveSlot}
                isPlaying={isPlaying}
                currentStep={currentStep}
                onTogglePlay={togglePlay}
                activePreset={activePreset}
                onApplyPreset={handleApplyPreset}
                onReset={() => handleApplyPreset(activePreset)}
                onAskCopilot={askCopilotWithPrompt}
              />
            </>
          )}

          {view === "studio" && (
            <div className="space-y-6">
              <div>
                <p className="text-xs text-[#c3b5a4] mb-1">Studio desk · Real-time Web Audio</p>
                <h1 className="font-display text-3xl font-semibold text-[#f4eae0] tracking-tight">
                  Arrangement & pattern console
                </h1>
              </div>

              <WaveformConsole
                project={{ ...activeProject, bpm }}
                selectedSectionId={selectedSectionId}
                onSelectSection={setSelectedSectionId}
                isPlaying={isPlaying}
                onTogglePlay={togglePlay}
                progressPct={trackProgressPct}
                onSeekPct={setTrackProgressPct}
                grooveScore={patternStats.grooveScore}
                onAskCopilot={askCopilotWithPrompt}
              />

              <PatternDesk
                bpm={bpm}
                onChangeBpm={setBpm}
                swing={swing}
                onChangeSwing={setSwing}
                channels={channels}
                onChangeChannels={setChannels}
                activeSlot={activeSlot}
                onChangeSlot={setActiveSlot}
                isPlaying={isPlaying}
                currentStep={currentStep}
                onTogglePlay={togglePlay}
                activePreset={activePreset}
                onApplyPreset={handleApplyPreset}
                onReset={() => handleApplyPreset(activePreset)}
                onAskCopilot={askCopilotWithPrompt}
              />
            </div>
          )}

          {view === "projects" && (
            <ProjectsView
              projects={projects}
              activeProjectId={activeProjectId}
              onSelectProject={(id) => {
                setActiveProjectId(id);
                const found = projects.find((p) => p.id === id);
                if (found) setBpm(found.bpm);
              }}
              onAddProject={(proj) => setProjects((prev) => [proj, ...prev])}
              onDeleteProject={(id) => {
                setProjects((prev) => {
                  const next = prev.filter((p) => p.id !== id);
                  if (activeProjectId === id && next[0]) setActiveProjectId(next[0].id);
                  return next;
                });
              }}
              onRunAudit={handleRunAudit}
              auditLoading={auditLoading}
              auditError={auditError}
              auditResult={auditResult}
              onOpenStudio={() => setView("studio")}
            />
          )}

          {view === "library" && (
            <LibraryView items={LIBRARY_ITEMS} onAskCopilot={askCopilotWithPrompt} />
          )}

          {view === "assistant" && (
            <CopilotPanel
              project={{ ...activeProject, bpm }}
              messages={messages}
              loading={copilotLoading}
              error={copilotError}
              onSend={handleSendCopilot}
              onClear={() => setMessages([])}
              fullPage
            />
          )}

          {view === "lyrics" && (
            <LyricsView
              project={{ ...activeProject, bpm }}
              drafts={lyricsDrafts}
              onSaveDraft={(d) => setLyricsDrafts((prev) => [d, ...prev])}
              onDeleteDraft={(id) => setLyricsDrafts((prev) => prev.filter((d) => d.id !== id))}
            />
          )}

          {view === "prompts" && (
            <PromptsView
              project={{ ...activeProject, bpm }}
              recipes={promptRecipes}
              onAddRecipe={(r) => setPromptRecipes((prev) => [r, ...prev])}
              onSendToCopilot={askCopilotWithPrompt}
            />
          )}

          {view === "reference" && (
            <ReferenceView
              project={{ ...activeProject, bpm }}
              references={REFERENCE_TRACKS}
              grooveScore={patternStats.grooveScore}
              spacePercent={patternStats.spacePercent}
              onAskCopilot={askCopilotWithPrompt}
            />
          )}

          {view === "mastering" && (
            <MasteringView
              project={{ ...activeProject, bpm }}
              stems={stems}
              onChangeStems={setStems}
              checklist={checklist}
              onToggleCheck={(id) =>
                setChecklist((prev) =>
                  prev.map((c) => (c.id === id ? { ...c, done: !c.done } : c))
                )
              }
              channels={channels}
              bpm={bpm}
              swing={swing}
              activeSlot={activeSlot}
            />
          )}

          {view === "connections" && <ArtistConnections />}

          <footer className="pt-8 pb-4 border-t border-[#f4eae0]/10 flex flex-wrap items-center justify-between gap-3 text-xs text-[#938574]">
            <span>Nastor AI Studio · Lukulu Recordings · Ladysmith, South Africa</span>
            <span>Afro House · Afro-Tech · 3-Step · Saved locally</span>
          </footer>
        </main>
      </div>

      {/* Floating Copilot Trigger when drawer closed & not on full Assistant page */}
      {!copilotOpen && view !== "assistant" && (
        <button
          type="button"
          onClick={() => setCopilotOpen(true)}
          className="fixed bottom-5 right-5 z-40 h-11 px-4 rounded-full bg-[#e8863c] text-[#120d0a] font-semibold text-xs inline-flex items-center gap-2 shadow-xl hover:bg-[#f0964f] transition-transform hover:scale-[1.03] cursor-pointer"
        >
          <Sparkles size={15} />
          Copilot
        </button>
      )}

      {/* Slide-over Copilot Drawer */}
      {copilotOpen && view !== "assistant" && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex justify-end"
          onClick={() => setCopilotOpen(false)}
        >
          <div
            className="w-full max-w-[430px] h-full shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <CopilotPanel
              project={{ ...activeProject, bpm }}
              messages={messages}
              loading={copilotLoading}
              error={copilotError}
              onSend={handleSendCopilot}
              onClear={() => setMessages([])}
              onClose={() => setCopilotOpen(false)}
            />
          </div>
        </div>
      )}

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        projects={projects}
        onNavigate={setView}
        onSelectProject={(id) => {
          setActiveProjectId(id);
          const found = projects.find((p) => p.id === id);
          if (found) setBpm(found.bpm);
          setView("studio");
        }}
        onOpenCopilot={() => setCopilotOpen(true)}
        onTogglePlay={togglePlay}
      />

      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </div>
  );
}
