import { useState } from "react";
import { Play, Square, Download, Sparkles, RotateCcw, Loader2 } from "lucide-react";
import { PatternChannel } from "../types/studio";
import { computePatternStats } from "../data/studioData";
import { audioEngine, exportPatternToMidiBlob, triggerBlobDownload } from "../lib/audioEngine";

interface PatternDeskProps {
  bpm: number;
  onChangeBpm: (bpm: number) => void;
  swing: number;
  onChangeSwing: (swing: number) => void;
  channels: PatternChannel[];
  onChangeChannels: (channels: PatternChannel[]) => void;
  activeSlot: "A" | "B";
  onChangeSlot: (slot: "A" | "B") => void;
  isPlaying: boolean;
  currentStep: number;
  onTogglePlay: () => void;
  activePreset: "Afro House" | "Afro-Tech" | "3-Step";
  onApplyPreset: (preset: "Afro House" | "Afro-Tech" | "3-Step") => void;
  onReset: () => void;
  onAskCopilot: (prompt: string) => void;
}

export function PatternDesk({
  bpm,
  onChangeBpm,
  swing,
  onChangeSwing,
  channels,
  onChangeChannels,
  activeSlot,
  onChangeSlot,
  isPlaying,
  currentStep,
  onTogglePlay,
  activePreset,
  onApplyPreset,
  onReset,
  onAskCopilot,
}: PatternDeskProps) {
  const [selectedChannelId, setSelectedChannelId] = useState(channels[1]?.id ?? channels[0].id);
  const [bouncing, setBouncing] = useState(false);
  const [midiScope, setMidiScope] = useState<"1" | "2" | "4" | "AB">("2");
  const [midiFormat, setMidiFormat] = useState<0 | 1>(1);
  const [midiExportNote, setMidiExportNote] = useState<string | null>(null);
  const [aiBeatPrompt, setAiBeatPrompt] = useState("");
  const [aiBeatGenre, setAiBeatGenre] = useState("Afro House");
  const [aiBeatLoading, setAiBeatLoading] = useState(false);
  const [aiBeatNote, setAiBeatNote] = useState<string | null>(null);
  const [aiBeatError, setAiBeatError] = useState<string | null>(null);

  const stats = computePatternStats(channels, bpm, swing);
  const selectedChannel = channels.find((c) => c.id === selectedChannelId) ?? channels[0];

  const handleGenerateBeat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiBeatPrompt.trim() || aiBeatLoading) return;
    setAiBeatLoading(true);
    setAiBeatError(null);
    setAiBeatNote(null);
    try {
      const res = await fetch("/api/pattern", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: aiBeatPrompt.trim(), genre: aiBeatGenre }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not generate pattern.");
      onChangeBpm(data.bpm);
      onChangeSwing(data.swing);
      const next = channels.map((ch) => {
        const arr = (data[ch.id] as number[]) ?? ch.stepsA;
        return activeSlot === "A" ? { ...ch, stepsA: arr } : { ...ch, stepsB: arr };
      });
      onChangeChannels(next);
      setAiBeatNote(data.note);
    } catch (err) {
      setAiBeatError(err instanceof Error ? err.message : "Failed to generate beat.");
    } finally {
      setAiBeatLoading(false);
    }
  };

  const handleExportMidi = () => {
    const arrangeAB = midiScope === "AB";
    const bars: 1 | 2 | 4 = midiScope === "4" ? 4 : midiScope === "2" || arrangeAB ? 2 : 1;
    const blob = exportPatternToMidiBlob(bpm, channels, activeSlot, {
      swing,
      bars,
      arrangeAB,
      format: midiFormat,
    });
    const slug = activePreset.toLowerCase().replace(/\s+/g, "-");
    const slotTag = arrangeAB ? "AB" : `slot${activeSlot}`;
    const filename = `nastor-${slug}-${bpm}bpm-${slotTag}-${bars}bars.mid`;
    triggerBlobDownload(blob, filename);
    setMidiExportNote(
      `Exported ${filename} (${midiFormat === 1 ? "multi-track" : "merged"}, ${swing}% swing)`
    );
    window.setTimeout(() => setMidiExportNote(null), 4000);
  };

  const handleExportLaneMidi = () => {
    const arrangeAB = midiScope === "AB";
    const bars: 1 | 2 | 4 = midiScope === "4" ? 4 : midiScope === "2" || arrangeAB ? 2 : 1;
    const blob = exportPatternToMidiBlob(bpm, channels, activeSlot, {
      swing,
      bars,
      arrangeAB,
      format: 0,
      channelFilterId: selectedChannel.id,
    });
    const laneSlug = selectedChannel.name.toLowerCase().replace(/\s+/g, "-");
    const filename = `nastor-${laneSlug}-${bpm}bpm-${bars}bars.mid`;
    triggerBlobDownload(blob, filename);
    setMidiExportNote(`Exported ${selectedChannel.name} lane (${filename})`);
    window.setTimeout(() => setMidiExportNote(null), 4000);
  };

  const getSteps = (ch: PatternChannel) => (activeSlot === "A" ? ch.stepsA : ch.stepsB);
  const setSteps = (ch: PatternChannel, next: number[]): PatternChannel =>
    activeSlot === "A" ? { ...ch, stepsA: next } : { ...ch, stepsB: next };

  const cycleStep = (channelId: string, stepIndex: number) => {
    const next = channels.map((ch) => {
      if (ch.id !== channelId) return ch;
      const steps = [...getSteps(ch)];
      const cur = steps[stepIndex];
      const nextVel = cur === 0 ? 0.85 : cur >= 0.7 ? 0.42 : 0;
      steps[stepIndex] = nextVel;
      if (nextVel > 0) {
        audioEngine.previewHit(ch.id, nextVel * ch.gain, stepIndex);
      }
      return setSteps(ch, steps);
    });
    onChangeChannels(next);
  };

  const toggleMute = (channelId: string) => {
    onChangeChannels(channels.map((c) => (c.id === channelId ? { ...c, muted: !c.muted } : c)));
  };

  const toggleSolo = (channelId: string) => {
    onChangeChannels(channels.map((c) => (c.id === channelId ? { ...c, solo: !c.solo } : c)));
  };

  const applyTransform = (
    mode:
      | "left"
      | "right"
      | "offbeats"
      | "thin"
      | "clear"
      | "humanize"
      | "ghost"
      | "accent"
      | "makeB"
  ) => {
    const next = channels.map((ch) => {
      if (mode === "makeB") {
        const b = ch.stepsA.map((v, i) => {
          if (ch.id === "kick" && i === 14) return 0.42;
          if (ch.id === "shaker" && v === 0 && (i === 5 || i === 13 || i === 15)) return 0.34;
          if (ch.id === "logdrum" && v === 0 && i === 10) return 0.62;
          if (ch.id === "vocal" && v === 0 && i === 15) return 0.48;
          return v;
        });
        return { ...ch, stepsB: b };
      }

      if (ch.id !== selectedChannel.id) return ch;
      const steps = [...getSteps(ch)];
      if (mode === "left") {
        steps.push(steps.shift() ?? 0);
      } else if (mode === "right") {
        steps.unshift(steps.pop() ?? 0);
      } else if (mode === "offbeats") {
        for (let i = 0; i < 16; i++) {
          if (i % 4 === 2) steps[i] = 0.84;
        }
      } else if (mode === "thin") {
        let kept = 0;
        for (let i = 0; i < 16; i++) {
          if (steps[i] > 0) {
            kept++;
            if (kept % 2 === 0 && steps[i] < 0.9) steps[i] = 0;
          }
        }
      } else if (mode === "clear") {
        for (let i = 0; i < 16; i++) steps[i] = 0;
      } else if (mode === "humanize") {
        for (let i = 0; i < 16; i++) {
          if (steps[i] > 0) {
            const delta = (((i * 37) % 21) - 10) / 100;
            steps[i] = Math.max(0.28, Math.min(1, Number((steps[i] + delta).toFixed(2))));
          }
        }
      } else if (mode === "ghost") {
        for (let i = 0; i < 16; i++) {
          if (steps[i] > 0) steps[i] = 0.42;
        }
      } else if (mode === "accent") {
        for (let i = 0; i < 16; i++) {
          if (steps[i] > 0) steps[i] = 0.92;
        }
      }
      return setSteps(ch, steps);
    });
    onChangeChannels(next);
    if (mode === "makeB") onChangeSlot("B");
  };

  const handleBounceWav = async () => {
    setBouncing(true);
    try {
      const blob = await audioEngine.renderPatternToWavBlob(bpm, swing, channels, activeSlot, 2);
      const filename = `nastor-${activePreset.toLowerCase().replace(/\s+/g, "-")}-${bpm}bpm-slot${activeSlot}.wav`;
      triggerBlobDownload(blob, filename);
    } finally {
      setBouncing(false);
    }
  };

  return (
    <section
      className="studio-surface-warm p-5 space-y-4"
      aria-labelledby="pattern-desk-title"
    >
      {/* Header row */}
      <div className="flex flex-wrap items-start justify-between gap-4 pb-3.5 border-b border-[#fdfaf6]/8">
        <div>
          <p className="text-[10px] font-mono-tabular uppercase tracking-[0.12em] text-[#f09248] term-glow-amber mb-1">
            Pattern Desk · Web Audio Synthesizer
          </p>
          <h2
            id="pattern-desk-title"
            className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#fffaf3] term-glow-cream"
          >
            Build the pocket before the playlist.
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-[4px] bg-[#201914] border border-[#fdfaf6]/12">
            {(["Afro House", "Afro-Tech", "3-Step"] as const).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => onApplyPreset(preset)}
                className={`px-3 py-1 rounded-[3px] text-[11px] font-mono-tabular whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                  activePreset === preset
                    ? "bg-[#f09248] text-[#15110d] font-bold shadow-[0_0_12px_rgba(240,146,72,0.35)]"
                    : "text-[#cbbba9] hover:text-[#fffaf3]"
                }`}
              >
                {preset}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onTogglePlay}
            className={`px-3.5 py-1.5 rounded-[4px] text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-all cursor-pointer border ${
              isPlaying
                ? "bg-[#c9f34a] text-[#15110d] border-[#c9f34a] shadow-[0_0_16px_rgba(201,243,74,0.38)]"
                : "bg-[#fffaf3] text-[#15110d] border-[#fffaf3] hover:bg-[#f09248] hover:border-[#f09248]"
            }`}
          >
            {isPlaying ? <Square size={12} fill="currentColor" /> : <Play size={12} fill="currentColor" />}
            {isPlaying ? "Stop loop" : "Play loop"}
          </button>
        </div>
      </div>

      {/* AI Beat Maker Prompt Bar */}
      <form
        onSubmit={handleGenerateBeat}
        className="rounded-[4px] bg-[#201914] border border-[#fdfaf6]/12 p-2.5 flex flex-wrap items-center gap-2"
      >
        <select
          value={aiBeatGenre}
          onChange={(e) => setAiBeatGenre(e.target.value)}
          aria-label="AI Beat Maker genre"
          className="rounded-[4px] bg-[#271f19] border border-[#fdfaf6]/12 px-2.5 py-1.5 text-xs text-[#fdfaf6]"
        >
          <option>Afro House</option>
          <option>Amapiano</option>
          <option>Afro-Tech</option>
          <option>3-Step</option>
          <option>Hip-Hop</option>
          <option>Trap</option>
        </select>
        <input
          type="text"
          value={aiBeatPrompt}
          onChange={(e) => setAiBeatPrompt(e.target.value)}
          placeholder="Describe a groove (e.g. 'deep swung Amapiano log drum with sparse hats')..."
          className="flex-1 min-w-[220px] rounded-[4px] bg-[#271f19] border border-[#fdfaf6]/12 px-3 py-1.5 text-xs text-[#fdfaf6] placeholder:text-[#9e8e80] focus:border-[#e8863c] focus:outline-none"
        />
        <button
          type="submit"
          disabled={aiBeatLoading || !aiBeatPrompt.trim()}
          className="px-3.5 py-1.5 rounded-[4px] bg-[#e8863c] text-[#15110d] hover:bg-[#f0954e] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
        >
          {aiBeatLoading ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
          {aiBeatLoading ? "Generating..." : "AI Beat Maker"}
        </button>
        {aiBeatError && <p className="w-full text-[11px] text-[#e8863c]">{aiBeatError}</p>}
        {aiBeatNote && <p className="w-full text-[11px] text-[#c9f34a]">{aiBeatNote}</p>}
      </form>

      {/* Controls + Live Pocket Metrics */}
      <div className="flex flex-wrap items-center justify-between gap-5 py-2.5 border-y border-[#fdfaf6]/8">
        <div className="flex flex-wrap items-center gap-5">
          {/* BPM */}
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-mono-tabular uppercase tracking-wider text-[#9e8e80]">BPM</span>
            <button
              type="button"
              onClick={() => onChangeBpm(Math.max(96, bpm - 1))}
              className="h-7 w-7 rounded-[4px] bg-[#201914] border border-[#fdfaf6]/14 text-[#fffaf3] hover:border-[#f09248] text-sm cursor-pointer"
              aria-label="Decrease BPM"
            >
              −
            </button>
            <span className="font-mono-tabular text-base font-bold text-[#fffaf3] term-glow-cream w-9 text-center">
              {bpm}
            </span>
            <button
              type="button"
              onClick={() => onChangeBpm(Math.min(140, bpm + 1))}
              className="h-7 w-7 rounded-[4px] bg-[#201914] border border-[#fdfaf6]/14 text-[#fffaf3] hover:border-[#f09248] text-sm cursor-pointer"
              aria-label="Increase BPM"
            >
              +
            </button>
          </div>

          {/* Swing */}
          <label className="flex items-center gap-2.5">
            <span className="text-[10px] font-mono-tabular uppercase tracking-wider text-[#b09e8e]">Swing</span>
            <input
              type="range"
              min={0}
              max={65}
              value={swing}
              onChange={(e) => onChangeSwing(Number(e.target.value))}
              className="studio-slider w-24"
            />
            <span className="font-mono-tabular text-xs text-[#fffaf3] w-8">{swing}%</span>
          </label>

          {/* Slot A / B */}
          <div className="flex items-center gap-1 p-0.5 rounded-[4px] bg-[#201914] border border-[#fdfaf6]/12">
            {(["A", "B"] as const).map((slot) => (
              <button
                key={slot}
                type="button"
                onClick={() => onChangeSlot(slot)}
                className={`px-2.5 py-1 rounded-[3px] text-[10px] font-mono-tabular uppercase tracking-wider whitespace-nowrap shrink-0 cursor-pointer border ${
                  activeSlot === slot
                    ? "bg-[#342920] text-[#f09248] term-glow-amber border-[#f09248]/45"
                    : "text-[#b09e8e] hover:text-[#fffaf3] border-transparent"
                }`}
              >
                Pattern {slot}
              </button>
            ))}
          </div>
        </div>

        <dl className="flex flex-wrap items-center gap-5 text-xs">
          <div>
            <dt className="text-[10px] font-mono-tabular uppercase tracking-wider text-[#b09e8e]">Groove</dt>
            <dd className="font-mono-tabular text-sm font-bold text-[#c9f34a] term-glow-signal">
              {stats.grooveScore}
            </dd>
          </div>
          <div>
            <dt className="text-[10px] font-mono-tabular uppercase tracking-wider text-[#b09e8e]">Nastor fit</dt>
            <dd className="font-mono-tabular text-sm font-bold text-[#fffaf3] term-glow-cream">
              {stats.nastorFit}%
            </dd>
          </div>
          <div>
            <dt className="text-[10px] font-mono-tabular uppercase tracking-wider text-[#b09e8e]">Velocity</dt>
            <dd className="font-mono-tabular text-sm font-semibold text-[#fffaf3]">
              {stats.avgVelocity}%
            </dd>
          </div>
          <div>
            <dt className="text-[10px] font-mono-tabular uppercase tracking-wider text-[#b09e8e]">Ghosts</dt>
            <dd className="font-mono-tabular text-sm font-semibold text-[#fffaf3]">
              {stats.ghostCount}
            </dd>
          </div>
          <div>
            <dt className="text-[10px] font-mono-tabular uppercase tracking-wider text-[#b09e8e]">Space</dt>
            <dd className="font-mono-tabular text-sm font-semibold text-[#f09248] term-glow-amber">
              {stats.spacePercent}%
            </dd>
          </div>
        </dl>
      </div>

      {/* 16-Step Sequencer Grid */}
      <div className="overflow-x-auto pb-1">
        <div className="min-w-[780px] space-y-1.5">
          {/* Step Ruler */}
          <div className="grid grid-cols-[190px_1fr] gap-3 items-center px-1 pb-1">
            <span className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#9e8e80]">
              Channel · Click step
            </span>
            <div className="grid grid-cols-16 gap-1">
              {Array.from({ length: 16 }).map((_, i) => (
                <div
                  key={i}
                  className={`text-center font-mono-tabular text-[10px] ${
                    isPlaying && currentStep === i
                      ? "text-[#c9f34a] font-bold"
                      : i % 4 === 0
                      ? "text-[#fdfaf6] font-semibold"
                      : "text-[#9e8e80]"
                  }`}
                >
                  {String(i + 1).padStart(2, "0")}
                </div>
              ))}
            </div>
          </div>

          {/* Channel Rows */}
          {channels.map((ch) => {
            const steps = getSteps(ch);
            const hitCount = steps.filter((v) => v > 0).length;
            const isSelected = ch.id === selectedChannel.id;
            return (
              <div
                key={ch.id}
                className={`grid grid-cols-[190px_1fr] gap-3 items-center px-2.5 py-2 rounded-[4px] border transition-colors ${
                  isSelected
                    ? "bg-[#342920] border-[#f09248]/45 shadow-[0_0_16px_rgba(240,146,72,0.08)]"
                    : "bg-[#221a14] border-[#fdfaf6]/10 hover:border-[#fdfaf6]/20"
                }`}
              >
                <div className="flex items-center justify-between gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedChannelId(ch.id);
                      audioEngine.previewHit(ch.id, 0.85 * ch.gain, 0);
                    }}
                    className="text-left min-w-0 cursor-pointer"
                  >
                    <p
                      className={`text-xs font-semibold truncate ${
                        isSelected ? "text-[#f09248] term-glow-amber" : "text-[#fffaf3]"
                      }`}
                    >
                      {ch.name}
                    </p>
                    <p className="text-[10px] text-[#b09e8e] truncate font-mono-tabular">
                      {ch.device} · {hitCount} hits
                    </p>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleMute(ch.id)}
                      aria-label={`Mute ${ch.name}`}
                      className={`h-6 w-6 rounded-[3px] border text-[10px] font-mono-tabular font-bold cursor-pointer ${
                        ch.muted
                          ? "bg-[#8e2b18] border-[#8e2b18] text-[#fffaf3]"
                          : "bg-[#2c231c] border-[#fdfaf6]/16 text-[#d2c3b5] hover:text-[#fffaf3]"
                      }`}
                    >
                      M
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleSolo(ch.id)}
                      aria-label={`Solo ${ch.name}`}
                      className={`h-6 w-6 rounded-[3px] border text-[10px] font-mono-tabular font-bold cursor-pointer ${
                        ch.solo
                          ? "bg-[#c9f34a] border-[#c9f34a] text-[#15110d] shadow-[0_0_10px_rgba(201,243,74,0.4)]"
                          : "bg-[#2c231c] border-[#fdfaf6]/16 text-[#d2c3b5] hover:text-[#fffaf3]"
                      }`}
                    >
                      S
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-16 gap-1">
                  {steps.map((vel, i) => {
                    const isPlayhead = isPlaying && currentStep === i;
                    const isGhost = vel > 0 && vel < 0.55;
                    const beatStart = i % 4 === 0 && i > 0;
                    return (
                      <button
                        key={i}
                        type="button"
                        onClick={() => {
                          setSelectedChannelId(ch.id);
                          cycleStep(ch.id, i);
                        }}
                        aria-label={`${ch.name} step ${i + 1}, ${vel === 0 ? "off" : isGhost ? "ghost" : "accent"}`}
                        className={`h-8 rounded-[2px] relative overflow-hidden transition-transform active:scale-95 cursor-pointer border ${
                          beatStart ? "border-l-2 border-l-[#fdfaf6]/24" : ""
                        } ${
                          isPlayhead
                            ? "border-[#c9f34a] bg-[#2a221b] shadow-[0_0_12px_rgba(201,243,74,0.35)]"
                            : vel > 0
                            ? "border-[#f09248]/60 bg-[#2a221b] shadow-[0_0_8px_rgba(240,146,72,0.16)]"
                            : "border-[#fdfaf6]/10 bg-[#1a1410] hover:border-[#fdfaf6]/28"
                        }`}
                      >
                        {vel > 0 && (
                          <span
                            className="block w-full absolute bottom-0 left-0 right-0 transition-all"
                            style={{
                              height: `${Math.round(vel * 100)}%`,
                              backgroundColor: isPlayhead
                                ? "#c9f34a"
                                : isGhost
                                ? "rgba(240, 146, 72, 0.5)"
                                : "#f09248",
                            }}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Quick Edit & Export Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#fdfaf6]/8">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: "left", label: "Shift left" },
            { id: "right", label: "Shift right" },
            { id: "offbeats", label: "Fill offbeats" },
            { id: "thin", label: "Thin" },
            { id: "humanize", label: "Humanize" },
            { id: "ghost", label: "Ghost lane" },
            { id: "accent", label: "Accent lane" },
            { id: "clear", label: "Clear" },
            { id: "makeB", label: "Make B variation" },
          ].map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => applyTransform(btn.id as Parameters<typeof applyTransform>[0])}
              className="px-2.5 py-1 rounded-[4px] bg-[#201914] border border-[#fdfaf6]/12 text-[10px] font-mono-tabular text-[#d2c3b5] hover:border-[#f09248]/60 hover:text-[#fffaf3] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {btn.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onReset}
            className="px-3 py-1.5 rounded-[4px] border border-[#fdfaf6]/14 text-[10px] font-mono-tabular text-[#d2c3b5] hover:text-[#fffaf3] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw size={12} />
            Reset
          </button>

          <div className="flex items-center rounded-[4px] bg-[#201914] border border-[#fdfaf6]/16 overflow-hidden">
            <select
              value={midiScope}
              onChange={(e) => setMidiScope(e.target.value as "1" | "2" | "4" | "AB")}
              aria-label="MIDI export length"
              className="bg-transparent px-2 py-1.5 text-[10px] font-mono-tabular text-[#d2c3b5] border-r border-[#fdfaf6]/12 focus:outline-none cursor-pointer"
            >
              <option value="1" className="bg-[#201914]">1 bar</option>
              <option value="2" className="bg-[#201914]">2 bars</option>
              <option value="4" className="bg-[#201914]">4 bars</option>
              <option value="AB" className="bg-[#201914]">A+B (2b)</option>
            </select>
            <button
              type="button"
              onClick={() => setMidiFormat((f) => (f === 1 ? 0 : 1))}
              title="Toggle MIDI Format 1 (multi-track per lane) vs Format 0 (single merged track)"
              className="px-2 py-1.5 text-[10px] font-mono-tabular text-[#d2c3b5] hover:text-[#fffaf3] border-r border-[#fdfaf6]/12 cursor-pointer"
            >
              {midiFormat === 1 ? "Multi" : "1-Trk"}
            </button>
            <button
              type="button"
              onClick={handleExportMidi}
              className="px-3 py-1.5 text-[10px] font-mono-tabular font-semibold text-[#fffaf3] hover:bg-[#f09248] hover:text-[#15110d] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Download size={12} />
              Export .mid
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportLaneMidi}
            title={`Export only the focused ${selectedChannel.name} lane as .mid`}
            className="px-2.5 py-1.5 rounded-[4px] bg-[#201914] border border-[#fdfaf6]/16 text-[10px] font-mono-tabular text-[#d2c3b5] hover:border-[#f09248] hover:text-[#fffaf3] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download size={11} />
            {selectedChannel.name.split(" ")[0]} .mid
          </button>

          <button
            type="button"
            onClick={handleBounceWav}
            disabled={bouncing}
            className="px-3 py-1.5 rounded-[4px] bg-[#201914] border border-[#fdfaf6]/18 text-[10px] font-mono-tabular font-semibold text-[#fffaf3] hover:border-[#f09248] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            <Download size={12} />
            {bouncing ? "Rendering..." : "Export WAV"}
          </button>
          <button
            type="button"
            onClick={() =>
              onAskCopilot(
                `Review my current ${activePreset} loop (${bpm} BPM, ${swing}% swing, Groove ${stats.grooveScore}, Space ${stats.spacePercent}%, Ghosts ${stats.ghostCount}). Suggest one subtle move for Pattern ${activeSlot}.`
              )
            }
            className="px-3.5 py-1.5 rounded-[4px] bg-[#e8863c] text-[#15110d] hover:bg-[#f0954e] text-[10px] font-mono-tabular font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles size={12} />
            Coach loop
          </button>
        </div>
      </div>

      {/* Live Coach Line */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#b8a89b] border-t border-[#fdfaf6]/6 pt-2.5">
        <p>
          Focused lane:{" "}
          <span className="text-[#e8863c] font-semibold">{selectedChannel.name}</span> ·{" "}
          {stats.spacePercent >= 62 && stats.spacePercent <= 84
            ? "The loop leaves enough air for vocal texture and arrangement moves."
            : stats.spacePercent < 62
            ? "Pocket is getting dense. Try thinning one percussion lane to restore bounce."
            : "Very open loop — add a ghost shaker or muted log-drum answer in Slot B."}
        </p>
        {midiExportNote && (
          <span className="font-mono-tabular text-[10.5px] text-[#c9f34a]">
            {midiExportNote}
          </span>
        )}
      </div>
    </section>
  );
}
