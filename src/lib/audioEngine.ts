import { ChannelId, PatternChannel } from "../types/studio";

/**
 * Web Audio synthesis & offline WAV bounce engine for Nastor AI Studio.
 * Produces warm, organic Afro House / Afro-Tech / 3-Step drum & log-drum audio.
 */
class NastorAudioEngine {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private analyserL: AnalyserNode | null = null;
  private analyserR: AnalyserNode | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private timerId: number | null = null;
  private currentStep = 0;
  private playing = false;

  private ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.82;
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.78;
      // Stereo tap for 60fps peak & RMS level meters
      const splitter = this.ctx.createChannelSplitter(2);
      this.analyserL = this.ctx.createAnalyser();
      this.analyserR = this.ctx.createAnalyser();
      this.analyserL.fftSize = 512;
      this.analyserR.fftSize = 512;
      this.analyserL.smoothingTimeConstant = 0.2;
      this.analyserR.smoothingTimeConstant = 0.2;
      this.masterGain.connect(this.analyser);
      this.masterGain.connect(splitter);
      splitter.connect(this.analyserL, 0);
      splitter.connect(this.analyserR, 1);
      this.analyser.connect(this.ctx.destination);
      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  private createNoiseBuffer(ctx: BaseAudioContext): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * 0.25);
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  public getAnalyser(): AnalyserNode | null {
    return this.analyser;
  }

  public getStereoAnalysers(): { left: AnalyserNode; right: AnalyserNode } | null {
    if (!this.analyserL || !this.analyserR) return null;
    return { left: this.analyserL, right: this.analyserR };
  }

  public setMasterGain(val: number) {
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(Math.max(0, Math.min(1, val)), this.ctx.currentTime, 0.02);
    }
  }

  public previewHit(channel: ChannelId, velocity = 0.85, stepIndex = 0) {
    this.ensureContext();
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    this.triggerChannel(this.ctx, this.masterGain, this.noiseBuffer, channel, velocity, this.ctx.currentTime + 0.01, stepIndex);
  }

  private triggerChannel(
    ctx: BaseAudioContext,
    dest: AudioNode,
    noiseBuf: AudioBuffer,
    channel: ChannelId,
    velocity: number,
    time: number,
    stepIndex: number
  ) {
    if (velocity <= 0) return;

    if (channel === "kick") {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(148, time);
      osc.frequency.exponentialRampToValueAtTime(48, time + 0.065);
      osc.frequency.exponentialRampToValueAtTime(39, time + 0.24);
      gain.gain.setValueAtTime(0.001, time);
      gain.gain.linearRampToValueAtTime(0.88 * velocity, time + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.29);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(time);
      osc.stop(time + 0.31);

      // Subtle warm click transient
      const click = ctx.createOscillator();
      const clickGain = ctx.createGain();
      click.type = "triangle";
      click.frequency.setValueAtTime(220, time);
      click.frequency.exponentialRampToValueAtTime(70, time + 0.016);
      clickGain.gain.setValueAtTime(0.24 * velocity, time);
      clickGain.gain.exponentialRampToValueAtTime(0.001, time + 0.02);
      click.connect(clickGain);
      clickGain.connect(dest);
      click.start(time);
      click.stop(time + 0.025);
    } else if (channel === "shaker") {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(stepIndex % 2 === 0 ? 5400 : 6800, time);
      filter.Q.value = 1.6;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, time);
      gain.gain.linearRampToValueAtTime(0.28 * velocity, time + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, time + (velocity > 0.6 ? 0.095 : 0.05));
      src.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      src.start(time);
      src.stop(time + 0.11);
    } else if (channel === "logdrum") {
      // Authentic A-minor pentatonic log drum phrasing
      const freqs = [110, 98, 130.81, 82.41];
      const base = freqs[Math.floor(stepIndex / 4) % freqs.length];
      const osc = ctx.createOscillator();
      const body = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      body.type = "sine";
      osc.frequency.setValueAtTime(base * 2.15, time);
      osc.frequency.exponentialRampToValueAtTime(base, time + 0.036);
      body.frequency.setValueAtTime(base, time);
      gain.gain.setValueAtTime(0.001, time);
      gain.gain.linearRampToValueAtTime(0.55 * velocity, time + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.24);
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(620, time);
      filter.frequency.exponentialRampToValueAtTime(210, time + 0.2);
      osc.connect(filter);
      body.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      osc.start(time);
      body.start(time);
      osc.stop(time + 0.26);
      body.stop(time + 0.26);
    } else if (channel === "vocal") {
      // Warm airy A minor chord breath pad
      const chord = [220, 261.63, 329.63, 392];
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(stepIndex >= 8 ? 1050 : 820, time);
      filter.Q.value = 1.4;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, time);
      gain.gain.linearRampToValueAtTime(0.16 * velocity, time + 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.56);
      filter.connect(gain);
      gain.connect(dest);
      chord.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        osc.type = idx % 2 === 0 ? "sawtooth" : "triangle";
        osc.frequency.setValueAtTime(f * (stepIndex >= 12 ? 0.89 : 1), time);
        osc.detune.setValueAtTime((idx - 1.5) * 6, time);
        osc.connect(filter);
        osc.start(time);
        osc.stop(time + 0.58);
      });
    }
  }

  public startSequencer(
    getState: () => { bpm: number; swing: number; channels: PatternChannel[]; activeSlot: "A" | "B" },
    onStep: (step: number) => void
  ) {
    this.stopSequencer();
    this.ensureContext();
    this.playing = true;
    this.currentStep = 0;

    const tick = () => {
      if (!this.playing || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
      const { bpm, swing, channels, activeSlot } = getState();
      const stepDurMs = (60 / Math.max(80, Math.min(160, bpm)) / 4) * 1000;
      const isOffbeat = this.currentStep % 2 === 1;
      const swingShiftSec = isOffbeat ? ((swing / 100) * 0.24 * stepDurMs) / 1000 : 0;

      const anySolo = channels.some((c) => c.solo);
      const triggerTime = this.ctx.currentTime + 0.015 + swingShiftSec;
      for (const ch of channels) {
        const audible = anySolo ? ch.solo : !ch.muted;
        if (!audible) continue;
        const steps = activeSlot === "A" ? ch.stepsA : ch.stepsB;
        const vel = steps[this.currentStep] ?? 0;
        if (vel > 0) {
          this.triggerChannel(
            this.ctx,
            this.masterGain,
            this.noiseBuffer,
            ch.id,
            vel * ch.gain,
            triggerTime,
            this.currentStep
          );
        }
      }

      onStep(this.currentStep);
      this.currentStep = (this.currentStep + 1) % 16;
      this.timerId = window.setTimeout(tick, stepDurMs);
    };

    tick();
  }

  public stopSequencer() {
    this.playing = false;
    if (this.timerId !== null) {
      window.clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  public async renderPatternToWavBlob(
    bpm: number,
    swing: number,
    channels: PatternChannel[],
    activeSlot: "A" | "B",
    bars = 2
  ): Promise<Blob> {
    const sampleRate = 44100;
    const stepDurSec = 60 / Math.max(80, Math.min(160, bpm)) / 4;
    const totalSteps = bars * 16;
    const durationSec = totalSteps * stepDurSec + 0.8;
    const offline = new OfflineAudioContext(2, Math.ceil(durationSec * sampleRate), sampleRate);
    const noiseBuf = this.createNoiseBuffer(offline);
    const master = offline.createGain();
    master.gain.value = 0.85;
    master.connect(offline.destination);
    const anySolo = channels.some((c) => c.solo);

    for (let s = 0; s < totalSteps; s++) {
      const idx = s % 16;
      const swingShift = idx % 2 === 1 ? (swing / 100) * 0.24 * stepDurSec : 0;
      const time = s * stepDurSec + swingShift;
      for (const ch of channels) {
        const audible = anySolo ? ch.solo : !ch.muted;
        if (!audible) continue;
        const steps = activeSlot === "A" ? ch.stepsA : ch.stepsB;
        const vel = steps[idx] ?? 0;
        if (vel > 0) {
          this.triggerChannel(offline, master, noiseBuf, ch.id, vel * ch.gain, time, idx);
        }
      }
    }

    const rendered = await offline.startRendering();
    return encodeAudioBufferToWav(rendered);
  }
  public playNote(midiNote: number, velocity = 0.75, durationSec = 0.35) {
    this.ensureContext();
    if (!this.ctx || !this.masterGain) return;
    const freq = 440 * Math.pow(2, (midiNote - 69) / 12);
    const now = this.ctx.currentTime + 0.005;
    const osc = this.ctx.createOscillator();
    const sub = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = "triangle";
    sub.type = "sine";
    osc.frequency.setValueAtTime(freq, now);
    sub.frequency.setValueAtTime(freq * 0.5, now);
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(Math.min(4800, freq * 4.2), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(240, freq * 1.4), now + durationSec);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.28 * velocity, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);
    osc.connect(filter);
    sub.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    sub.start(now);
    osc.stop(now + durationSec + 0.02);
    sub.stop(now + durationSec + 0.02);
  }

  public playChord(midiNotes: number[], velocity = 0.55, durationSec = 0.85) {
    for (const note of midiNotes) {
      this.playNote(note, velocity / Math.max(1, midiNotes.length * 0.45), durationSec);
    }
  }
}

/* ============================================================================
 * Standard MIDI File (Format 0 & Format 1) Binary Exporter
 * ============================================================================ */
interface MidiEvent {
  tick: number;
  status: number;
  data1: number;
  data2: number;
}

export interface PatternMidiExportOptions {
  swing?: number;
  bars?: 1 | 2 | 4;
  arrangeAB?: boolean;
  format?: 0 | 1;
  channelFilterId?: ChannelId;
  includeMuted?: boolean;
}

export interface NotesMidiExportOptions {
  swing?: number;
  bars?: 1 | 2 | 4;
  trackName?: string;
  midiChannel?: number;
}

const PPQ = 480;
const STEP_TICKS = 120; // 16th note at 480 PPQ

function writeVarLen(val: number): number[] {
  let v = Math.max(0, Math.round(val));
  let buffer = v & 0x7f;
  const out: number[] = [];
  while ((v >>= 7)) {
    buffer <<= 8;
    buffer |= (v & 0x7f) | 0x80;
  }
  while (true) {
    out.push(buffer & 0xff);
    if (buffer & 0x80) buffer >>= 8;
    else break;
  }
  return out;
}

function encodeAsciiMetaText(metaType: number, text: string): number[] {
  const clean = text.replace(/[^\x20-\x7e]/g, "").slice(0, 64) || "Track";
  const bytes = Array.from(clean).map((c) => c.charCodeAt(0));
  return [0x00, 0xff, metaType, ...writeVarLen(bytes.length), ...bytes];
}

function buildTrackChunk(bytes: number[]): number[] {
  const len = bytes.length;
  return [
    0x4d, 0x54, 0x72, 0x6b, // MTrk
    (len >> 24) & 0xff,
    (len >> 16) & 0xff,
    (len >> 8) & 0xff,
    len & 0xff,
    ...bytes,
  ];
}

function buildTempoAndTimeSigBytes(bpm: number): number[] {
  const mpqn = Math.round(60_000_000 / Math.max(60, Math.min(200, bpm)));
  return [
    // Time signature 4/4, 24 MIDI clocks/metronome tick, 8 32nd-notes/quarter
    0x00, 0xff, 0x58, 0x04, 0x04, 0x02, 0x18, 0x08,
    // Set Tempo
    0x00, 0xff, 0x51, 0x03, (mpqn >> 16) & 0xff, (mpqn >> 8) & 0xff, mpqn & 0xff,
  ];
}

function serializeEventsTrack(
  events: MidiEvent[],
  trackName: string,
  includeTempo: boolean,
  bpm: number
): number[] {
  const sorted = [...events].sort((a, b) => a.tick - b.tick || a.status - b.status);
  const trackBytes: number[] = [];

  trackBytes.push(...encodeAsciiMetaText(0x03, trackName));
  if (includeTempo) {
    trackBytes.push(...buildTempoAndTimeSigBytes(bpm));
  }

  let lastTick = 0;
  for (const ev of sorted) {
    const tick = Math.max(0, Math.round(ev.tick));
    const delta = Math.max(0, tick - lastTick);
    lastTick = tick;
    trackBytes.push(...writeVarLen(delta), ev.status, ev.data1 & 0x7f, ev.data2 & 0x7f);
  }
  // End of track
  trackBytes.push(0x00, 0xff, 0x2f, 0x00);
  return buildTrackChunk(trackBytes);
}

function buildMidiBlob(
  bpm: number,
  events: MidiEvent[],
  trackName = "Nastor Studio Track"
): Blob {
  const header = [
    0x4d, 0x54, 0x68, 0x64, // MThd
    0x00, 0x00, 0x00, 0x06, // length 6
    0x00, 0x00,             // format 0 (single track)
    0x00, 0x01,             // 1 track
    (PPQ >> 8) & 0xff, PPQ & 0xff,
  ];
  const chunk = serializeEventsTrack(events, trackName, true, bpm);
  return new Blob([new Uint8Array([...header, ...chunk])], {
    type: "audio/midi",
  });
}

function buildMultiTrackMidiBlob(
  bpm: number,
  tracks: Array<{ name: string; events: MidiEvent[] }>,
  conductorName = "Nastor AI Studio Tempo"
): Blob {
  const tempoBytes: number[] = [
    ...encodeAsciiMetaText(0x03, conductorName),
    ...buildTempoAndTimeSigBytes(bpm),
    0x00, 0xff, 0x2f, 0x00,
  ];
  const chunks: number[][] = [buildTrackChunk(tempoBytes)];
  for (const tr of tracks) {
    chunks.push(serializeEventsTrack(tr.events, tr.name, false, bpm));
  }
  const trackCount = chunks.length;
  const header = [
    0x4d, 0x54, 0x68, 0x64, // MThd
    0x00, 0x00, 0x00, 0x06, // length 6
    0x00, 0x01,             // format 1 (multi-track)
    (trackCount >> 8) & 0xff, trackCount & 0xff,
    (PPQ >> 8) & 0xff, PPQ & 0xff,
  ];
  return new Blob([new Uint8Array([...header, ...chunks.flat()])], {
    type: "audio/midi",
  });
}

function swingOffsetTicks(stepInBar: number, swingPct = 0): number {
  if (swingPct <= 0 || stepInBar % 2 === 0) return 0;
  return Math.round((Math.max(0, Math.min(65, swingPct)) / 100) * 0.24 * STEP_TICKS);
}

export function exportPatternToMidiBlob(
  bpm: number,
  channels: PatternChannel[],
  activeSlot: "A" | "B",
  options: PatternMidiExportOptions = {}
): Blob {
  const {
    swing = 0,
    bars = 1,
    arrangeAB = false,
    format = 1,
    channelFilterId,
    includeMuted = false,
  } = options;

  const logDrumNotes = [45, 43, 48, 40]; // A2, G2, C3, E2 matching synthesis phrasing
  const noteMap: Record<ChannelId, number> = {
    kick: 36,    // C3 / C1 GM Bass Drum
    shaker: 42,  // F#3 / F#1 Closed Hat / Shaker
    logdrum: 45, // A2 Log Drum anchor
    vocal: 60,   // C5 / C3 Vocal Chop
  };

  const anySolo = channels.some((c) => c.solo);
  const selectedChannels = channels.filter((ch) => {
    if (channelFilterId) return ch.id === channelFilterId;
    if (includeMuted) return true;
    return anySolo ? ch.solo : !ch.muted;
  });

  const activeList = selectedChannels.length > 0 ? selectedChannels : channels;
  const totalBars = arrangeAB && bars === 1 ? 2 : bars;

  const buildChannelEvents = (ch: PatternChannel, forceMidiChannel?: number): MidiEvent[] => {
    const events: MidiEvent[] = [];
    const chByte =
      forceMidiChannel !== undefined
        ? forceMidiChannel & 0x0f
        : ch.id === "logdrum" || ch.id === "vocal"
        ? 0
        : 9;

    for (let bar = 0; bar < totalBars; bar++) {
      const useB = arrangeAB ? bar % 2 === 1 : activeSlot === "B";
      const steps = useB ? ch.stepsB : ch.stepsA;
      const barBaseTick = bar * 16 * STEP_TICKS;

      steps.forEach((vel, idx) => {
        if (vel <= 0) return;
        const midiNote =
          ch.id === "logdrum"
            ? logDrumNotes[Math.floor(idx / 4) % logDrumNotes.length]
            : noteMap[ch.id] ?? 36;
        const start = barBaseTick + idx * STEP_TICKS + swingOffsetTicks(idx, swing);
        const duration = ch.id === "vocal" ? Math.round(STEP_TICKS * 1.6) : Math.round(STEP_TICKS * 0.8);
        const vByte = Math.max(20, Math.min(127, Math.round(vel * ch.gain * 127)));
        events.push({ tick: start, status: 0x90 | chByte, data1: midiNote, data2: vByte });
        events.push({ tick: start + duration, status: 0x80 | chByte, data1: midiNote, data2: 0 });
      });
    }
    return events;
  };

  if (channelFilterId || format === 0) {
    const merged = activeList.flatMap((ch) =>
      buildChannelEvents(ch, channelFilterId ? 0 : undefined)
    );
    const label = channelFilterId
      ? `${activeList[0]?.name ?? channelFilterId} — ${bpm} BPM`
      : `Nastor Pattern ${arrangeAB ? "A+B" : activeSlot} — ${bpm} BPM`;
    return buildMidiBlob(bpm, merged, label);
  }

  const tracks = activeList.map((ch) => ({
    name: `${ch.name} (${ch.device})`,
    events: buildChannelEvents(ch),
  }));
  return buildMultiTrackMidiBlob(
    bpm,
    tracks,
    `Nastor Pattern ${arrangeAB ? "A+B" : activeSlot} — ${bpm} BPM`
  );
}

export function exportNotesToMidiBlob(
  bpm: number,
  notes: Array<{ midi: number; step: number; lengthSteps?: number; velocity: number }>,
  options: NotesMidiExportOptions = {}
): Blob {
  const {
    swing = 0,
    bars = 1,
    trackName = `Nastor Piano Roll — ${bpm} BPM`,
    midiChannel = 0,
  } = options;
  const chByte = midiChannel & 0x0f;
  const events: MidiEvent[] = [];

  for (let bar = 0; bar < bars; bar++) {
    const barBaseTick = bar * 16 * STEP_TICKS;
    for (const n of notes) {
      const start = barBaseTick + n.step * STEP_TICKS + swingOffsetTicks(n.step, swing);
      const lenSteps = Math.max(1, n.lengthSteps ?? 1);
      const end = start + lenSteps * STEP_TICKS - 10;
      const vel = Math.max(20, Math.min(127, Math.round(n.velocity * 127)));
      events.push({ tick: start, status: 0x90 | chByte, data1: n.midi, data2: vel });
      events.push({ tick: Math.max(start + 20, end), status: 0x80 | chByte, data1: n.midi, data2: 0 });
    }
  }
  return buildMidiBlob(bpm, events, trackName);
}

export function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function encodeAudioBufferToWav(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const numFrames = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = numFrames * blockAlign;
  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, buffer.getChannelData(ch)[i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }
  return new Blob([arrayBuffer], { type: "audio/wav" });
}

export async function analyzeLocalAudioFile(file: File): Promise<{
  durationSec: number;
  peakDb: number;
  dynamicsLu: number;
  waveform: number[];
}> {
  const arrayBuffer = await file.arrayBuffer();
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const decoded = await ctx.decodeAudioData(arrayBuffer);
    const channelData = decoded.getChannelData(0);
    const barCount = 88;
    const blockSize = Math.max(1, Math.floor(channelData.length / barCount));
    const waveform: number[] = [];
    let globalPeak = 0;
    let sumSq = 0;

    for (let i = 0; i < barCount; i++) {
      const start = i * blockSize;
      let peak = 0;
      for (let j = 0; j < blockSize && start + j < channelData.length; j += 4) {
        const v = Math.abs(channelData[start + j]);
        if (v > peak) peak = v;
        sumSq += v * v;
      }
      if (peak > globalPeak) globalPeak = peak;
      waveform.push(Math.max(10, Math.min(98, Math.round(peak * 100))));
    }

    const rms = Math.sqrt(sumSq / Math.max(1, channelData.length / 4));
    const peakDb = globalPeak > 0 ? 20 * Math.log10(globalPeak) : -60;
    const rmsDb = rms > 0 ? 20 * Math.log10(rms) : -60;
    const crest = Math.max(4, Math.min(18, peakDb - rmsDb));

    return {
      durationSec: decoded.duration,
      peakDb: Number(peakDb.toFixed(1)),
      dynamicsLu: Number(crest.toFixed(1)),
      waveform,
    };
  } finally {
    ctx.close().catch(() => {});
  }
}

export function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

export const audioEngine = new NastorAudioEngine();
