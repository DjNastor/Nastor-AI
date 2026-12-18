export type NavView =
  | "home"
  | "studio"
  | "projects"
  | "flbridge"
  | "library"
  | "presets"
  | "assistant"
  | "lyrics"
  | "prompts"
  | "coverart"
  | "calendar"
  | "reference"
  | "mastering"
  | "plugins"
  | "integrations"
  | "settings";

export type ChannelId = "kick" | "shaker" | "logdrum" | "vocal";

export interface PatternChannel {
  id: ChannelId;
  name: string;
  device: string;
  muted: boolean;
  solo: boolean;
  gain: number;
  stepsA: number[];
  stepsB: number[];
}

export interface TrackSection {
  id: string;
  label: string;
  startPct: number;
  widthPct: number;
  color: string;
  coachNote: string;
  jumpTargetId: string;
}

export interface QueueJob {
  id: string;
  title: string;
  subtitle: string;
  status: "live" | "done" | "wait";
}

export interface StudioProject {
  id: string;
  title: string;
  catalog: string;
  genre: "Afro House" | "Afro-Tech" | "3-Step";
  bpm: number;
  musicalKey: string;
  length: string;
  durationSec: number;
  goal: string;
  coverUrl?: string;
  sourceName: string;
  sourceType: "MP3" | "WAV" | "FLP" | "STEMS";
  headroomDb: number;
  dynamicsLu: number;
  phaseValue: number;
  waveform: number[];
  sections: TrackSection[];
  rightsConfirmed: boolean;
  notes?: string;
  updatedAt: string;
  audioObjectUrl?: string;
}

export interface StemFader {
  id: string;
  label: string;
  role: string;
  gain: number;
  pan: number;
  muted: boolean;
  solo: boolean;
}

export interface LibraryItem {
  id: string;
  title: string;
  category: "Sounds" | "Devices" | "Presets" | "Lessons";
  collection: "Cape Town drums" | "Organic percussion" | "Log drum studies" | "Vocal textures";
  bpm?: number;
  musicalKey?: string;
  description: string;
  previewChannel: ChannelId;
  tags: string[];
}

export interface ReferenceTrack {
  id: string;
  title: string;
  artist: string;
  source: "Local crate" | "Traxsource" | "Beatport" | "Splice";
  genre: "Afro House" | "Afro-Tech" | "3-Step";
  bpm: number;
  musicalKey: string;
  dynamicsLu: number;
  spacePercent: number;
  grooveScore: number;
  note: string;
}

export interface CopilotMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  timestamp: string;
}

export interface LyricDraft {
  id: string;
  title: string;
  language: string;
  mood: string;
  hooks: string[];
  verse: string[];
  chant: string;
  deliveryNotes: string;
  vocalChain: string;
  createdAt: string;
}

export interface PromptRecipe {
  id: string;
  title: string;
  category: "Sound Design" | "Arrangement" | "FL Studio" | "Remix Brief";
  prompt: string;
  breakdown: string[];
}

export interface AuditResult {
  summary: string;
  nextMoves: Array<{ action: string; detail: string; priority: string }>;
  stemPlan: string[];
  riskFlags: string[];
}

export interface HandoffCheckItem {
  id: string;
  label: string;
  category: "Session audit" | "Stemz ready" | "Mastering";
  done: boolean;
}

export interface CalendarEvent {
  id: string;
  title: string;
  eventType: "Session" | "Mix" | "Master" | "Release" | "Collab" | "Task";
  date: string;
  time?: string;
  projectId?: string;
  projectTitle?: string;
  notes?: string;
  status: "Planned" | "In Progress" | "Done";
}

export interface ChannelRoutingEntry {
  id: ChannelId;
  name: string;
  device: string;
  muted: boolean;
  solo: boolean;
  gain: number;
  mixerTrack: number;
  sendBus: "NONE" | "DRUM BUS" | "REVERB" | "DELAY" | "PARALLEL";
}

export interface VstPluginSlot {
  id: string;
  name: string;
  type: "EQ" | "Comp" | "Sat" | "Stereo" | "Delay" | "Limiter" | "Synth" | "FX";
  active: boolean;
  preset?: string;
  paramLabel: string;
  paramValue: number;
  unit: string;
}

export interface PresetItem {
  id: string;
  name: string;
  category: "Synth" | "Drums" | "Mix Chain" | "Mastering" | "Template" | "Effect";
  targetPlugin: string;
  genre?: string;
  musicalKey?: string;
  bpm?: number;
  swing?: number;
  notes?: string;
  channelRouting?: ChannelRoutingEntry[];
  vstConfig?: VstPluginSlot[];
}

export interface AlbumItem {
  id: string;
  title: string;
  catalog: string;
  format: "Album" | "EP" | "Single";
  releaseDate: string;
  status: "Concept" | "Recording" | "Mixing" | "Mastering" | "Released";
  trackIds: string[];
  notes?: string;
  createdAt: string;
}

export interface CoverPrompt {
  id: string;
  title: string;
  format: string;
  genre?: string;
  mood?: string;
  palette?: string;
  aspectRatio?: string;
  promptText: string;
  projectTitle?: string;
  createdAt: string;
}

export interface SoundProfile {
  producerName: string;
  preferredGenres: string[];
  targetBpmMin: number;
  targetBpmMax: number;
  preferredKeys: string;
  signatureInstruments: string;
  mixingNotes: string;
  avoidanceNotes: string;
}

export interface PublishingInfo {
  labelName: string;
  labelEmail: string;
  publishingEmail: string;
  artistEmail: string;
  publisherName: string;
  proOrg: string;
  ipiNumber: string;
  catalogPrefix: string;
  isrcPrefix: string;
  defaultSplits: string;
  territoryNotes: string;
}

export interface DecisionScoreResult {
  releaseReadyProb: number;
  releaseReadyConfidence: number;
  recommendedLane: string;
  laneConfidence: number;
  qualityScore: number;
  qualityMax: number;
  qualityLabel: string;
}
