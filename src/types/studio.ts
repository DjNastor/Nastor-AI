export type NavView =
  | "home"
  | "studio"
  | "projects"
  | "library"
  | "assistant"
  | "lyrics"
  | "prompts"
  | "reference"
  | "mastering"
  | "connections";

export type ChannelId = "kick" | "shaker" | "logdrum" | "vocal";

export interface PatternChannel {
  id: ChannelId;
  name: string;
  device: string;
  muted: boolean;
  solo: boolean;
  gain: number; // 0..1
  stepsA: number[]; // 16 velocities (0 = off, 0.25..1 = velocity)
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
  updatedAt: string;
  audioObjectUrl?: string;
}

export interface StemFader {
  id: string;
  label: string;
  role: string;
  gain: number; // 0..1
  pan: number; // -1..1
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
