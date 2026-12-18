import {
  HandoffCheckItem,
  LibraryItem,
  PatternChannel,
  PromptRecipe,
  QueueJob,
  ReferenceTrack,
  StemFader,
  StudioProject,
} from "../types/studio";

export const ASSETS = {
  avatar: "/assets/aistudio/825292212_28569443779362379_5571354953453033364_n_f7b5b6bb.jpg",
  vocalBooth: "/assets/aistudio/825292197_28569440119362745_8527757262035884525_n_be4951f2.jpg",
  artistArt: "/assets/aistudio/20b07396-a2a9-462b-8075-a1e08c587537_ede9e881.png",
  coverFindAWay: "/src/assets/images/cover_find_a_way_1797617935319.jpg",
  coverDigitalRetro: "/src/assets/images/cover_digital_retro_1797617936983.jpg",
  studioBanner: "/src/assets/images/studio_control_room_banner_1797617936786.jpg",
};

function makeWave(seed: number, count = 88): number[] {
  const arr: number[] = [];
  for (let i = 0; i < count; i++) {
    const pos = i / count;
    let env = 0.45;
    if (pos < 0.12) env = 0.25 + pos * 2.5;
    else if (pos < 0.34) env = 0.62;
    else if (pos < 0.51) env = 0.72;
    else if (pos < 0.66) env = 0.36;
    else if (pos < 0.89) env = 0.92;
    else env = 0.28 + (1 - pos) * 1.4;
    const ripple =
      Math.abs(Math.sin(i * 0.72 + seed)) * 0.34 +
      Math.abs(Math.cos(i * 1.9 + seed * 1.3)) * 0.18;
    const val = Math.max(12, Math.min(98, Math.round((env * 0.78 + ripple * 0.38) * 96)));
    arr.push(val);
  }
  return arr;
}

export const DEFAULT_PROJECTS: StudioProject[] = [
  {
    id: "find-a-way",
    title: "Find A Way",
    catalog: "Lukulu · Digital Retro",
    genre: "Afro House",
    bpm: 120,
    musicalKey: "A minor",
    length: "05:20",
    durationSec: 320,
    goal: "Release pack",
    coverUrl: ASSETS.coverFindAWay,
    sourceName: "Find_A_Way_v4_premaster.wav",
    sourceType: "WAV",
    headroomDb: -6.2,
    dynamicsLu: 10.8,
    phaseValue: 0.82,
    waveform: makeWave(1.2),
    rightsConfirmed: true,
    updatedAt: "Today · 14:20",
    sections: [
      {
        id: "intro",
        label: "Intro",
        startPct: 0,
        widthPct: 12,
        color: "#a95f35",
        coachNote: "Hold shaker low-pass closed for 8 bars so the first open hat lands with tension.",
        jumpTargetId: "foundation",
      },
      {
        id: "foundation",
        label: "Foundation",
        startPct: 12,
        widthPct: 22,
        color: "#e8863c",
        coachNote: "Anchor the four-on-the-floor kick at 52 Hz before introducing log-drum answers.",
        jumpTargetId: "vocal",
      },
      {
        id: "vocal",
        label: "Vocal",
        startPct: 34,
        widthPct: 17,
        color: "#e8863c",
        coachNote: "Keep vocal-air delay tucked at 1/4 dotted with -3 dB dip around 2.8 kHz.",
        jumpTargetId: "break",
      },
      {
        id: "break",
        label: "Break",
        startPct: 51,
        widthPct: 15,
        color: "#9b8c7c",
        coachNote: "Strip sub and ghost rim for 4 bars to widen the contrast entering the final peak.",
        jumpTargetId: "peak",
      },
      {
        id: "peak",
        label: "Peak",
        startPct: 66,
        widthPct: 23,
        color: "#c9f34a",
        coachNote: "Pull 12% density from the break so the final peak lands with more authority.",
        jumpTargetId: "break",
      },
      {
        id: "outro",
        label: "Outro",
        startPct: 89,
        widthPct: 11,
        color: "#8e2b18",
        coachNote: "Extend drum outro 16 bars for the DJ Extended mix with clean phrase markers.",
        jumpTargetId: "intro",
      },
    ],
  },
  {
    id: "digital-retro",
    title: "Digital Retro",
    catalog: "Lukulu · LKL014",
    genre: "Afro-Tech",
    bpm: 122,
    musicalKey: "F# minor",
    length: "06:12",
    durationSec: 372,
    goal: "Club extended",
    coverUrl: ASSETS.coverDigitalRetro,
    sourceName: "Digital_Retro_session.flp",
    sourceType: "FLP",
    headroomDb: -5.4,
    dynamicsLu: 9.6,
    phaseValue: 0.78,
    waveform: makeWave(4.1),
    rightsConfirmed: true,
    updatedAt: "Yesterday · 21:05",
    sections: [
      { id: "intro", label: "Intro", startPct: 0, widthPct: 16, color: "#a95f35", coachNote: "Start dry kick and analog hiss only; wait for bar 17 to bring rim.", jumpTargetId: "foundation" },
      { id: "foundation", label: "Foundation", startPct: 16, widthPct: 20, color: "#e8863c", coachNote: "Push shaker swing to 41% against tight straight sub pulses.", jumpTargetId: "vocal" },
      { id: "vocal", label: "Chant", startPct: 36, widthPct: 18, color: "#e8863c", coachNote: "Automate resonant filter sweep every 8 bars instead of adding fills.", jumpTargetId: "break" },
      { id: "break", label: "Break", startPct: 54, widthPct: 14, color: "#9b8c7c", coachNote: "Cut kick 2 bars early for a sharper floor lock-in.", jumpTargetId: "peak" },
      { id: "peak", label: "Peak", startPct: 68, widthPct: 20, color: "#c9f34a", coachNote: "Bring muted copper synth drone up +2.5 dB through tape saturation.", jumpTargetId: "break" },
      { id: "outro", label: "Outro", startPct: 88, widthPct: 12, color: "#8e2b18", coachNote: "Loop woody percussion stem cleanly for 32-bar DJ blend.", jumpTargetId: "intro" },
    ],
  },
  {
    id: "emakhosini-dusk",
    title: "Emakhosini Dusk",
    catalog: "Lukulu · Sketch",
    genre: "3-Step",
    bpm: 116,
    musicalKey: "D minor",
    length: "04:48",
    durationSec: 288,
    goal: "Finish MP3 idea",
    coverUrl: ASSETS.artistArt,
    sourceName: "Emakhosini_voice_memo.mp3",
    sourceType: "MP3",
    headroomDb: -7.1,
    dynamicsLu: 11.4,
    phaseValue: 0.88,
    waveform: makeWave(7.6),
    rightsConfirmed: true,
    updatedAt: "3 days ago",
    sections: [
      { id: "intro", label: "Intro", startPct: 0, widthPct: 14, color: "#a95f35", coachNote: "Open with field texture and soft log-drum pickup note.", jumpTargetId: "foundation" },
      { id: "foundation", label: "3-Step", startPct: 14, widthPct: 24, color: "#e8863c", coachNote: "Three-kick pocket should leave beat 4 open for ghost conga answer.", jumpTargetId: "vocal" },
      { id: "vocal", label: "Vocal", startPct: 38, widthPct: 18, color: "#e8863c", coachNote: "Pair dry spoken isiZulu phrase with reversed airy tail.", jumpTargetId: "break" },
      { id: "break", label: "Break", startPct: 56, widthPct: 14, color: "#9b8c7c", coachNote: "Drop low-end cleanly; keep warm Rhodes harmonic bed breathing.", jumpTargetId: "peak" },
      { id: "peak", label: "Peak", startPct: 70, widthPct: 19, color: "#c9f34a", coachNote: "Slide second log drum octave up once per 8-bar turnaround.", jumpTargetId: "break" },
      { id: "outro", label: "Outro", startPct: 89, widthPct: 11, color: "#8e2b18", coachNote: "Let delay tail ring into silence over the final 4 bars.", jumpTargetId: "intro" },
    ],
  },
];

export const PATTERN_PRESETS: Record<
  "Afro House" | "Afro-Tech" | "3-Step",
  { bpm: number; swing: number; channels: PatternChannel[] }
> = {
  "Afro House": {
    bpm: 120,
    swing: 38,
    channels: [
      {
        id: "kick",
        name: "Foundation kick",
        device: "Kong",
        muted: false,
        solo: false,
        gain: 0.9,
        stepsA: [1, 0, 0, 0, 0.92, 0, 0, 0, 0.98, 0, 0, 0, 0.94, 0, 0, 0],
        stepsB: [1, 0, 0, 0, 0.92, 0, 0, 0, 0.98, 0, 0, 0, 0.94, 0, 0.42, 0],
      },
      {
        id: "shaker",
        name: "Shaker pocket",
        device: "Dr. Octo Rex",
        muted: false,
        solo: false,
        gain: 0.65,
        stepsA: [0.35, 0, 0.82, 0.28, 0, 0, 0.85, 0, 0.34, 0, 0.84, 0.3, 0, 0, 0.8, 0],
        stepsB: [0.35, 0.26, 0.82, 0.28, 0.3, 0, 0.86, 0.32, 0.36, 0, 0.85, 0.3, 0.25, 0, 0.88, 0.38],
      },
      {
        id: "logdrum",
        name: "Log drum",
        device: "Mimic",
        muted: false,
        solo: false,
        gain: 0.78,
        stepsA: [0, 0, 0, 0.72, 0, 0, 0.45, 0, 0, 0, 0, 0, 0, 0.84, 0, 0],
        stepsB: [0, 0, 0, 0.74, 0, 0, 0.52, 0, 0, 0, 0.62, 0, 0, 0.86, 0, 0.38],
      },
      {
        id: "vocal",
        name: "Vocal air",
        device: "Grain",
        muted: false,
        solo: false,
        gain: 0.62,
        stepsA: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.78, 0, 0, 0, 0, 0.46],
        stepsB: [0.58, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.78, 0, 0, 0, 0.4, 0],
      },
    ],
  },
  "Afro-Tech": {
    bpm: 122,
    swing: 32,
    channels: [
      {
        id: "kick",
        name: "Foundation kick",
        device: "Kong",
        muted: false,
        solo: false,
        gain: 0.94,
        stepsA: [1, 0, 0, 0, 0.96, 0, 0, 0, 1, 0, 0, 0, 0.96, 0, 0, 0],
        stepsB: [1, 0, 0, 0, 0.96, 0, 0, 0.36, 1, 0, 0, 0, 0.96, 0, 0, 0.32],
      },
      {
        id: "shaker",
        name: "Shaker pocket",
        device: "Dr. Octo Rex",
        muted: false,
        solo: false,
        gain: 0.68,
        stepsA: [0, 0.25, 0.86, 0, 0.32, 0, 0.9, 0.28, 0, 0.3, 0.88, 0, 0.34, 0, 0.92, 0.3],
        stepsB: [0.3, 0.25, 0.88, 0.32, 0.3, 0.22, 0.9, 0.28, 0.3, 0.3, 0.88, 0.32, 0.34, 0, 0.92, 0.44],
      },
      {
        id: "logdrum",
        name: "Log drum",
        device: "Mimic",
        muted: false,
        solo: false,
        gain: 0.74,
        stepsA: [0, 0, 0.56, 0, 0, 0.76, 0, 0, 0, 0, 0.52, 0, 0, 0, 0.82, 0],
        stepsB: [0, 0, 0.56, 0, 0, 0.8, 0, 0.4, 0, 0, 0.55, 0, 0, 0.7, 0.84, 0],
      },
      {
        id: "vocal",
        name: "Vocal air",
        device: "Grain",
        muted: false,
        solo: false,
        gain: 0.58,
        stepsA: [0, 0, 0, 0, 0.68, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.72, 0],
        stepsB: [0, 0, 0, 0, 0.68, 0, 0, 0, 0, 0, 0, 0, 0.62, 0, 0, 0],
      },
    ],
  },
  "3-Step": {
    bpm: 116,
    swing: 46,
    channels: [
      {
        id: "kick",
        name: "Foundation kick",
        device: "Kong",
        muted: false,
        solo: false,
        gain: 0.92,
        stepsA: [1, 0, 0, 0, 0.9, 0, 0, 0, 0.95, 0, 0, 0, 0, 0, 0.4, 0],
        stepsB: [1, 0, 0, 0, 0.9, 0, 0, 0, 0.96, 0, 0, 0.35, 0, 0, 0.48, 0],
      },
      {
        id: "shaker",
        name: "Shaker pocket",
        device: "Dr. Octo Rex",
        muted: false,
        solo: false,
        gain: 0.66,
        stepsA: [0.34, 0, 0.78, 0.36, 0, 0.28, 0.84, 0, 0.32, 0, 0.78, 0.34, 0.28, 0, 0.82, 0.3],
        stepsB: [0.34, 0.24, 0.8, 0.36, 0, 0.34, 0.86, 0.28, 0.32, 0, 0.8, 0.34, 0.38, 0, 0.86, 0.42],
      },
      {
        id: "logdrum",
        name: "Log drum",
        device: "Mimic",
        muted: false,
        solo: false,
        gain: 0.84,
        stepsA: [0, 0, 0, 0, 0, 0, 0.72, 0, 0, 0, 0, 0.6, 0.86, 0, 0, 0.46],
        stepsB: [0, 0, 0, 0.44, 0, 0, 0.72, 0, 0, 0, 0, 0.66, 0.88, 0, 0.56, 0.46],
      },
      {
        id: "vocal",
        name: "Vocal air",
        device: "Grain",
        muted: false,
        solo: false,
        gain: 0.64,
        stepsA: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.74, 0, 0, 0, 0, 0],
        stepsB: [0, 0, 0, 0, 0, 0, 0, 0.58, 0, 0, 0.74, 0, 0, 0, 0, 0.48],
      },
    ],
  },
};

export const INITIAL_JOBS: QueueJob[] = [
  {
    id: "j1",
    title: "Find A Way reference map",
    subtitle: "Structure and tonal balance · local analysis",
    status: "live",
  },
  {
    id: "j2",
    title: "Digital Retro stemz",
    subtitle: "Drums, bass, music, vocal, FX groups",
    status: "done",
  },
  {
    id: "j3",
    title: "MP3 idea finisher",
    subtitle: "Arrangement, missing parts and mix decisions",
    status: "wait",
  },
];

export const INITIAL_STEMS: StemFader[] = [
  { id: "drums", label: "Drums", role: "Kick, shakers, rims, congas", gain: 0.84, pan: 0, muted: false, solo: false },
  { id: "bass", label: "Bass", role: "Sub anchor & log drum", gain: 0.8, pan: 0, muted: false, solo: false },
  { id: "music", label: "Music", role: "Chords, pads, analog drone", gain: 0.68, pan: -0.1, muted: false, solo: false },
  { id: "vocal", label: "Vocal", role: "Chant, call & air tails", gain: 0.74, pan: 0.08, muted: false, solo: false },
  { id: "fx", label: "FX", role: "Risers, room noise, throws", gain: 0.52, pan: 0.14, muted: false, solo: false },
];

export const LIBRARY_ITEMS: LibraryItem[] = [
  { id: "l1", title: "Lukulu Round Kick 52Hz", category: "Sounds", collection: "Cape Town drums", bpm: 120, description: "Warm analog punch tuned to A0 with controlled sub tail for club systems.", previewChannel: "kick", tags: ["Afro House", "Sub", "Analog"] },
  { id: "l2", title: "Drakensberg Cane Shaker", category: "Sounds", collection: "Organic percussion", bpm: 120, description: "Human-played 16th cane shaker loop with natural offbeat accent swell.", previewChannel: "shaker", tags: ["Organic", "Swung", "Pocket"] },
  { id: "l3", title: "Ladysmith Log A-Minor", category: "Presets", collection: "Log drum studies", bpm: 118, musicalKey: "A minor", description: "Woody attack log drum patch with short decay and subtle tape drive.", previewChannel: "logdrum", tags: ["3-Step", "Tonal", "Bass"] },
  { id: "l4", title: "Breath Choir Air Pad", category: "Presets", collection: "Vocal textures", musicalKey: "A minor", description: "Soft formant-filtered minor chord breath ideal for 8-bar transitions.", previewChannel: "vocal", tags: ["Texture", "Atmosphere", "Break"] },
  { id: "l5", title: "Kong Club Pocket Kit", category: "Devices", collection: "Cape Town drums", bpm: 122, description: "Balanced 4-bus drum instrument routed with gentle bus glue compression.", previewChannel: "kick", tags: ["Bus", "Afro-Tech", "FL Ready"] },
  { id: "l6", title: "Dotted Rim Echo Chain", category: "Devices", collection: "Organic percussion", bpm: 120, description: "High-passed stereo ping-pong delay creating open-air rhythmic answers.", previewChannel: "shaker", tags: ["Delay", "Space", "Stereo"] },
  { id: "l7", title: "3-Step Tension Lesson", category: "Lessons", collection: "Log drum studies", bpm: 116, description: "Why omitting kick 4 creates emotional pull and lets the log drum breathe.", previewChannel: "logdrum", tags: ["Arrangement", "Groove"] },
  { id: "l8", title: "Late-Night Hook Pacing", category: "Lessons", collection: "Vocal textures", bpm: 120, description: "Structuring repetitive isiZulu mantras across 16-bar Afro House phrases.", previewChannel: "vocal", tags: ["Vocal", "Mix"] },
];

export const REFERENCE_TRACKS: ReferenceTrack[] = [
  { id: "r1", title: "Find A Way (DNA Target)", artist: "DJ Nastor", source: "Local crate", genre: "Afro House", bpm: 120, musicalKey: "A minor", dynamicsLu: 10.8, spacePercent: 77, grooveScore: 96, note: "Warm four-on-the-floor anchor with restrained percussion and breathable vocal tails." },
  { id: "r2", title: "Izulu Lasekuseni (Dub)", artist: "KZN Collective", source: "Traxsource", genre: "Afro House", bpm: 121, musicalKey: "G minor", dynamicsLu: 10.2, spacePercent: 74, grooveScore: 92, note: "Clean shaker pocket leaves generous midrange room for organic flute & chant hits." },
  { id: "r3", title: "Copper Pulse 04", artist: "Sphiwe & Co.", source: "Beatport", genre: "Afro-Tech", bpm: 123, musicalKey: "F# minor", dynamicsLu: 9.4, spacePercent: 69, grooveScore: 90, note: "Hypnotic 16-bar filter automation drives momentum with zero EDM drop cliché." },
  { id: "r4", title: "Midnight Tugela Loop", artist: "Lukulu Vault", source: "Splice", genre: "3-Step", bpm: 116, musicalKey: "D minor", dynamicsLu: 11.5, spacePercent: 81, grooveScore: 94, note: "Open 4th-beat negative space lets woody log drum bounce with heavy warmth." },
];

export const PROMPT_RECIPES: PromptRecipe[] = [
  {
    id: "p1",
    title: "Woody Log Drum Call & Response",
    category: "Sound Design",
    prompt: "Build a restrained South African log drum bass pattern in A minor at 120 BPM with 38% swing. Place woody ghost notes on offbeats only, leaving beat 1 clean for the foundation kick.",
    breakdown: [
      "Tune transient body to A1/E2 with pitch drop from 240 Hz in 32 ms.",
      "High-pass non-sub layer at 95 Hz to prevent kick mud.",
      "Apply short room plate (0.45 s) at 14% wet for organic depth.",
      "Automate velocity between 48% and 86% across 4-bar loops.",
    ],
  },
  {
    id: "p2",
    title: "DJ Extended 16-Bar Phrase Map",
    category: "Arrangement",
    prompt: "Stretch the Afro House radio edit into a 6:30 DJ Extended club mix. Keep the opening 32 bars drum-and-shaker clean, pull 12% break density, and land the final peak for 48 bars.",
    breakdown: [
      "Bars 1–32: Intro kick + shaker low-pass sweep.",
      "Bars 33–64: Bring in rim answer and vocal breath motif.",
      "Bars 97–112: Strip sub 4 bars before main peak entrance.",
      "Final 32 bars: Clean percussion outro for harmonic deck mixing.",
    ],
  },
  {
    id: "p3",
    title: "FL Studio Safe Stemz Prep",
    category: "FL Studio",
    prompt: "Prepare a non-destructive release pack audit: group mixer channels into Drums, Bass, Music, Vocal, and FX buses, check −6.0 dB premaster headroom, and freeze third-party CPU-heavy FX.",
    breakdown: [
      "Disable master limiter before bouncing individual stem groups.",
      "Export 24-bit / 48 kHz WAVs starting precisely at bar 1 beat 1.",
      "Log any missing sample paths or non-stock plugins inside audit.json.",
      "Archive original .flp untouched before creating remix package.",
    ],
  },
  {
    id: "p4",
    title: "3-Step Late-Night Flip",
    category: "Remix Brief",
    prompt: "Rework a straight four-on-the-floor Afro House demo into a hypnotic 116 BPM 3-Step pocket. Drop the 4th kick per bar, double swing to 46%, and add warm Rhodes echo answers.",
    breakdown: [
      "Remove kick hit on beat 4; insert muted conga ghost on 4e.",
      "Keep vocal chant sparse every 8 bars with long stereo tail.",
      "Shift shaker accent toward beat 2 and 3 offbeats.",
      "Target dynamic range of 10.5–11.5 LU for open-air bounce.",
    ],
  },
];

export const INITIAL_HANDOFF_CHECKLIST: HandoffCheckItem[] = [
  { id: "c1", label: "Confirm BPM, key, and clean 8/16-bar arrangement markers", category: "Session audit", done: true },
  { id: "c2", label: "Scan for missing sample paths and risky third-party plugins", category: "Session audit", done: false },
  { id: "c3", label: "Confirm rights ownership or remix clearance before transforming", category: "Session audit", done: true },
  { id: "c4", label: "Group mixer routing into Drums, Bass, Music, Vocal, and FX", category: "Stemz ready", done: true },
  { id: "c5", label: "Bypass master limiter and confirm −6.0 dB headroom on premaster", category: "Stemz ready", done: false },
  { id: "c6", label: "Verify mono sub compatibility below 120 Hz and phase > +0.7", category: "Mastering", done: true },
  { id: "c7", label: "Check DJ Extended intro/outro phrase alignment for club mixing", category: "Mastering", done: false },
];

export function computePatternStats(channels: PatternChannel[], bpm: number, swing: number) {
  const activeCount = channels.reduce(
    (sum, c) => sum + c.stepsA.filter((v) => v > 0).length,
    0
  );
  const totalSlots = channels.length * 16;
  const spacePercent = Math.round(((totalSlots - activeCount) / totalSlots) * 100);

  const ghostCount = channels.reduce(
    (sum, c) => sum + c.stepsA.filter((v) => v > 0 && v < 0.55).length,
    0
  );

  const kickHits = channels.find((c) => c.id === "kick")?.stepsA.filter((v) => v >= 0.7).length ?? 0;
  const anchorBonus = kickHits >= 3 ? 28 : 12;
  const spaceBonus = spacePercent >= 62 && spacePercent <= 84 ? 32 : 18;
  const ghostBonus = Math.min(20, ghostCount * 4);
  const swingBonus = swing >= 24 && swing <= 52 ? 20 : 12;

  const grooveScore = Math.min(100, anchorBonus + spaceBonus + ghostBonus + swingBonus);
  const tempoFit = bpm >= 114 && bpm <= 124 ? 16 : 6;
  const nastorFit = Math.min(99, Math.round(grooveScore * 0.8 + tempoFit));

  const activeVelocities = channels.flatMap((c) => c.stepsA.filter((v) => v > 0));
  const avgVelocity = activeVelocities.length
    ? Math.round((activeVelocities.reduce((a, b) => a + b, 0) / activeVelocities.length) * 100)
    : 0;

  return {
    activeCount,
    spacePercent,
    ghostCount,
    grooveScore,
    nastorFit,
    avgVelocity,
  };
}
