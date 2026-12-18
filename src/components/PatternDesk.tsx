import { useState } from "react";
import { Play, Square, Download, Sparkles, RotateCcw } from "lucide-react";
import { PatternChannel } from "../types/studio";
import { computePatternStats } from "../data/studioData";
import { audioEngine } from "../lib/audioEngine";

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

  const stats = computePatternStats(channels, bpm, swing);
  const selectedChannel = channels.find((c) => c.id === selectedChannelId) ?? channels[0];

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
        // Build musical B variation across all channels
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
            const delta = ((i * 37) % 21 - 10) / 100;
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
    <section className="studio-surface rounded-xl p-5 sm:p-6 space-y-5" aria-labelledby="pattern-desk-title">
      {/* Header row */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs text-[#c3b5a4] mb-1">Pattern desk · Web Audio synthesizer</p>
          <h2 id="pattern-desk-title" className="font-display text-2xl font-semibold text-[#f4eae0]">
            Build the pocket before the playlist.
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#120d0a] border border-[#f4eae0]/10">
            {(["Afro House", "Afro-Tech", "3-Step"] as const).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => onApplyPreset(preset)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activePreset === preset
                    ? "bg-[#e8863c] text-[#120d0a]"
                    : "text-[#c3b5a4] hover:text-[#f4eae0]"
                }`}
              >
                {preset}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onTogglePlay}
            className={`px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              isPlaying
                ? "bg-[#c9f34a] text-[#120d0a]"
                : "bg-[#f4eae0] text-[#120d0a] hover:bg-[#e8863c]"
            }`}
          >
            {isPlaying ? <Square size={13} fill="currentColor" /> : <Play size={13} fill="currentColor" />}
            {isPlaying ? "Stop loop" : "Play loop"}
          </button>
        </div>
      </div>

      {/* Controls + Live Pocket Metrics */}
      <div className="flex flex-wrap items-center justify-between gap-5 py-3 border-y border-[#f4eae0]/10">
        <div className="flex flex-wrap items-center gap-5">
          {/* BPM */}
          <div className="flex items-center gap-2.5">
            <span className="text-xs text-[#938574]">BPM</span>
            <button
              type="button"
              onClick={() => onChangeBpm(Math.max(96, bpm - 1))}
              className="h-7 w-7 rounded bg-[#f4eae0]/8 text-[#f4eae0] hover:bg-[#f4eae0]/15 text-sm cursor-pointer"
              aria-label="Decrease BPM"
            >
              −
            </button>
            <span className="font-mono-tabular text-base font-semibold text-[#f4eae0] w-9 text-center">
              {bpm}
            </span>
            <button
              type="button"
              onClick={() => onChangeBpm(Math.min(140, bpm + 1))}
              className="h-7 w-7 rounded bg-[#f4eae0]/8 text-[#f4eae0] hover:bg-[#f4eae0]/15 text-sm cursor-pointer"
              aria-label="Increase BPM"
            >
              +
            </button>
          </div>

          {/* Swing */}
          <label className="flex items-center gap-2.5">
            <span className="text-xs text-[#938574]">Swing</span>
            <input
              type="range"
              min={0}
              max={65}
              value={swing}
              onChange={(e) => onChangeSwing(Number(e.target.value))}
              className="studio-slider w-24"
            />
            <span className="font-mono-tabular text-xs text-[#f4eae0] w-8">{swing}%</span>
          </label>

          {/* Slot A / B */}
          <div className="flex items-center gap-1 p-0.5 rounded-md bg-[#120d0a] border border-[#f4eae0]/10">
            {(["A", "B"] as const).map((slot) => (
              <button
                key={slot}
                type="button"
                onClick={() => onChangeSlot(slot)}
                className={`px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  activeSlot === slot
                    ? "bg-[#f4eae0]/18 text-[#f4eae0]"
                    : "text-[#938574] hover:text-[#f4eae0]"
                }`}
              >
                Pattern {slot}
              </button>
            ))}
          </div>
        </div>

        <dl className="flex flex-wrap items-center gap-5 text-xs">
          <div>
            <dt className="text-[#938574]">Groove</dt>
            <dd className="font-mono-tabular text-sm font-semibold text-[#c9f34a]">
              {stats.grooveScore}
            </dd>
          </div>
          <div>
            <dt className="text-[#938574]">Nastor fit</dt>
            <dd className="font-mono-tabular text-sm font-semibold text-[#f4eae0]">
              {stats.nastorFit}%
            </dd>
          </div>
          <div>
            <dt className="text-[#938574]">Velocity</dt>
            <dd className="font-mono-tabular text-sm font-medium text-[#f4eae0]">
              {stats.avgVelocity}%
            </dd>
          </div>
          <div>
            <dt className="text-[#938574]">Ghosts</dt>
            <dd className="font-mono-tabular text-sm font-medium text-[#f4eae0]">
              {stats.ghostCount}
            </dd>
          </div>
          <div>
            <dt className="text-[#938574]">Space</dt>
            <dd className="font-mono-tabular text-sm font-medium text-[#f4eae0]">
              {stats.spacePercent}%
            </dd>
          </div>
        </dl>
      </div>

      {/* 16-Step Sequencer Grid */}
      <div className="overflow-x-auto pb-1">
        <div className="min-w-[760px] space-y-2">
          {/* Step Ruler */}
          <div className="grid grid-cols-[190px_1fr] gap-3 items-center px-1">
            <span className="font-mono-tabular text-[11px] text-[#938574]">
              Channel · Click step to cycle
            </span>
            <div className="grid grid-cols-16 gap-1">
              {Array.from({ length: 16 }).map((_, i) => (
                <div
                  key={i}
                  className={`text-center font-mono-tabular text-[10px] ${
                    isPlaying && currentStep === i
                      ? "text-[#c9f34a] font-semibold"
                      : i % 4 === 0
                      ? "text-[#f4eae0]"
                      : "text-[#938574]"
                  }`}
                >
                  {i + 1}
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
                className={`grid grid-cols-[190px_1fr] gap-3 items-center rounded-lg px-2 py-2 transition-colors ${
                  isSelected ? "bg-[#f4eae0]/[0.05]" : "hover:bg-[#f4eae0]/[0.03]"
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
                      className={`text-sm font-medium truncate ${
                        isSelected ? "text-[#e8863c]" : "text-[#f4eae0]"
                      }`}
                    >
                      {ch.name}
                    </p>
                    <p className="text-[11px] text-[#938574] truncate font-mono-tabular">
                      {ch.device} · {hitCount} hits
                    </p>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleMute(ch.id)}
                      aria-label={`Mute ${ch.name}`}
                      className={`h-6 w-6 rounded text-[10px] font-semibold cursor-pointer ${
                        ch.muted
                          ? "bg-[#8e2b18] text-[#f4eae0]"
                          : "bg-[#f4eae0]/8 text-[#c3b5a4] hover:text-[#f4eae0]"
                      }`}
                    >
                      M
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleSolo(ch.id)}
                      aria-label={`Solo ${ch.name}`}
                      className={`h-6 w-6 rounded text-[10px] font-semibold cursor-pointer ${
                        ch.solo
                          ? "bg-[#b38b42] text-[#120d0a]"
                          : "bg-[#f4eae0]/8 text-[#c3b5a4] hover:text-[#f4eae0]"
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
                    const beatGroup = Math.floor(i / 4) % 2 === 1;
                    return (
                      <button
                        key={i}
                        type="button"
                        onClick={() => {
                          setSelectedChannelId(ch.id);
                          cycleStep(ch.id, i);
                        }}
                        aria-label={`${ch.name} step ${i + 1}, ${vel === 0 ? "off" : isGhost ? "ghost" : "accent"}`}
                        className={`h-10 rounded-[5px] relative overflow-hidden transition-transform active:scale-95 cursor-pointer border ${
                          isPlayhead
                            ? "border-[#c9f34a]"
                            : vel > 0
                            ? "border-[#e8863c]/55"
                            : beatGroup
                            ? "border-[#f4eae0]/8 bg-[#f4eae0]/[0.04]"
                            : "border-[#f4eae0]/6 bg-[#120d0a]/70"
                        }`}
                      >
                        {vel > 0 && (
                          <span
                            className="block w-full absolute bottom-0 left-0 right-0 rounded-t-[3px] transition-all"
                            style={{
                              height: `${Math.round(vel * 100)}%`,
                              backgroundColor: isPlayhead
                                ? "#c9f34a"
                                : isGhost
                                ? "rgba(232, 134, 60, 0.52)"
                                : "#e8863c",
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
      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#f4eae0]/10">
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
              className="px-2.5 py-1.5 rounded text-xs text-[#c3b5a4] bg-[#f4eae0]/[0.05] hover:bg-[#f4eae0]/12 hover:text-[#f4eae0] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {btn.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onReset}
            className="px-3 py-1.5 rounded text-xs text-[#c3b5a4] hover:text-[#f4eae0] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw size={13} />
            Reset
          </button>
          <button
            type="button"
            onClick={handleBounceWav}
            disabled={bouncing}
            className="px-3 py-1.5 rounded text-xs font-medium bg-[#f4eae0]/10 text-[#f4eae0] hover:bg-[#f4eae0]/18 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            <Download size={13} />
            {bouncing ? "Rendering..." : "Export WAV"}
          </button>
          <button
            type="button"
            onClick={() =>
              onAskCopilot(
                `Review my current ${activePreset} loop (${bpm} BPM, ${swing}% swing, Groove ${stats.grooveScore}, Space ${stats.spacePercent}%, Ghosts ${stats.ghostCount}). Suggest one subtle move for Pattern ${activeSlot}.`
              )
            }
            className="px-3 py-1.5 rounded text-xs font-medium bg-[#e8863c] text-[#120d0a] hover:bg-[#f0964f] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles size={13} />
            Coach loop
          </button>
        </div>
      </div>

      {/* Live Coach Line */}
      <p className="text-xs text-[#c3b5a4]">
        Focused lane: <span className="text-[#f4eae0] font-medium">{selectedChannel.name}</span> ·{" "}
        {stats.spacePercent >= 62 && stats.spacePercent <= 84
          ? "The loop leaves enough air for vocal texture and arrangement moves."
          : stats.spacePercent < 62
          ? "Pocket is getting dense. Try thinning one percussion lane to restore bounce."
          : "Very open loop — add a ghost shaker or muted log-drum answer in Slot B."}
      </p>
    </section>
  );
}
