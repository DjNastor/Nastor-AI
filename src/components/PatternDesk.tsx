import { useState } from "react";
import { Play, Square, Download, Sparkles, RotateCcw, Loader2 } from "lucide-react";
import { PatternChannel } from "../types/studio";
import { computePatternStats } from "../data/studioData";
import { audioEngine, exportPatternToMidiBlob } from "../lib/audioEngine";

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
    const blob = exportPatternToMidiBlob(bpm, channels, activeSlot);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `nastor-${activePreset.toLowerCase().replace(/\s+/g, "-")}-${bpm}bpm-slot${activeSlot}.mid`;
    a.click();
    URL.revokeObjectURL(url);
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
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `nastor-${activePreset.toLowerCase().replace(/\s+/g, "-")}-${bpm}bpm-slot${activeSlot}.wav`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setBouncing(false);
    }
  };

  return (
    <section
      className="studio-surface p-5 sm:p-6 space-y-5"
      aria-labelledby="pattern-desk-title"
    >
      {/* Header row */}
      <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#f0ece1]/12">
        <div>
          <p className="text-[10px] font-mono-tabular uppercase tracking-[0.14em] text-[#ff6b2b] mb-1">
            Pattern Desk · Web Audio Synthesizer
          </p>
          <h2
            id="pattern-desk-title"
            className="font-display text-2xl font-extrabold uppercase tracking-tight text-[#f0ece1]"
          >
            Build the pocket before the playlist.
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-black border border-[#f0ece1]/20">
            {(["Afro House", "Afro-Tech", "3-Step"] as const).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => onApplyPreset(preset)}
                className={`px-3 py-1.5 text-[11px] font-mono-tabular uppercase tracking-wider whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activePreset === preset
                    ? "bg-[#ff6b2b] text-[#0e0d0c] font-bold"
                    : "text-[#b8b1a5] hover:text-[#f0ece1]"
                }`}
              >
                {preset}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onTogglePlay}
            className={`px-4 py-2 text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer border ${
              isPlaying
                ? "bg-[#d4ff32] text-[#0e0d0c] border-[#d4ff32]"
                : "bg-[#f0ece1] text-[#0e0d0c] border-[#f0ece1] hover:bg-[#ff6b2b] hover:border-[#ff6b2b]"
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
        className="bg-black border border-[#f0ece1]/20 p-3 flex flex-wrap items-center gap-2"
      >
        <select
          value={aiBeatGenre}
          onChange={(e) => setAiBeatGenre(e.target.value)}
          aria-label="AI Beat Maker genre"
          className="bg-[#141311] border border-[#f0ece1]/20 px-2.5 py-1.5 text-xs text-[#f0ece1]"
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
          className="flex-1 min-w-[220px] bg-[#141311] border border-[#f0ece1]/20 px-3 py-1.5 text-xs text-[#f0ece1] placeholder:text-[#938b7f] focus:border-[#ff6b2b] focus:outline-none"
        />
        <button
          type="submit"
          disabled={aiBeatLoading || !aiBeatPrompt.trim()}
          className="px-3.5 py-1.5 bg-[#ff6b2b] text-[#0e0d0c] hover:bg-[#ff7f45] text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
        >
          {aiBeatLoading ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
          {aiBeatLoading ? "Generating..." : "AI Beat Maker"}
        </button>
        {aiBeatError && <p className="w-full text-[11px] text-[#ff6b2b]">{aiBeatError}</p>}
        {aiBeatNote && <p className="w-full text-[11px] text-[#d4ff32]">{aiBeatNote}</p>}
      </form>

      {/* Controls + Live Pocket Metrics */}
      <div className="flex flex-wrap items-center justify-between gap-5 py-3 border-y border-[#f0ece1]/12">
        <div className="flex flex-wrap items-center gap-5">
          {/* BPM */}
          <div className="flex items-center gap-2">
            <span className="text-[10px] uppercase tracking-wider text-[#938b7f]">BPM</span>
            <button
              type="button"
              onClick={() => onChangeBpm(Math.max(96, bpm - 1))}
              className="h-7 w-7 bg-black border border-[#f0ece1]/20 text-[#f0ece1] hover:border-[#ff6b2b] text-sm cursor-pointer"
              aria-label="Decrease BPM"
            >
              −
            </button>
            <span className="font-mono-tabular text-base font-bold text-[#f0ece1] w-9 text-center">
              {bpm}
            </span>
            <button
              type="button"
              onClick={() => onChangeBpm(Math.min(140, bpm + 1))}
              className="h-7 w-7 bg-black border border-[#f0ece1]/20 text-[#f0ece1] hover:border-[#ff6b2b] text-sm cursor-pointer"
              aria-label="Increase BPM"
            >
              +
            </button>
          </div>

          {/* Swing */}
          <label className="flex items-center gap-2.5">
            <span className="text-[10px] uppercase tracking-wider text-[#938b7f]">Swing</span>
            <input
              type="range"
              min={0}
              max={65}
              value={swing}
              onChange={(e) => onChangeSwing(Number(e.target.value))}
              className="studio-slider w-24"
            />
            <span className="font-mono-tabular text-xs text-[#f0ece1] w-8">{swing}%</span>
          </label>

          {/* Slot A / B */}
          <div className="flex items-center gap-1 p-0.5 bg-black border border-[#f0ece1]/20">
            {(["A", "B"] as const).map((slot) => (
              <button
                key={slot}
                type="button"
                onClick={() => onChangeSlot(slot)}
                className={`px-2.5 py-1 text-[10px] font-mono-tabular uppercase tracking-wider whitespace-nowrap shrink-0 cursor-pointer ${
                  activeSlot === slot
                    ? "bg-[#1b1916] text-[#ff6b2b] border border-[#ff6b2b]/50"
                    : "text-[#938b7f] hover:text-[#f0ece1] border border-transparent"
                }`}
              >
                Pattern {slot}
              </button>
            ))}
          </div>
        </div>

        <dl className="flex flex-wrap items-center gap-5 text-xs">
          <div>
            <dt className="text-[10px] uppercase tracking-wider text-[#938b7f]">Groove</dt>
            <dd className="font-mono-tabular text-sm font-bold text-[#d4ff32]">
              {stats.grooveScore}
            </dd>
          </div>
          <div>
            <dt className="text-[10px] uppercase tracking-wider text-[#938b7f]">Nastor fit</dt>
            <dd className="font-mono-tabular text-sm font-bold text-[#f0ece1]">
              {stats.nastorFit}%
            </dd>
          </div>
          <div>
            <dt className="text-[10px] uppercase tracking-wider text-[#938b7f]">Velocity</dt>
            <dd className="font-mono-tabular text-sm font-semibold text-[#f0ece1]">
              {stats.avgVelocity}%
            </dd>
          </div>
          <div>
            <dt className="text-[10px] uppercase tracking-wider text-[#938b7f]">Ghosts</dt>
            <dd className="font-mono-tabular text-sm font-semibold text-[#f0ece1]">
              {stats.ghostCount}
            </dd>
          </div>
          <div>
            <dt className="text-[10px] uppercase tracking-wider text-[#938b7f]">Space</dt>
            <dd className="font-mono-tabular text-sm font-semibold text-[#f0ece1]">
              {stats.spacePercent}%
            </dd>
          </div>
        </dl>
      </div>

      {/* 16-Step Hardware Sequencer Grid */}
      <div className="overflow-x-auto pb-1">
        <div className="min-w-[780px] space-y-1.5">
          {/* Step Ruler */}
          <div className="grid grid-cols-[190px_1fr] gap-3 items-center px-1 pb-1">
            <span className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#938b7f]">
              Channel · Click step
            </span>
            <div className="grid grid-cols-16 gap-1">
              {Array.from({ length: 16 }).map((_, i) => (
                <div
                  key={i}
                  className={`text-center font-mono-tabular text-[10px] ${
                    isPlaying && currentStep === i
                      ? "text-[#d4ff32] font-bold"
                      : i % 4 === 0
                      ? "text-[#f0ece1] font-semibold"
                      : "text-[#938b7f]"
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
                className={`grid grid-cols-[190px_1fr] gap-3 items-center px-2 py-2 border transition-colors ${
                  isSelected
                    ? "bg-[#1b1916] border-[#ff6b2b]/45"
                    : "bg-[#0e0d0c]/60 border-[#f0ece1]/8 hover:border-[#f0ece1]/20"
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
                      className={`text-xs font-bold uppercase tracking-wide truncate ${
                        isSelected ? "text-[#ff6b2b]" : "text-[#f0ece1]"
                      }`}
                    >
                      {ch.name}
                    </p>
                    <p className="text-[10px] text-[#938b7f] truncate font-mono-tabular">
                      {ch.device} · {hitCount} hits
                    </p>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleMute(ch.id)}
                      aria-label={`Mute ${ch.name}`}
                      className={`h-6 w-6 border text-[10px] font-bold cursor-pointer ${
                        ch.muted
                          ? "bg-[#b83b24] border-[#b83b24] text-[#f0ece1]"
                          : "bg-black border-[#f0ece1]/20 text-[#b8b1a5] hover:text-[#f0ece1]"
                      }`}
                    >
                      M
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleSolo(ch.id)}
                      aria-label={`Solo ${ch.name}`}
                      className={`h-6 w-6 border text-[10px] font-bold cursor-pointer ${
                        ch.solo
                          ? "bg-[#d4ff32] border-[#d4ff32] text-[#0e0d0c]"
                          : "bg-black border-[#f0ece1]/20 text-[#b8b1a5] hover:text-[#f0ece1]"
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
                        className={`h-9 relative overflow-hidden transition-transform active:scale-95 cursor-pointer border ${
                          beatStart ? "border-l-2 border-l-[#f0ece1]/35" : ""
                        } ${
                          isPlayhead
                            ? "border-[#d4ff32] bg-black"
                            : vel > 0
                            ? "border-[#ff6b2b]/65 bg-black"
                            : "border-[#f0ece1]/15 bg-black hover:border-[#f0ece1]/35"
                        }`}
                      >
                        {vel > 0 && (
                          <span
                            className="block w-full absolute bottom-0 left-0 right-0 transition-all"
                            style={{
                              height: `${Math.round(vel * 100)}%`,
                              backgroundColor: isPlayhead
                                ? "#d4ff32"
                                : isGhost
                                ? "rgba(255, 107, 43, 0.48)"
                                : "#ff6b2b",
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
      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#f0ece1]/12">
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
              className="px-2.5 py-1.5 bg-[#0e0d0c] border border-[#f0ece1]/18 text-[10px] font-mono-tabular uppercase tracking-wide text-[#b8b1a5] hover:border-[#ff6b2b] hover:text-[#f0ece1] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {btn.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onReset}
            className="px-3 py-1.5 border border-[#f0ece1]/15 text-[10px] font-mono-tabular uppercase tracking-wider text-[#b8b1a5] hover:text-[#f0ece1] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw size={12} />
            Reset
          </button>
          <button
            type="button"
            onClick={handleExportMidi}
            className="px-3 py-1.5 bg-[#0e0d0c] border border-[#f0ece1]/25 text-[10px] font-mono-tabular uppercase tracking-wider font-semibold text-[#f0ece1] hover:border-[#ff6b2b] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download size={12} />
            Export .mid
          </button>
          <button
            type="button"
            onClick={handleBounceWav}
            disabled={bouncing}
            className="px-3 py-1.5 bg-[#0e0d0c] border border-[#f0ece1]/25 text-[10px] font-mono-tabular uppercase tracking-wider font-semibold text-[#f0ece1] hover:border-[#ff6b2b] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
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
            className="px-3.5 py-1.5 bg-[#ff6b2b] text-[#0e0d0c] hover:bg-[#ff7f45] text-[10px] font-mono-tabular uppercase tracking-wider font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles size={12} />
            Coach loop
          </button>
        </div>
      </div>

      {/* Live Coach Line */}
      <p className="text-[11px] text-[#b8b1a5] border-t border-[#f0ece1]/10 pt-3">
        Focused lane:{" "}
        <span className="text-[#ff6b2b] font-semibold uppercase">{selectedChannel.name}</span> ·{" "}
        {stats.spacePercent >= 62 && stats.spacePercent <= 84
          ? "The loop leaves enough air for vocal texture and arrangement moves."
          : stats.spacePercent < 62
          ? "Pocket is getting dense. Try thinning one percussion lane to restore bounce."
          : "Very open loop — add a ghost shaker or muted log-drum answer in Slot B."}
      </p>
    </section>
  );
}
