import { useEffect, useRef, useState } from "react";
import { User } from "firebase/auth";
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
  Cable,
  Sliders,
  Palette,
  CalendarDays,
  Cpu,
  Plug,
  Settings,
  AlertTriangle,
} from "lucide-react";
import {
  AlbumItem,
  AuditResult,
  CalendarEvent,
  CopilotMessage,
  CoverPrompt,
  HandoffCheckItem,
  LyricDraft,
  NavView,
  PatternChannel,
  PresetItem,
  PromptRecipe,
  PublishingInfo,
  QueueJob,
  SoundProfile,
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
import {
  getAccessToken,
  googleSignIn,
  initAuth,
  logout,
  testConnection,
} from "./lib/firebase";
import {
  deleteCalendarEventFromCloud,
  deleteProjectFromCloud,
  deleteSoundProfile,
  fetchSoundProfile,
  listCalendarEventsFromCloud,
  listPresetsFromCloud,
  listProjectsFromCloud,
  saveCalendarEventToCloud,
  saveCoverPromptToCloud,
  saveLyricDraftToCloud,
  savePresetToCloud,
  saveProjectToCloud,
  savePromptRecipeToCloud,
  saveSoundProfile,
  syncUserProfile,
} from "./lib/firestoreSync";
import { BrandMark } from "./components/BrandMark";
import { WaveformConsole } from "./components/WaveformConsole";
import { PatternDesk } from "./components/PatternDesk";
import { PianoRoll } from "./components/PianoRoll";
import { CopilotPanel } from "./components/CopilotDrawer";
import { LibraryView, ProjectsView } from "./components/ProjectsAndLibrary";
import {
  LyricsView,
  MasteringView,
  PromptsView,
  ReferenceView,
} from "./components/CreativeToolsViews";
import { ConfirmRequest, IntegrationsView } from "./components/IntegrationsView";
import {
  CalendarView,
  CoverArtView,
  FLBridgeView,
  PluginLabView,
  PresetsView,
  SettingsView,
} from "./components/StudioModules";
import { CommandPalette, ShortcutsModal } from "./components/Modals";
import { PresetLibraryModal } from "./components/PresetLibraryModal";
import { AuthGate } from "./components/AuthGate";
import { ConfirmModal } from "./components/ConfirmModal";

const STORAGE_KEY = "nastor_ai_studio_v1";

const DEFAULT_SOUND_PROFILE: SoundProfile = {
  producerName: "DJ Nastor",
  preferredGenres: ["Afro House", "Afro-Tech", "3-Step"],
  targetBpmMin: 114,
  targetBpmMax: 124,
  preferredKeys: "A minor, D minor, F# minor, G minor",
  signatureInstruments: "Organic shakers, tuned log drums, warm rimshots, Rhodes stabs, isiZulu vocal chants",
  mixingNotes: "Preserve 65–82% negative space, keep sub below 120 Hz mono, leave -6 dB premaster headroom.",
  avoidanceNotes: "Avoid EDM supersaw drops, busy snare rolls, excessive chord changes, over-compressed master buses.",
};

const DEFAULT_PUBLISHING_INFO: PublishingInfo = {
  labelName: "Lukulu Recordings",
  labelEmail: "lukulurecordings@gmail.com",
  publishingEmail: "phushiplan@gmail.com",
  artistEmail: "nastor@expand.co.za",
  publisherName: "",
  proOrg: "",
  ipiNumber: "",
  catalogPrefix: "LKL",
  isrcPrefix: "",
  defaultSplits: "",
  territoryNotes: "",
};

const DEFAULT_PRESETS: PresetItem[] = [
  {
    id: "pre-1",
    name: "Lukulu Kick Anchor",
    category: "Drums",
    targetPlugin: "FL Studio Parametric EQ 2",
    genre: "Afro House",
    musicalKey: "A minor",
    bpm: 120,
    notes: "HPF 30 Hz gentle slope, tight 52 Hz body bump, slight dip around 240 Hz for log drum room.",
  },
  {
    id: "pre-2",
    name: "3-Step Shaker Air",
    category: "Mix Chain",
    targetPlugin: "Fruity Compressor + Stereo Shaper",
    genre: "3-Step",
    musicalKey: "Any",
    bpm: 116,
    notes: "HPF 480 Hz, soft 2:1 glue, widen high band above 3.5 kHz to frame dry vocal chops.",
  },
  {
    id: "pre-3",
    name: "Premaster Headroom Bus",
    category: "Mastering",
    targetPlugin: "Fruity Limiter (True Peak Guard)",
    genre: "Afro-Tech",
    musicalKey: "Any",
    bpm: 122,
    notes: "Bypass maximizer during mixdown; target -6.0 dBFS peak and 9–12 LU dynamics for mastering handoff.",
  },
];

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
  // Auth & Workspace session (access token kept in memory ONLY)
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [authSigningIn, setAuthSigningIn] = useState(false);
  const [offlineMode, setOfflineMode] = useState<boolean>(() =>
    loadStored("offlineMode", false)
  );
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  // Confirm dialog state
  const [confirmState, setConfirmState] = useState<ConfirmRequest | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const [view, setView] = useState<NavView>("home");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [presetModalOpen, setPresetModalOpen] = useState(false);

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
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>(() =>
    loadStored("calendarEvents", [])
  );
  const [albums, setAlbums] = useState<AlbumItem[]>(() =>
    loadStored("albums", [])
  );
  const [presets, setPresets] = useState<PresetItem[]>(() =>
    loadStored("presets", DEFAULT_PRESETS)
  );
  const [coverPrompts, setCoverPrompts] = useState<CoverPrompt[]>(() =>
    loadStored("coverPrompts", [])
  );
  const [soundProfile, setSoundProfile] = useState<SoundProfile>(() =>
    loadStored("soundProfile", DEFAULT_SOUND_PROFILE)
  );
  const [publishingInfo, setPublishingInfo] = useState<PublishingInfo>(() =>
    loadStored("publishingInfo", DEFAULT_PUBLISHING_INFO)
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

  const seqStateRef = useRef({ bpm, swing, channels, activeSlot });
  useEffect(() => {
    seqStateRef.current = { bpm, swing, channels, activeSlot };
  }, [bpm, swing, channels, activeSlot]);

  // Firestore connection check + auth listener
  const hydrateFromCloud = async (user: User) => {
    try {
      await syncUserProfile(user);
      const [cloudProfile, cloudProjects, cloudEvents, cloudPresets] = await Promise.all([
        fetchSoundProfile(user.uid),
        listProjectsFromCloud(user.uid),
        listCalendarEventsFromCloud(user.uid),
        listPresetsFromCloud(user.uid),
      ]);
      if (cloudProfile) setSoundProfile(cloudProfile);
      if (cloudProjects.length > 0) {
        setProjects((prev) => {
          const map = new Map(prev.map((p) => [p.id, p]));
          for (const cp of cloudProjects) {
            if (!cp.id) continue;
            const existing = map.get(cp.id) ?? DEFAULT_PROJECTS[0];
            map.set(cp.id, {
              ...existing,
              ...cp,
              id: cp.id,
              updatedAt: "Synced",
              waveform: existing.waveform,
              sections: existing.sections,
            } as StudioProject);
          }
          return Array.from(map.values());
        });
      }
      if (cloudEvents.length > 0) {
        setCalendarEvents((prev) => {
          const map = new Map(prev.map((e) => [e.id, e]));
          for (const ev of cloudEvents) map.set(ev.id, ev);
          return Array.from(map.values());
        });
      }
      if (cloudPresets.length > 0) {
        setPresets((prev) => {
          const map = new Map(prev.map((p) => [p.id, p]));
          for (const pr of cloudPresets) map.set(pr.id, pr);
          return Array.from(map.values());
        });
      }
      setSyncNotice(null);
    } catch (err) {
      setSyncNotice(
        err instanceof Error
          ? "Cloud sync hit a permissions or network issue. Local changes are still saved."
          : "Cloud sync unavailable."
      );
    }
  };

  useEffect(() => {
    testConnection();
    const unsub = initAuth(
      (user, token) => {
        setAuthUser(user);
        setAccessToken(token ?? getAccessToken());
        setAuthChecking(false);
        setOfflineMode(false);
        hydrateFromCloud(user);
      },
      () => {
        setAuthUser(null);
        setAccessToken(null);
        setAuthChecking(false);
      }
    );
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGoogleSignIn = async () => {
    setAuthSigningIn(true);
    setAuthNotice(null);
    try {
      const { user, accessToken: token } = await googleSignIn();
      setAuthUser(user);
      setAccessToken(token);
      setOfflineMode(false);
      saveStored("offlineMode", false);
      await hydrateFromCloud(user);
    } catch (err) {
      setAuthNotice(
        err instanceof Error ? err.message : "Could not complete Google Sign-In."
      );
    } finally {
      setAuthSigningIn(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setAuthUser(null);
    setAccessToken(null);
    setOfflineMode(false);
    saveStored("offlineMode", false);
  };

  const runCloudOp = (promise: Promise<void>) => {
    if (!authUser) return;
    promise.catch(() => {
      setSyncNotice("Some changes could not sync to Firestore right now. They are saved locally.");
    });
  };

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
  useEffect(() => saveStored("calendarEvents", calendarEvents), [calendarEvents]);
  useEffect(() => saveStored("albums", albums), [albums]);
  useEffect(() => saveStored("presets", presets), [presets]);
  useEffect(() => saveStored("coverPrompts", coverPrompts), [coverPrompts]);
  useEffect(() => saveStored("soundProfile", soundProfile), [soundProfile]);
  useEffect(() => saveStored("publishingInfo", publishingInfo), [publishingInfo]);
  useEffect(() => saveStored("messages", messages), [messages]);

  useEffect(() => {
    if (!isPlaying) return;
    const id = window.setInterval(() => {
      setTrackProgressPct((prev) => (prev >= 100 ? 0 : Number((prev + 0.32).toFixed(2))));
    }, 250);
    return () => window.clearInterval(id);
  }, [isPlaying]);

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem("nastor_studio_theme") || "heritage";
      if (savedTheme === "midnight" || savedTheme === "neon") {
        document.documentElement.dataset.theme = savedTheme;
      } else {
        delete document.documentElement.dataset.theme;
      }
    } catch {
      // ignore
    }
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
        setPresetModalOpen(false);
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
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const buildBackupJson = () => {
    const cleanProjects = projects.map(({ audioObjectUrl: _, ...rest }) => rest);
    let flFolder = "D:\\Image-Line\\FL Studio";
    let sampleFolder = "G:\\AFRO HOUSE SAMPLE PACK";
    try {
      flFolder = localStorage.getItem("nastor_fl_folder_note") || flFolder;
      sampleFolder = localStorage.getItem("nastor_sample_folder_note") || sampleFolder;
    } catch {
      // ignore
    }
    return JSON.stringify(
      {
        app: "Nastor AI Studio",
        exportedAt: new Date().toISOString(),
        soundProfile,
        publishingInfo,
        localFolders: { flStudio: flFolder, samplePack: sampleFolder },
        projects: cleanProjects,
        calendarEvents,
        albums,
        presets,
        coverPrompts,
        lyricsDrafts,
        promptRecipes,
        checklist,
      },
      null,
      2
    );
  };

  const restoreBackupJson = (jsonText: string) => {
    try {
      const parsed = JSON.parse(jsonText) as Record<string, unknown>;
      if (parsed.localFolders && typeof parsed.localFolders === "object") {
        const folders = parsed.localFolders as { flStudio?: string; samplePack?: string };
        try {
          if (typeof folders.flStudio === "string") {
            localStorage.setItem("nastor_fl_folder_note", folders.flStudio);
          }
          if (typeof folders.samplePack === "string") {
            localStorage.setItem("nastor_sample_folder_note", folders.samplePack);
          }
        } catch {
          // ignore
        }
      }
      if (Array.isArray(parsed.projects) && parsed.projects.length > 0) {
        setProjects(parsed.projects as StudioProject[]);
      }
      if (Array.isArray(parsed.calendarEvents)) {
        setCalendarEvents(parsed.calendarEvents as CalendarEvent[]);
      }
      if (Array.isArray(parsed.albums)) {
        setAlbums(parsed.albums as AlbumItem[]);
      }
      if (Array.isArray(parsed.presets)) {
        setPresets(parsed.presets as PresetItem[]);
      }
      if (Array.isArray(parsed.coverPrompts)) {
        setCoverPrompts(parsed.coverPrompts as CoverPrompt[]);
      }
      if (Array.isArray(parsed.lyricsDrafts)) {
        setLyricsDrafts(parsed.lyricsDrafts as LyricDraft[]);
      }
      if (Array.isArray(parsed.promptRecipes)) {
        setPromptRecipes(parsed.promptRecipes as PromptRecipe[]);
      }
      if (parsed.soundProfile && typeof parsed.soundProfile === "object") {
        setSoundProfile(parsed.soundProfile as SoundProfile);
      }
      if (parsed.publishingInfo && typeof parsed.publishingInfo === "object") {
        setPublishingInfo({
          ...DEFAULT_PUBLISHING_INFO,
          ...(parsed.publishingInfo as Partial<PublishingInfo>),
        });
      }
      setSyncNotice(null);
    } catch {
      setSyncNotice("Could not parse backup JSON file.");
    }
  };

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

  const handleLoadPresetConfig = (preset: PresetItem) => {
    if (typeof preset.bpm === "number" && preset.bpm >= 60 && preset.bpm <= 220) {
      setBpm(preset.bpm);
    }
    if (typeof preset.swing === "number" && preset.swing >= 0 && preset.swing <= 65) {
      setSwing(preset.swing);
    }
    if (preset.channelRouting && preset.channelRouting.length > 0) {
      setChannels((prev) =>
        prev.map((ch) => {
          const match = preset.channelRouting?.find((r) => r.id === ch.id);
          if (!match) return ch;
          return {
            ...ch,
            device: match.device || ch.device,
            muted: match.muted,
            solo: match.solo,
            gain: typeof match.gain === "number" ? match.gain : ch.gain,
          };
        })
      );
    }
    if (preset.vstConfig && preset.vstConfig.length > 0) {
      try {
        const key = "nastor_patcher_chains_v1";
        const existing = JSON.parse(localStorage.getItem(key) || "[]") as Array<{
          id: string;
          name: string;
          nodes: unknown[];
        }>;
        const mapped = preset.vstConfig
          .filter((v) => ["EQ", "Comp", "Sat", "Stereo", "Delay", "Limiter"].includes(v.type))
          .map((v) => ({
            id: v.id,
            name: v.name,
            type: v.type,
            active: v.active,
            paramLabel: v.paramLabel,
            paramValue: v.paramValue,
            unit: v.unit,
          }));
        if (mapped.length > 0) {
          const next = [
            { id: `ch-${Date.now()}`, name: preset.name, nodes: mapped },
            ...existing.filter((e) => e.name !== preset.name).slice(0, 7),
          ];
          localStorage.setItem(key, JSON.stringify(next));
        }
      } catch {
        // ignore storage errors
      }
    }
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

  // Show styled AuthGate if checking or signed out without choosing offline mode
  if (authChecking || (!authUser && !offlineMode)) {
    return (
      <AuthGate
        isChecking={authChecking}
        isSigningIn={authSigningIn}
        notice={authNotice}
        onSignIn={handleGoogleSignIn}
        onContinueLocal={() => {
          setOfflineMode(true);
          saveStored("offlineMode", true);
        }}
      />
    );
  }

  const primaryNav: Array<{ id: NavView; label: string; icon: typeof Home; tag?: string }> = [
    { id: "home", label: "Home", icon: Home },
    { id: "studio", label: "Studio", icon: SlidersHorizontal },
    { id: "projects", label: "Projects", icon: FolderKanban },
    { id: "flbridge", label: "FL Bridge", icon: Cable, tag: "Desk" },
    { id: "library", label: "Library", icon: Library },
    { id: "presets", label: "Presets", icon: Sliders },
  ];

  const productionNav: Array<{ id: NavView; label: string; icon: typeof Home; tag?: string }> = [
    { id: "assistant", label: "AI Assistant", icon: Sparkles },
    { id: "lyrics", label: "Lyrics", icon: PenLine },
    { id: "prompts", label: "Prompts", icon: TerminalSquare },
    { id: "coverart", label: "Cover Art", icon: Palette },
    { id: "calendar", label: "Calendar", icon: CalendarDays },
    { id: "reference", label: "Reference", icon: Headphones },
    { id: "mastering", label: "Mastering", icon: Disc3 },
    { id: "plugins", label: "Plugin Lab", icon: Cpu, tag: "Desk" },
  ];

  const systemNav: Array<{ id: NavView; label: string; icon: typeof Home; tag?: string }> = [
    { id: "integrations", label: "Integrations", icon: Plug },
    { id: "settings", label: "Settings", icon: Settings },
  ];

  const allNav = [...primaryNav, ...productionNav, ...systemNav];
  const visibleJobs = activeJobsOnly ? jobs.filter((j) => j.status !== "done") : jobs;
  const viewTitle = allNav.find((n) => n.id === view)?.label ?? "Control room";

  const renderNavGroup = (items: typeof primaryNav) => (
    <div className="space-y-0.5">
      {items.map((item) => {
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
            className={`w-full flex items-center justify-between gap-2 px-2.5 py-[7px] rounded-[6px] text-[13px] font-medium transition-colors whitespace-nowrap cursor-pointer border ${
              active
                ? "bg-[#ff6b35]/10 text-[#ff6b35] border-[#ff6b35]/25"
                : "text-[#8b96a8] border-transparent hover:text-[#e8ecf4] hover:bg-[#e8ecf4]/[0.04]"
            }`}
          >
            <span className="inline-flex items-center gap-2.5 min-w-0">
              <Icon size={14} className={active ? "text-[#ff6b35] shrink-0" : "text-[#8b96a8] shrink-0"} />
              <span className="truncate">{item.label}</span>
            </span>
            {item.tag && (
              <span className="text-[9px] font-mono-tabular uppercase tracking-wider px-1.5 py-[2px] rounded-[3px] bg-[#ff6b35]/15 text-[#ff6b35] shrink-0">
                {item.tag}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );

  const sidebarContent = (
    <div className="flex flex-col h-full px-3.5 py-4 gap-4">
      <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-[#e8ecf4]/8 shrink-0">
        <button
          type="button"
          onClick={() => {
            setView("home");
            setMobileNavOpen(false);
          }}
          className="cursor-pointer min-w-0"
        >
          <BrandMark subtitle="Lukulu Workspace" />
        </button>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Close navigation"
          className="lg:hidden text-[#8b96a8] hover:text-[#e8ecf4] p-1 rounded-[4px] border border-[#e8ecf4]/12 cursor-pointer"
        >
          <X size={15} />
        </button>
      </div>

      <nav className="space-y-4 flex-1 overflow-y-auto pr-0.5" aria-label="Studio navigation">
        <div className="space-y-1">
          <p className="px-2.5 text-[9.5px] font-mono-tabular uppercase tracking-[0.12em] text-[#8b96a8]">
            Studio
          </p>
          {renderNavGroup(primaryNav)}
        </div>
        <div className="space-y-1">
          <p className="px-2.5 text-[9.5px] font-mono-tabular uppercase tracking-[0.12em] text-[#8b96a8]">
            Production
          </p>
          {renderNavGroup(productionNav)}
        </div>
        <div className="space-y-1">
          <p className="px-2.5 text-[9.5px] font-mono-tabular uppercase tracking-[0.12em] text-[#8b96a8]">
            System
          </p>
          {renderNavGroup(systemNav)}
        </div>
      </nav>

      <div className="space-y-3 pt-3 border-t border-[#e8ecf4]/8 shrink-0">
        <button
          type="button"
          onClick={() => setShortcutsOpen(true)}
          className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-[4px] border border-[#e8ecf4]/8 bg-[#0f1218] text-xs text-[#a9b3c4] hover:text-[#e8ecf4] hover:border-[#e8ecf4]/16 cursor-pointer"
        >
          <span className="inline-flex items-center gap-2">
            <Keyboard size={13} className="text-[#8b96a8]" />
            Shortcuts
          </span>
          <kbd className="font-mono-tabular text-[10px] px-1.5 py-0.5 rounded-[3px] bg-[#181d26] border border-[#e8ecf4]/12 text-[#e8ecf4]">
            ?
          </kbd>
        </button>

        <div className="flex items-center gap-2.5 px-1">
          <div className="h-8 w-8 rounded-full overflow-hidden border border-[#e8ecf4]/16 bg-[#181d26] shrink-0">
            <img
              src={authUser?.photoURL || ASSETS.avatar}
              alt={authUser?.displayName || "DJ Nastor portrait"}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="min-w-0">
            <p className="text-[12.5px] font-semibold text-[#e8ecf4] truncate leading-tight">
              {authUser?.displayName || soundProfile.producerName || "DJ Nastor"}
            </p>
            <p className={`text-[10px] font-mono-tabular truncate ${authUser ? "text-[#00f2a1]" : "text-[#8b96a8]"}`}>
              {authUser ? "Cloud Synced" : "Offline Local"}
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  const jobsQueueCard = (
    <section className="studio-surface p-5 flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#e8ecf4]/8">
        <div className="min-w-0">
          <p className="text-[10px] font-mono-tabular uppercase tracking-[0.12em] text-[#8b96a8]">
            Studio Queue
          </p>
          <h2 className="font-display text-lg font-bold text-[#e8ecf4] tracking-tight">
            Recent Jobs
          </h2>
        </div>
        <button
          type="button"
          onClick={() => setActiveJobsOnly((v) => !v)}
          className={`px-2.5 py-1 rounded-[4px] border text-[10px] font-mono-tabular uppercase tracking-wider whitespace-nowrap shrink-0 cursor-pointer ${
            activeJobsOnly
              ? "bg-[#ff6b35] text-[#0c0d10] border-[#ff6b35] font-bold"
              : "bg-[#0f1218] text-[#a9b3c4] border-[#e8ecf4]/12 hover:text-[#e8ecf4] hover:border-[#e8ecf4]/25"
          }`}
        >
          {activeJobsOnly ? "Active" : "Filter"}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {visibleJobs.length === 0 ? (
          <p className="py-4 text-xs text-[#8b96a8]">No active jobs in queue.</p>
        ) : (
          visibleJobs.map((job) => (
            <div
              key={job.id}
              className="rounded-[4px] bg-[#0f1218] border border-[#e8ecf4]/8 p-3 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`h-7 w-7 rounded-[4px] border flex items-center justify-center shrink-0 ${
                    job.status === "live"
                      ? "bg-[#00f2a1]/10 border-[#00f2a1]/35 text-[#00f2a1]"
                      : job.status === "done"
                      ? "bg-[#ff6b35]/10 border-[#ff6b35]/35 text-[#ff6b35]"
                      : "bg-[#181d26] border-[#e8ecf4]/10 text-[#8b96a8]"
                  }`}
                >
                  {job.status === "live" ? (
                    <Activity size={13} />
                  ) : job.status === "done" ? (
                    <Check size={13} />
                  ) : (
                    <Clock3 size={13} />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#e8ecf4] truncate">{job.title}</p>
                  <p className="text-[10.5px] text-[#8b96a8] truncate">{job.subtitle}</p>
                </div>
              </div>
              <span
                className={`text-[10px] font-mono-tabular uppercase shrink-0 ${
                  job.status === "live"
                    ? "text-[#00f2a1]"
                    : job.status === "done"
                    ? "text-[#ff6b35]"
                    : "text-[#8b96a8]"
                }`}
              >
                {job.status === "live" ? "Live" : job.status === "done" ? "Done" : "Wait"}
              </span>
            </div>
          ))
        )}
      </div>
    </section>
  );

  return (
    <div className="min-h-screen flex bg-[#0c0d10]">
      {/* Full-height Obsidian Slate Sidebar */}
      <aside className="hidden lg:block w-[250px] shrink-0 studio-rail sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-black/75 backdrop-blur-xs flex"
          onClick={() => setMobileNavOpen(false)}
        >
          <aside className="w-[260px] h-full studio-rail" onClick={(e) => e.stopPropagation()}>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Right Main Column */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        <header className="studio-header sticky top-0 z-30 h-14 px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden h-8 w-8 rounded-[4px] border border-[#e8ecf4]/16 text-[#a9b3c4] hover:text-[#e8ecf4] flex items-center justify-center shrink-0 cursor-pointer"
            >
              <Menu size={17} />
            </button>
            <div className="flex items-center gap-2 text-[12.5px] font-mono-tabular min-w-0">
              <span className="text-[#8b96a8] whitespace-nowrap shrink-0 hidden sm:inline">
                Lukulu Recordings
              </span>
              <span className="text-[#8b96a8]/50 hidden sm:inline" aria-hidden="true">/</span>
              <span className="text-[#8b96a8] whitespace-nowrap shrink-0 sm:hidden">
                {viewTitle}
              </span>
              <span className="font-semibold text-[#e8ecf4] truncate">
                {activeProject.title}
              </span>
              <span className="hidden md:inline-block ml-1.5 text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded-[3px] bg-[#181d26] border border-[#e8ecf4]/10 text-[#8b96a8] shrink-0">
                {viewTitle}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setPresetModalOpen(true)}
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] bg-[#181d26] border border-[#e8ecf4]/12 text-xs text-[#e8ecf4] hover:border-[#ff6b35]/60 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <Sliders size={13} className="text-[#ff6b35]" />
              <span>Presets</span>
            </button>

            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-[4px] bg-[#181d26] border border-[#e8ecf4]/12 text-xs text-[#a9b3c4] hover:text-[#e8ecf4] hover:border-[#e8ecf4]/25 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <Search size={13} />
              <span>Search tools</span>
              <kbd className="font-mono-tabular text-[10px] text-[#8b96a8] ml-0.5 border border-[#e8ecf4]/12 rounded-[3px] px-1">
                Ctrl K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => setView("mastering")}
              className="px-3.5 py-1.5 rounded-[4px] bg-[#ff6b35] text-[#0c0d10] hover:bg-[#ff804f] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <Download size={13} />
              Export Track
            </button>
          </div>
        </header>

        <main className="flex-1 min-w-0 w-full max-w-[1440px] mx-auto px-4 sm:px-6 py-5 space-y-5">
          {syncNotice && (
            <div className="rounded-[6px] border border-[#ff6b35]/40 bg-[#ff6b35]/10 px-4 py-2.5 text-xs text-[#e8ecf4] flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2">
                <AlertTriangle size={14} className="text-[#ff6b35] shrink-0" />
                {syncNotice}
              </span>
              <button
                type="button"
                onClick={() => setSyncNotice(null)}
                className="text-[#a9b3c4] hover:text-[#e8ecf4] uppercase text-[10px] font-mono-tabular tracking-wider cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {view === "home" && (
            <>
              {/* Sleek Horizontal Hero Panel */}
              <section className="relative overflow-hidden rounded-[6px] border border-[#e8ecf4]/10 bg-gradient-to-r from-[#181d26] via-[#151922] to-[#12151b]">
                <img
                  src={ASSETS.studioBanner}
                  alt="Lukulu Recordings control room at dusk"
                  referrerPolicy="no-referrer"
                  className="absolute inset-y-0 right-0 w-full lg:w-[55%] h-full object-cover opacity-30 pointer-events-none"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#181d26] via-[#181d26]/88 to-[#12151b]/55 pointer-events-none" />
                <div className="relative z-10 px-6 py-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
                  <div className="space-y-1.5 max-w-2xl">
                    <p className="text-[10.5px] font-mono-tabular uppercase tracking-[0.12em] text-[#ff6b35]">
                      Active Session · {activeProject.catalog} · {bpm} BPM · {activeProject.musicalKey}
                    </p>
                    <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#e8ecf4] tracking-tight leading-tight">
                      One clear next move.
                    </h1>
                    <p className="text-[13px] text-[#a9b3c4] leading-relaxed">
                      Upload the source, dial the pocket in Pattern Desk, get grounded Afro House, Afro-Tech & 3-Step advice, and export release-ready stems.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    {activeProject.coverUrl && (
                      <div className="hidden xl:flex items-center gap-2.5 pr-3 mr-1 border-r border-[#e8ecf4]/10">
                        <img
                          src={activeProject.coverUrl}
                          alt={`${activeProject.title} cover`}
                          referrerPolicy="no-referrer"
                          className="h-10 w-10 rounded-[4px] object-cover border border-[#e8ecf4]/16 shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#e8ecf4] truncate max-w-[140px]">
                            {activeProject.title}
                          </p>
                          <p className="text-[10px] font-mono-tabular text-[#00f2a1]">
                            {activeProject.goal}
                          </p>
                        </div>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => setView("projects")}
                      className="px-4 py-2 rounded-[4px] bg-[#ff6b35] text-[#0c0d10] hover:bg-[#ff804f] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                    >
                      Start project
                    </button>
                    <button
                      type="button"
                      onClick={() => setCopilotOpen(true)}
                      className="px-4 py-2 rounded-[4px] bg-[#0f1218]/80 border border-[#e8ecf4]/16 text-[#e8ecf4] hover:border-[#ff6b35]/60 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                    >
                      <Sparkles size={13} className="text-[#ff6b35]" />
                      Ask Copilot
                    </button>
                  </div>
                </div>
              </section>

              {/* Balanced 2-Column Middle Row: Waveform + Live Phase */}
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

              {/* Compact Pattern Desk */}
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

              {/* Quick Studio Actions Strip */}
              <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[
                  {
                    icon: Upload,
                    title: "Upload & transcribe",
                    desc: "Drop MP3, WAV, FLP packages, or voice memos for local analysis & isiZulu transcription.",
                    onClick: () => setView("projects"),
                  },
                  {
                    icon: Plug,
                    title: "Drive, Gmail & FL Cloud",
                    desc: "Browse Google Drive backups, send studio updates, and review FL Cloud sync notes.",
                    onClick: () => setView("integrations"),
                  },
                  {
                    icon: Sparkles,
                    title: "Ask Copilot",
                    desc: "Get the next production decision grounded in your personal sound profile.",
                    onClick: () => setCopilotOpen(true),
                  },
                ].map((card) => {
                  const Icon = card.icon;
                  return (
                    <button
                      key={card.title}
                      type="button"
                      onClick={card.onClick}
                      className="studio-surface p-4 text-left flex items-start gap-3.5 hover:border-[#ff6b35]/50 transition-colors cursor-pointer group"
                    >
                      <div className="h-9 w-9 rounded-[4px] bg-[#0f1218] border border-[#ff6b35]/30 text-[#ff6b35] flex items-center justify-center shrink-0">
                        <Icon size={16} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-display text-sm font-semibold text-[#e8ecf4] group-hover:text-[#ff6b35] transition-colors">
                            {card.title}
                          </h3>
                          <ChevronRight size={14} className="text-[#8b96a8] shrink-0" />
                        </div>
                        <p className="text-[11.5px] text-[#8b96a8] leading-relaxed mt-1">
                          {card.desc}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </section>

              {/* Recent Jobs Strip */}
              {jobsQueueCard}

              {/* Lukulu Ecosystem Row */}
              <section className="space-y-3 pt-1">
                <div className="flex items-end justify-between gap-4 border-b border-[#e8ecf4]/8 pb-2.5">
                  <div>
                    <p className="text-[10px] font-mono-tabular uppercase tracking-[0.12em] text-[#8b96a8]">
                      Lukulu Ecosystem
                    </p>
                    <h2 className="font-display text-lg font-bold tracking-tight text-[#e8ecf4]">
                      One home for production, craft & releases
                    </h2>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  {[
                    {
                      num: "01",
                      title: "Lukulu Recordings",
                      desc: "Track masters, release briefs, and catalog artwork.",
                      img: ASSETS.artistArt,
                      action: () => setView("projects"),
                    },
                    {
                      num: "02",
                      title: "Lukulu Academy",
                      desc: "Afro House & 3-Step lessons, pocket studies, and vocal pacing.",
                      img: ASSETS.vocalBooth,
                      action: () => setView("library"),
                    },
                    {
                      num: "03",
                      title: "Lukulu Store",
                      desc: "Custom VST3/JUCE presets, Patcher chains, and sample packs.",
                      img: ASSETS.coverDigitalRetro,
                      action: () => setView("plugins"),
                    },
                    {
                      num: "04",
                      title: "Artist Workspace",
                      desc: "DJ Nastor sessions, lyrics, schedules & Google Drive sync.",
                      img: ASSETS.avatar,
                      action: () => setView("calendar"),
                    },
                  ].map((item) => (
                    <button
                      key={item.title}
                      type="button"
                      onClick={item.action}
                      className="rounded-[4px] bg-[#181d26] border border-[#e8ecf4]/8 overflow-hidden text-left hover:border-[#ff6b35]/50 transition-colors group cursor-pointer flex flex-col"
                    >
                      <div className="relative h-24 overflow-hidden border-b border-[#e8ecf4]/8">
                        <img
                          src={item.img}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#0c0d10] via-[#0c0d10]/35 to-transparent" />
                        <span className="absolute top-2 left-2 rounded-[3px] font-mono-tabular text-[10px] px-1.5 py-0.5 bg-[#0c0d10]/85 border border-[#e8ecf4]/16 text-[#ff6b35]">
                          {item.num}
                        </span>
                      </div>
                      <div className="p-3.5 space-y-1 flex-1">
                        <h3 className="font-display text-[13px] font-semibold text-[#e8ecf4] group-hover:text-[#ff6b35] transition-colors">
                          {item.title}
                        </h3>
                        <p className="text-[11px] text-[#8b96a8] leading-snug">{item.desc}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            </>
          )}

          {view === "studio" && (
            <div className="space-y-5">
              <div className="border-b border-[#e8ecf4]/8 pb-3 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-[10px] font-mono-tabular uppercase tracking-[0.12em] text-[#ff6b35] mb-1">
                    Studio Desk · Real-time Web Audio
                  </p>
                  <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#e8ecf4] tracking-tight">
                    Arrangement & pattern console
                  </h1>
                </div>
                <button
                  type="button"
                  onClick={() => setPresetModalOpen(true)}
                  className="px-3.5 py-2 rounded-[4px] bg-[#181d26] border border-[#ff6b35]/40 text-[11px] font-mono-tabular font-semibold text-[#ff6b35] hover:bg-[#ff6b35] hover:text-[#0c0d10] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Sliders size={13} />
                  Preset Library (Routing & VST)
                </button>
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

              <PianoRoll bpm={bpm} onAskCopilot={askCopilotWithPrompt} />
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
              onAddProject={(proj) => {
                setProjects((prev) => [proj, ...prev]);
                runCloudOp(saveProjectToCloud(proj));
              }}
              onDeleteProject={(id) => {
                const target = projects.find((p) => p.id === id);
                setConfirmState({
                  title: "Delete project?",
                  description:
                    "Remove this project from your local studio workspace and Firestore cloud sync (if signed in). Original uploaded audio files on disk are never touched.",
                  items: target ? [target.title] : undefined,
                  confirmLabel: "Delete project",
                  destructive: true,
                  onConfirm: () => {
                    setProjects((prev) => {
                      const next = prev.filter((p) => p.id !== id);
                      if (activeProjectId === id && next[0]) setActiveProjectId(next[0].id);
                      return next;
                    });
                    runCloudOp(deleteProjectFromCloud(id));
                  },
                });
              }}
              onRunAudit={handleRunAudit}
              auditLoading={auditLoading}
              auditError={auditError}
              auditResult={auditResult}
              onOpenStudio={() => setView("studio")}
              catalogPrefix={publishingInfo.catalogPrefix || "LKL"}
            />
          )}

          {view === "flbridge" && <FLBridgeView onAskCopilot={askCopilotWithPrompt} />}

          {view === "library" && (
            <LibraryView items={LIBRARY_ITEMS} onAskCopilot={askCopilotWithPrompt} />
          )}

          {view === "presets" && (
            <PresetsView
              presets={presets}
              onAddPreset={(p) => {
                setPresets((prev) => [p, ...prev]);
                runCloudOp(savePresetToCloud(p));
              }}
              onLoadPreset={handleLoadPresetConfig}
              onOpenModal={() => setPresetModalOpen(true)}
              onAskCopilot={askCopilotWithPrompt}
              cloudSignedIn={Boolean(authUser)}
            />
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
              onSaveDraft={(d) => {
                setLyricsDrafts((prev) => [d, ...prev]);
                runCloudOp(saveLyricDraftToCloud(d));
              }}
              onDeleteDraft={(id) => setLyricsDrafts((prev) => prev.filter((d) => d.id !== id))}
            />
          )}

          {view === "prompts" && (
            <PromptsView
              project={{ ...activeProject, bpm }}
              recipes={promptRecipes}
              onAddRecipe={(r) => {
                setPromptRecipes((prev) => [r, ...prev]);
                runCloudOp(savePromptRecipeToCloud(r));
              }}
              onSendToCopilot={askCopilotWithPrompt}
            />
          )}

          {view === "coverart" && (
            <CoverArtView
              project={{ ...activeProject, bpm }}
              savedPrompts={coverPrompts}
              onSavePrompt={(cp) => {
                setCoverPrompts((prev) => [cp, ...prev]);
                runCloudOp(saveCoverPromptToCloud(cp));
              }}
              onAskCopilot={askCopilotWithPrompt}
            />
          )}

          {view === "calendar" && (
            <CalendarView
              events={calendarEvents}
              projects={projects}
              albums={albums}
              onAddEvent={(ev) => {
                setCalendarEvents((prev) => [ev, ...prev]);
                runCloudOp(saveCalendarEventToCloud(ev));
              }}
              onAdvanceStatus={(id) => {
                setCalendarEvents((prev) =>
                  prev.map((ev) => {
                    if (ev.id !== id || ev.status === "Done") return ev;
                    const updated: CalendarEvent = {
                      ...ev,
                      status: ev.status === "Planned" ? "In Progress" : "Done",
                    };
                    runCloudOp(saveCalendarEventToCloud(updated));
                    return updated;
                  })
                );
              }}
              onDeleteEvent={(id) => {
                setCalendarEvents((prev) => prev.filter((ev) => ev.id !== id));
                runCloudOp(deleteCalendarEventFromCloud(id));
              }}
              onAddAlbum={(album) => setAlbums((prev) => [album, ...prev])}
              onDeleteAlbum={(id) => setAlbums((prev) => prev.filter((a) => a.id !== id))}
              onUpdateAlbumStatus={(id, status) =>
                setAlbums((prev) => prev.map((a) => (a.id === id ? { ...a, status } : a)))
              }
              onRequestConfirm={setConfirmState}
              cloudSignedIn={Boolean(authUser)}
              accessToken={accessToken}
              onSignIn={handleGoogleSignIn}
              publishingInfo={publishingInfo}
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

          {view === "plugins" && <PluginLabView onAskCopilot={askCopilotWithPrompt} />}

          {view === "integrations" && (
            <IntegrationsView
              userEmail={authUser?.email ?? null}
              accessToken={accessToken}
              onSignIn={handleGoogleSignIn}
              onRequestConfirm={setConfirmState}
              onBuildBackupJson={buildBackupJson}
              channels={channels}
              bpm={bpm}
              swing={swing}
              activeSlot={activeSlot}
              projectId={activeProject.id}
              onNavigate={setView}
              publishingInfo={publishingInfo}
            />
          )}

          {view === "settings" && (
            <SettingsView
              profile={soundProfile}
              onSaveProfile={async (next) => {
                setSoundProfile(next);
                if (authUser) await saveSoundProfile(authUser.uid, next);
              }}
              onDeleteProfile={async () => {
                setSoundProfile(DEFAULT_SOUND_PROFILE);
                if (authUser) await deleteSoundProfile(authUser.uid);
              }}
              onBuildBackupJson={buildBackupJson}
              onRestoreBackupJson={restoreBackupJson}
              userEmail={authUser?.email ?? null}
              onSignIn={handleGoogleSignIn}
              onLogout={handleLogout}
              onRequestConfirm={setConfirmState}
              cloudSignedIn={Boolean(authUser)}
              publishingInfo={publishingInfo}
              onSavePublishingInfo={setPublishingInfo}
            />
          )}

          <div className="h-4" />
        </main>

        {/* Minimal Obsidian Footer */}
        <footer className="bg-[#12151b]/70 border-t border-[#e8ecf4]/8 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-mono-tabular text-[#8b96a8]">
          <span>Nastor AI Studio · Ladysmith, KwaZulu-Natal</span>
          <span>
            Afro House · Afro-Tech · 3-Step · {authUser ? "Cloud Synced" : "Saved Locally"}
          </span>
        </footer>
      </div>

      {!copilotOpen && view !== "assistant" && (
        <button
          type="button"
          onClick={() => setCopilotOpen(true)}
          className="fixed bottom-12 right-5 z-40 h-9 px-3.5 rounded-[4px] bg-[#ff6b35] text-[#0c0d10] font-semibold text-xs inline-flex items-center gap-1.5 shadow-lg hover:bg-[#ff804f] transition-colors cursor-pointer"
        >
          <Sparkles size={13} />
          Copilot
        </button>
      )}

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
        onOpenPresetModal={() => setPresetModalOpen(true)}
      />

      <PresetLibraryModal
        open={presetModalOpen}
        onClose={() => setPresetModalOpen(false)}
        presets={presets}
        bpm={bpm}
        swing={swing}
        channels={channels}
        activeGenre={activeProject.genre}
        activeKey={activeProject.musicalKey}
        onSavePreset={(p) => {
          setPresets((prev) => [p, ...prev]);
          runCloudOp(savePresetToCloud(p));
        }}
        onLoadPreset={handleLoadPresetConfig}
        onDeletePreset={(p) => {
          setConfirmState({
            title: "Delete preset configuration?",
            description: "Remove this saved channel routing and VST preset from your library?",
            items: [p.name],
            confirmLabel: "Delete preset",
            destructive: true,
            onConfirm: () => setPresets((prev) => prev.filter((item) => item.id !== p.id)),
          });
        }}
        cloudSignedIn={Boolean(authUser)}
      />

      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

      <ConfirmModal
        open={Boolean(confirmState)}
        title={confirmState?.title ?? ""}
        description={confirmState?.description ?? ""}
        items={confirmState?.items}
        confirmLabel={confirmState?.confirmLabel}
        destructive={confirmState?.destructive}
        busy={confirmBusy}
        onCancel={() => {
          if (!confirmBusy) setConfirmState(null);
        }}
        onConfirm={async () => {
          if (!confirmState) return;
          setConfirmBusy(true);
          try {
            await confirmState.onConfirm();
          } finally {
            setConfirmBusy(false);
            setConfirmState(null);
          }
        }}
      />
    </div>
  );
}
