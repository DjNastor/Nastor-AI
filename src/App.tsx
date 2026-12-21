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
import { LevelMeters } from "./components/LevelMeters";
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
import {
  InstallAppModal,
  OfflineIndicator,
  PWAInstallButton,
} from "./components/InstallAppModal";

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
  const [installModalOpen, setInstallModalOpen] = useState(false);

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
    let flFolder = "C:\\Program Files\\Image-Line\\FL Studio 2026";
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

  const visibleJobs = activeJobsOnly ? jobs.filter((j) => j.status !== "done") : jobs;

  const mastheadLinks: Array<{ id: NavView | "copilot"; label: string }> = [
    { id: "home", label: "Home" },
    { id: "studio", label: "Studio" },
    { id: "projects", label: "Projects" },
    { id: "flbridge", label: "FL Bridge" },
    { id: "library", label: "Library" },
    { id: "presets", label: "Presets" },
    { id: "copilot", label: "Copilot" },
  ];

  const subroutineLinks: Array<{ id: NavView; label: string; meta: string; accent?: boolean }> = [
    { id: "assistant", label: "AI Assistant", meta: "Gemini" },
    { id: "lyrics", label: "Lyrics Suite", meta: "isiZulu" },
    { id: "prompts", label: "Prompts Desk", meta: "Recipes" },
    { id: "coverart", label: "Cover Art Foundry", meta: "Hi-Res" },
    { id: "calendar", label: "Release Calendar", meta: "Albums" },
    { id: "reference", label: "Reference DNA", meta: "Compare" },
    { id: "mastering", label: "Mastering Engine", meta: `${activeProject.headroomDb.toFixed(1)} dB` },
    { id: "plugins", label: "Plugin Lab", meta: "Patcher" },
    { id: "integrations", label: "Drive & Gmail", meta: accessToken ? "Linked" : "Connect", accent: Boolean(accessToken) },
    { id: "flbridge", label: "FL Cloud Bridge", meta: "Desk OK", accent: true },
    { id: "settings", label: "Label & Settings", meta: "Profile" },
  ];

  const drawerContent = (
    <div className="flex flex-col h-full px-4 py-5 gap-4">
      <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#f8eee4]/10 shrink-0">
        <button
          type="button"
          onClick={() => {
            setView("home");
            setMobileNavOpen(false);
          }}
          className="cursor-pointer min-w-0 text-left"
        >
          <BrandMark />
          <p className="font-mono-tabular text-[10px] uppercase tracking-[0.12em] text-[#c87a32] mt-1">
            Lukulu Recordings · Ladysmith
          </p>
        </button>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Close navigation"
          className="text-[#9e8e80] hover:text-[#fdfaf6] p-1.5 rounded-[4px] border border-[#f8eee4]/12 cursor-pointer"
        >
          <X size={15} />
        </button>
      </div>

      <nav className="space-y-5 flex-1 overflow-y-auto pr-1" aria-label="Studio navigation">
        {[
          { heading: "Core Desk", items: primaryNav },
          { heading: "Production Suite", items: productionNav },
          { heading: "System & Connections", items: systemNav },
        ].map((group) => (
          <div key={group.heading} className="space-y-1">
            <p className="px-2.5 text-[10px] font-mono-tabular uppercase tracking-[0.12em] term-glow-amber mb-1.5">
              {group.heading}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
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
                    className={`nav-drawer-item w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-[4px] text-[13px] font-medium whitespace-nowrap cursor-pointer border ${
                      active
                        ? "is-active"
                        : "text-[#d2c3b5] border-transparent"
                    }`}
                  >
                    <span className="inline-flex items-center gap-2.5 min-w-0">
                      <Icon
                        size={14}
                        className={
                          active
                            ? "text-[#f09248] drop-shadow-[0_0_6px_rgba(240,146,72,0.7)] shrink-0"
                            : "text-[#b09e8e] shrink-0"
                        }
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.tag && (
                      <span className="text-[9px] font-mono-tabular uppercase tracking-wider term-glow-amber shrink-0">
                        {item.tag}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="space-y-3 pt-3.5 border-t border-[#f8eee4]/14 shrink-0">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              setMobileNavOpen(false);
              setPaletteOpen(true);
            }}
            className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-[4px] border border-[#f8eee4]/14 bg-[#201914] text-[11px] text-[#d2c3b5] hover:text-[#fffaf3] hover:border-[#f09248] cursor-pointer transition-colors"
          >
            <Search size={12} />
            <span>Search</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileNavOpen(false);
              setShortcutsOpen(true);
            }}
            className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-[4px] border border-[#f8eee4]/14 bg-[#201914] text-[11px] text-[#d2c3b5] hover:text-[#fffaf3] hover:border-[#f09248] cursor-pointer transition-colors"
          >
            <Keyboard size={12} />
            <span>Shortcuts</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setMobileNavOpen(false);
            setPresetModalOpen(true);
          }}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-[4px] border border-[#e8863c]/35 bg-[#271f19] text-xs font-medium text-[#fdfaf6] hover:border-[#e8863c] cursor-pointer"
        >
          <Sliders size={13} className="text-[#e8863c]" />
          <span>Preset Library (Routing & VST)</span>
        </button>

        <PWAInstallButton
          variant="drawer"
          onOpenInstallModal={() => {
            setMobileNavOpen(false);
            setInstallModalOpen(true);
          }}
        />

        <div className="flex items-center gap-2.5 px-1 pt-1">
          <div className="h-8 w-8 rounded-full overflow-hidden border border-[#f8eee4]/16 bg-[#271f19] shrink-0">
            <img
              src={authUser?.photoURL || ASSETS.avatar}
              alt={authUser?.displayName || "DJ Nastor portrait"}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="min-w-0">
            <p className="text-[12.5px] font-semibold text-[#fdfaf6] truncate leading-tight">
              {authUser?.displayName || soundProfile.producerName || "DJ Nastor"}
            </p>
            <p className={`text-[10px] font-mono-tabular truncate ${authUser ? "text-[#c9f34a]" : "text-[#9e8e80]"}`}>
              {authUser ? "Cloud Synced" : "Offline Local"}
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  const jobsQueueCard = (
    <section className="studio-surface p-5 flex flex-col gap-3.5">
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#f8eee4]/10">
        <div>
          <p className="text-[10px] font-mono-tabular uppercase tracking-[0.12em] text-[#c87a32]">
            Studio Queue
          </p>
          <h2 className="font-display text-2xl font-semibold text-[#fdfaf6] leading-tight">
            Session Queue
          </h2>
        </div>
        <button
          type="button"
          onClick={() => setActiveJobsOnly((v) => !v)}
          className={`px-2.5 py-1 rounded-[4px] border text-[10px] font-mono-tabular uppercase tracking-wider whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
            activeJobsOnly
              ? "bg-[#e8863c] text-[#120d0a] border-[#e8863c] font-semibold"
              : "bg-[#271f19] text-[#b8a89b] border-[#f8eee4]/12 hover:text-[#fdfaf6] hover:border-[#c87a32]"
          }`}
        >
          {activeJobsOnly ? "Active" : "Filter"}
        </button>
      </div>

      <div className="divide-y divide-[#f8eee4]/10">
        {visibleJobs.length === 0 ? (
          <p className="py-4 text-xs text-[#9e8e80]">No active jobs in queue.</p>
        ) : (
          visibleJobs.map((job) => (
            <div key={job.id} className="py-3 first:pt-1 last:pb-1 space-y-1">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[13px] font-medium text-[#fdfaf6] truncate inline-flex items-center gap-2">
                  {job.status === "live" ? (
                    <Activity size={12} className="text-[#c9f34a] shrink-0" />
                  ) : job.status === "done" ? (
                    <Check size={12} className="text-[#e8863c] shrink-0" />
                  ) : (
                    <Clock3 size={12} className="text-[#9e8e80] shrink-0" />
                  )}
                  <span className="truncate">{job.title}</span>
                </span>
                <span
                  className={`text-[10.5px] font-mono-tabular uppercase shrink-0 ${
                    job.status === "live"
                      ? "text-[#c9f34a]"
                      : job.status === "done"
                      ? "text-[#e8863c]"
                      : "text-[#9e8e80]"
                  }`}
                >
                  {job.status === "live" ? "Live" : job.status === "done" ? "Done" : "Wait"}
                </span>
              </div>
              <p className="text-[11px] text-[#b8a89b] leading-snug pl-5">{job.subtitle}</p>
            </div>
          ))
        )}
      </div>
    </section>
  );

  return (
    <div className="min-h-screen flex flex-col">
      {/* Editorial Masthead Header (Variation 2) */}
      <header className="studio-header sticky top-0 z-30 h-16 px-4 sm:px-6 lg:px-10 flex items-center justify-between gap-6 shrink-0">
        <div className="flex items-center gap-3 min-w-0 shrink-0">
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            aria-label="Open studio navigation"
            className="h-9 w-9 rounded-[4px] border border-[#f8eee4]/12 bg-[#271f19] text-[#b8a89b] hover:text-[#fdfaf6] hover:border-[#c87a32] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <Menu size={16} />
          </button>
          <button
            type="button"
            onClick={() => setView("home")}
            className="cursor-pointer min-w-0 text-left"
          >
            <BrandMark subtitle="Lukulu Recordings · Ladysmith" />
          </button>
        </div>

        <nav className="hidden lg:flex items-center gap-6 text-[12px] font-medium uppercase tracking-[0.09em] shrink-0" aria-label="Primary">
          {mastheadLinks.map((link) => {
            const isActive = link.id === "copilot" ? copilotOpen : view === link.id;
            return (
              <button
                key={link.id}
                type="button"
                onClick={() => {
                  if (link.id === "copilot") {
                    setCopilotOpen(true);
                  } else {
                    setView(link.id);
                  }
                }}
                aria-current={isActive && link.id !== "copilot" ? "page" : undefined}
                className={`nav-link-studio whitespace-nowrap shrink-0 pb-1 cursor-pointer ${
                  isActive ? "is-active" : ""
                }`}
              >
                {link.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <PWAInstallButton
            variant="masthead"
            onOpenInstallModal={() => setInstallModalOpen(true)}
          />
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            aria-label="Search studio tools"
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[4px] bg-[#271f19] border border-[#f8eee4]/10 text-[11px] font-mono-tabular text-[#b8a89b] hover:text-[#fdfaf6] hover:border-[#c87a32] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Search size={12} />
            <span className="hidden xl:inline">Search</span>
            <kbd className="text-[9.5px] text-[#9e8e80]">⌘K</kbd>
          </button>
          <button
            type="button"
            onClick={() => setView("mastering")}
            className="btn-wood-primary px-4 py-1.5 text-xs inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download size={13} />
            Export
          </button>
        </div>
      </header>

      {/* Slide-Over Full Studio Navigation Drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex"
          onClick={() => setMobileNavOpen(false)}
        >
          <aside className="w-[280px] h-full studio-rail shadow-2xl" onClick={(e) => e.stopPropagation()}>
            {drawerContent}
          </aside>
        </div>
      )}

      {/* Main Content Stage */}
      <div className="flex-1 flex flex-col min-w-0">
        <main className="flex-1 min-w-0 w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-10 py-6 space-y-6">
          {syncNotice && (
            <div className="rounded-[6px] border border-[#e8863c]/40 bg-[#e8863c]/10 px-4 py-2.5 text-xs text-[#fdfaf6] flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2">
                <AlertTriangle size={14} className="text-[#e8863c] shrink-0" />
                {syncNotice}
              </span>
              <button
                type="button"
                onClick={() => setSyncNotice(null)}
                className="text-[#b8a89b] hover:text-[#fdfaf6] uppercase text-[10px] font-mono-tabular tracking-wider cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {view === "home" && (
            <div className="grid grid-cols-1 xl:grid-cols-[300px_1fr_300px] gap-6 items-start">
              {/* Left Column: Session Master, Subroutines & Ecosystem */}
              <div className="flex flex-col gap-5 min-w-0">
                <section className="studio-surface p-5">
                  <p className="font-mono-tabular text-[10px] uppercase tracking-[0.12em] term-glow-amber mb-1.5">
                    Session Master
                  </p>
                  <h2 className="font-display text-[1.95rem] font-semibold leading-[1.08] text-[#fffaf3] term-glow-cream">
                    {activeProject.title}
                  </h2>
                  <p className="text-xs text-[#d2c3b5] mt-1">
                    <span className="term-glow-amber font-mono-tabular">{activeProject.catalog}</span> · {activeProject.genre}
                  </p>

                  <dl className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-[#f8eee4]/14 font-mono-tabular">
                    <div>
                      <dt className="text-[9.5px] uppercase text-[#b09e8e]">Tempo</dt>
                      <dd className="text-sm font-semibold text-[#fffaf3] term-glow-cream mt-0.5">{bpm}</dd>
                    </div>
                    <div>
                      <dt className="text-[9.5px] uppercase text-[#b09e8e]">Key</dt>
                      <dd className="text-sm font-semibold text-[#fffaf3] mt-0.5 truncate">{activeProject.musicalKey.replace(" minor", " min").replace(" major", " maj")}</dd>
                    </div>
                    <div>
                      <dt className="text-[9.5px] uppercase text-[#b09e8e]">Target</dt>
                      <dd className="text-sm font-semibold term-glow-amber mt-0.5 truncate">{activeProject.goal}</dd>
                    </div>
                  </dl>

                  <div className="mt-4 pt-3 border-t border-[#f8eee4]/14 flex items-center justify-between gap-2">
                    <span className="text-xs text-[#d2c3b5]">Groove Index</span>
                    <span className="font-mono-tabular text-xs font-semibold term-glow-signal">
                      {patternStats.grooveScore} / {patternStats.grooveScore >= 85 ? "LOCKED" : "OPEN"}
                    </span>
                  </div>
                </section>

                <section className="studio-surface p-5">
                  <p className="font-mono-tabular text-[10px] uppercase tracking-[0.12em] term-glow-amber mb-2">
                    Production Subroutines
                  </p>
                  <div className="divide-y divide-[#f8eee4]/12 text-[12.5px]">
                    {subroutineLinks.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setView(item.id)}
                        className="w-full py-2 flex items-center justify-between gap-2 text-left text-[#fffaf3] hover:text-[#f6a45b] hover:drop-shadow-[0_0_8px_rgba(240,146,72,0.35)] transition-all cursor-pointer"
                      >
                        <span className="truncate">{item.label}</span>
                        <span
                          className={`font-mono-tabular text-[11px] shrink-0 ${
                            item.accent ? "term-glow-amber" : "text-[#b09e8e]"
                          }`}
                        >
                          {item.meta}
                        </span>
                      </button>
                    ))}
                  </div>
                </section>

                <section className="studio-surface p-5 space-y-3">
                  <p className="font-mono-tabular text-[10px] uppercase tracking-[0.12em] term-glow-amber">
                    Lukulu Ecosystem
                  </p>
                  <div className="space-y-3">
                    {[
                      {
                        title: "Lukulu Recordings",
                        desc: "Track masters, release briefs, and catalog artwork.",
                        onClick: () => setView("projects"),
                      },
                      {
                        title: "Lukulu Academy",
                        desc: "Afro House & 3-Step pocket lessons and vocal pacing.",
                        onClick: () => setView("library"),
                      },
                      {
                        title: "Lukulu Store",
                        desc: "Custom VST3/JUCE presets, Patcher chains & sample banks.",
                        onClick: () => setView("plugins"),
                      },
                    ].map((eco) => (
                      <button
                        key={eco.title}
                        type="button"
                        onClick={eco.onClick}
                        className="w-full text-left group cursor-pointer"
                      >
                        <h3 className="font-sans text-[13px] font-semibold text-[#fffaf3] group-hover:text-[#f6a45b] group-hover:drop-shadow-[0_0_10px_rgba(240,146,72,0.45)] transition-all">
                          {eco.title}
                        </h3>
                        <p className="text-[11.5px] text-[#d2c3b5] leading-snug mt-0.5">{eco.desc}</p>
                      </button>
                    ))}
                  </div>
                </section>
              </div>

              {/* Center Column: Editorial Mission, Waveform & Pattern Desk */}
              <div className="flex flex-col gap-5 min-w-0">
                <section className="relative overflow-hidden studio-surface-warm p-6 sm:p-7">
                  <img
                    src={ASSETS.studioBanner}
                    alt="Lukulu Recordings heritage studio"
                    referrerPolicy="no-referrer"
                    className="absolute inset-y-0 right-0 w-full md:w-[50%] h-full object-cover opacity-30 pointer-events-none"
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-[#282019] via-[#282019]/88 to-[#2a211a]/45 pointer-events-none" />
                  <div className="relative z-10 space-y-3">
                    <span className="font-mono-tabular text-[10px] uppercase tracking-[0.12em] term-glow-amber block">
                      Production Mission
                    </span>
                    <h1 className="font-display text-4xl sm:text-[2.95rem] font-semibold leading-[1.02] tracking-[-0.02em] text-[#fffaf3] term-glow-cream">
                      One clear next move.
                    </h1>
                    <p className="text-[13px] text-[#d2c3b5] leading-relaxed max-w-[580px]">
                      Upload the source, choose the mission, get producer decisions grounded in <span className="term-glow-amber font-medium">Afro House</span>, <span className="term-glow-amber font-medium">Afro-Tech</span> &amp; <span className="term-glow-amber font-medium">3-Step</span> craft, then back up and export the right versions.
                    </p>
                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => setView("projects")}
                        className="btn-wood-primary px-4 py-2 text-xs whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Start project
                      </button>
                      <button
                        type="button"
                        onClick={() => setCopilotOpen(true)}
                        className="btn-wood px-4 py-2 text-xs inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Sparkles size={13} className="text-[#f09248]" />
                        Ask Copilot
                      </button>
                      <button
                        type="button"
                        onClick={() => setView("integrations")}
                        className="btn-wood px-4 py-2 text-xs whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Drive, Gmail &amp; FL Cloud
                      </button>
                    </div>
                  </div>
                </section>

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

              {/* Right Column: Stereo Motion & Phase + Studio Queue */}
              <div className="flex flex-col gap-5 min-w-0">
                <section className="studio-surface p-5 space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-mono-tabular text-[10px] uppercase tracking-[0.12em] term-glow-amber">
                      Stereo Motion &amp; Phase
                    </p>
                    <button
                      type="button"
                      onClick={() => setView("mastering")}
                      className="text-[10.5px] font-mono-tabular text-[#d2c3b5] hover:text-[#f6a45b] hover:drop-shadow-[0_0_8px_rgba(240,146,72,0.45)] cursor-pointer transition-all"
                    >
                      Meters →
                    </button>
                  </div>
                  <div className="h-[132px] studio-meter-well flex items-center justify-center relative">
                    <svg width="96" height="96" viewBox="0 0 100 100" aria-hidden="true">
                      <defs>
                        <filter id="phaseGlow" x="-30%" y="-30%" width="160%" height="160%">
                          <feGaussianBlur stdDeviation="2.2" result="blur" />
                          <feMerge>
                            <feMergeNode in="blur" />
                            <feMergeNode in="SourceGraphic" />
                          </feMerge>
                        </filter>
                      </defs>
                      <circle cx="50" cy="50" r="44" fill="none" stroke="rgba(255,244,232,0.18)" strokeWidth="1" />
                      <circle cx="50" cy="50" r="24" fill="none" stroke="rgba(201,243,74,0.18)" strokeDasharray="3 3" strokeWidth="1" />
                      <line x1="50" y1="6" x2="50" y2="94" stroke="rgba(255,244,232,0.16)" strokeWidth="1" />
                      <line x1="6" y1="50" x2="94" y2="50" stroke="rgba(255,244,232,0.16)" strokeWidth="1" />
                      <path
                        d="M30 42 Q 50 18 72 44 T 38 72"
                        fill="none"
                        stroke="#f09248"
                        strokeWidth="2"
                        filter="url(#phaseGlow)"
                      />
                    </svg>
                    <span className="absolute bottom-2 right-2.5 font-mono-tabular text-[10px] font-semibold term-glow-signal">
                      {activeProject.phaseValue >= 0 ? "+" : ""}
                      {activeProject.phaseValue.toFixed(2)} PHASE
                    </span>
                  </div>
                  <div className="flex items-center justify-between font-mono-tabular text-[11px] text-[#fffaf3] pt-0.5">
                    <span>HEADROOM: <strong className="term-glow-amber">{activeProject.headroomDb.toFixed(1)} dB</strong></span>
                    <span>DYNAMICS: <strong className="term-glow-signal">{activeProject.dynamicsLu.toFixed(1)} LU</strong></span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setView("studio")}
                    className="w-full btn-wood py-1.5 text-xs cursor-pointer"
                  >
                    Open Live Meters &amp; Piano Roll
                  </button>
                </section>

                {jobsQueueCard}
              </div>
            </div>
          )}

          {view === "studio" && (
            <div className="space-y-5">
              <div className="border-b border-[#fdfaf6]/8 pb-3 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-[10px] font-mono-tabular uppercase tracking-[0.12em] text-[#e8863c] mb-1">
                    Studio Desk · Real-time Web Audio
                  </p>
                  <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#fdfaf6] tracking-tight">
                    Arrangement & pattern console
                  </h1>
                </div>
                <button
                  type="button"
                  onClick={() => setPresetModalOpen(true)}
                  className="px-3.5 py-2 rounded-[4px] bg-[#271f19] border border-[#e8863c]/40 text-[11px] font-mono-tabular font-semibold text-[#e8863c] hover:bg-[#e8863c] hover:text-[#15110d] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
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

              <LevelMeters
                variant="horizontal"
                isPlaying={isPlaying}
                onTogglePlay={togglePlay}
                targetHeadroomDb={activeProject.headroomDb}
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

              <PianoRoll bpm={bpm} swing={swing} onAskCopilot={askCopilotWithPrompt} />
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
              isPlaying={isPlaying}
              onTogglePlay={togglePlay}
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
              onOpenInstallModal={() => setInstallModalOpen(true)}
            />
          )}

          <div className="h-4" />
        </main>

        {/* Heritage Colophon Footer */}
        <footer className="bg-[#110d0a] border-t border-[#f8eee4]/10 px-4 sm:px-6 lg:px-10 h-10 flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-mono-tabular text-[#b8a89b]">
          <span>Nastor AI Studio · Lukulu Recordings · Ladysmith, South Africa</span>
          <span>
            Afro House · Afro-Tech · 3-Step · {authUser ? "Cloud Synced" : "Saved Locally"}
          </span>
        </footer>
      </div>

      {!copilotOpen && view !== "assistant" && (
        <button
          type="button"
          onClick={() => setCopilotOpen(true)}
          className="fixed bottom-12 right-5 z-40 h-9 px-3.5 rounded-[4px] bg-[#e8863c] text-[#15110d] font-semibold text-xs inline-flex items-center gap-1.5 shadow-lg hover:bg-[#f0954e] transition-colors cursor-pointer"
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

      <InstallAppModal open={installModalOpen} onClose={() => setInstallModalOpen(false)} />

      <OfflineIndicator />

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
