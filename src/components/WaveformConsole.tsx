import { ReactNode, useEffect, useRef } from "react";
import { Pause, Play, ArrowRight, RotateCcw } from "lucide-react";
import { StudioProject, TrackSection } from "../types/studio";
import { audioEngine, formatTime } from "../lib/audioEngine";

interface WaveformConsoleProps {
  project: StudioProject;
  selectedSectionId: string;
  onSelectSection: (sectionId: string) => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  progressPct: number;
  onSeekPct: (pct: number) => void;
  grooveScore: number;
  onAskCopilot: (prompt: string) => void;
  sideSlot?: ReactNode;
}

export function WaveformConsole({
  project,
  selectedSectionId,
  onSelectSection,
  isPlaying,
  onTogglePlay,
  progressPct,
  onSeekPct,
  grooveScore,
  onAskCopilot,
  sideSlot,
}: WaveformConsoleProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const section: TrackSection =
    project.sections.find((s) => s.id === selectedSectionId) ?? project.sections[0];
  const sectionIndex = project.sections.findIndex((s) => s.id === section.id) + 1;
  const jumpTarget = project.sections.find((s) => s.id === section.jumpTargetId);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let phase = 0;
    const freqData = new Uint8Array(64);

    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Subtle crosshair grid
      ctx.strokeStyle = "rgba(240, 236, 225, 0.1)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(w / 2, 10);
      ctx.lineTo(w / 2, h - 10);
      ctx.moveTo(10, h / 2);
      ctx.lineTo(w - 10, h / 2);
      ctx.stroke();

      // Concentric reference ring
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, Math.min(w, h) * 0.35, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(255, 107, 43, 0.2)";
      ctx.stroke();

      const analyser = audioEngine.getAnalyser();
      let energy = isPlaying ? 0.38 : 0.14;
      if (analyser && isPlaying) {
        analyser.getByteFrequencyData(freqData);
        let sum = 0;
        for (let i = 0; i < 24; i++) sum += freqData[i];
        energy = Math.max(0.22, Math.min(0.95, sum / (24 * 170)));
      }

      // Lissajous phase vector trace
      phase += isPlaying ? 0.036 : 0.008;
      ctx.beginPath();
      const samples = 90;
      const rx = w * 0.33 * (0.45 + energy * 0.65);
      const ry = h * 0.33 * (0.45 + energy * 0.62);
      for (let i = 0; i <= samples; i++) {
        const t = (i / samples) * Math.PI * 2;
        const wobble = Math.sin(t * 3 + phase * 1.4) * 0.14 * energy;
        const x =
          w / 2 +
          Math.sin(t + phase) * rx * (1 + wobble) +
          Math.cos(t * 2 - phase) * rx * 0.18;
        const y = h / 2 + Math.sin(t * 1.0 + phase + 0.62) * ry * (1 - wobble);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = isPlaying ? "#d4ff32" : "rgba(255, 107, 43, 0.85)";
      ctx.lineWidth = isPlaying ? 2 : 1.5;
      ctx.stroke();

      // Secondary warm echo loop
      ctx.beginPath();
      for (let i = 0; i <= samples; i++) {
        const t = (i / samples) * Math.PI * 2;
        const x = w / 2 + Math.sin(t + phase - 0.5) * rx * 0.68;
        const y = h / 2 + Math.cos(t + phase * 0.7) * ry * 0.62;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = "rgba(255, 107, 43, 0.3)";
      ctx.lineWidth = 1;
      ctx.stroke();

      rafId = requestAnimationFrame(draw);
    };

    draw();
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying]);

  const currentSec = (progressPct / 100) * project.durationSec;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
      {/* Main Arrangement & Waveform Console */}
      <section
        className={`${sideSlot ? "xl:col-span-6" : "xl:col-span-8"} studio-surface p-5 flex flex-col justify-between gap-4`}
        aria-labelledby="arrangement-heading"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#f0ece1]/12">
          <div className="min-w-0">
            <p className="text-[10px] font-mono-tabular uppercase tracking-[0.14em] text-[#938b7f] mb-1">
              Arrangement Timeline · {project.catalog}
            </p>
            <h2
              id="arrangement-heading"
              className="font-display text-xl sm:text-2xl font-extrabold uppercase text-[#f0ece1] tracking-tight"
            >
              {project.title}
            </h2>
          </div>

          <dl className="flex items-center gap-5 shrink-0">
            <div>
              <dt className="text-[10px] uppercase tracking-wider text-[#938b7f]">BPM</dt>
              <dd className="font-mono-tabular text-sm font-bold text-[#f0ece1]">
                {project.bpm}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] uppercase tracking-wider text-[#938b7f]">Key</dt>
              <dd className="font-mono-tabular text-sm font-bold text-[#f0ece1]">
                {project.musicalKey}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] uppercase tracking-wider text-[#938b7f]">Len</dt>
              <dd className="font-mono-tabular text-sm font-bold text-[#f0ece1]">
                {project.length}
              </dd>
            </div>
          </dl>
        </div>

        {/* Transport Bar */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? "Pause preview" : "Play preview"}
            className="h-9 w-9 bg-[#ff6b2b] text-[#0e0d0c] flex items-center justify-center hover:bg-[#ff7f45] transition-colors shrink-0 cursor-pointer"
          >
            {isPlaying ? (
              <Pause size={15} fill="currentColor" />
            ) : (
              <Play size={15} fill="currentColor" className="ml-0.5" />
            )}
          </button>

          <span className="font-mono-tabular text-xs text-[#f0ece1] w-11 shrink-0">
            {formatTime(currentSec)}
          </span>

          <div
            role="slider"
            tabIndex={0}
            aria-label="Track playback position"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progressPct)}
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const pct = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
              onSeekPct(pct);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight") onSeekPct(Math.min(100, progressPct + 4));
              if (e.key === "ArrowLeft") onSeekPct(Math.max(0, progressPct - 4));
            }}
            className="flex-1 h-2 bg-black border border-[#f0ece1]/20 relative cursor-pointer overflow-hidden"
          >
            <div
              className="absolute inset-y-0 left-0 bg-[#ff6b2b] transition-[width] duration-150"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <span className="font-mono-tabular text-xs text-[#938b7f] w-11 text-right shrink-0">
            {project.length}
          </span>

          <button
            type="button"
            onClick={() => onSeekPct(0)}
            aria-label="Return to start"
            className="h-8 w-8 border border-[#f0ece1]/15 bg-[#0e0d0c] text-[#b8b1a5] hover:text-[#f0ece1] hover:border-[#f0ece1]/35 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <RotateCcw size={13} />
          </button>
        </div>

        {/* Section Strips + Waveform */}
        <div className="space-y-2">
          <div className="flex w-full gap-1">
            {project.sections.map((s) => {
              const selected = s.id === section.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    onSelectSection(s.id);
                    onSeekPct(s.startPct + 1);
                  }}
                  style={{ width: `${s.widthPct}%` }}
                  className={`px-2 py-1.5 text-[10px] font-mono-tabular uppercase tracking-wide text-left truncate transition-colors cursor-pointer border ${
                    selected
                      ? "bg-[#1b1916] text-[#f0ece1] border-[#ff6b2b]"
                      : "bg-[#0e0d0c] text-[#938b7f] hover:text-[#f0ece1] border-[#f0ece1]/12"
                  }`}
                >
                  <span
                    className="inline-block w-1.5 h-1.5 mr-1.5 align-middle"
                    style={{ backgroundColor: s.color }}
                    aria-hidden="true"
                  />
                  {s.label}
                </button>
              );
            })}
          </div>

          <div
            className="h-28 w-full flex items-end gap-[2px] px-2 py-2.5 bg-black border border-[#f0ece1]/20 relative cursor-pointer overflow-hidden"
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const pct = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
              onSeekPct(pct);
            }}
          >
            {project.waveform.map((amp, i) => {
              const barPct = (i / project.waveform.length) * 100;
              const inSelected =
                barPct >= section.startPct && barPct <= section.startPct + section.widthPct;
              const played = barPct <= progressPct;
              return (
                <span
                  key={i}
                  className="flex-1 transition-colors duration-150"
                  style={{
                    height: `${amp}%`,
                    backgroundColor: played
                      ? inSelected
                        ? "#d4ff32"
                        : "#ff6b2b"
                      : inSelected
                      ? "rgba(255, 107, 43, 0.45)"
                      : "rgba(240, 236, 225, 0.16)",
                  }}
                />
              );
            })}
            <div
              className="absolute inset-y-0 w-[2px] bg-[#d4ff32] pointer-events-none"
              style={{ left: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Focused Section Coach Note */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#f0ece1]/12">
          <p className="text-[11px] text-[#b8b1a5] leading-relaxed max-w-xl">
            <span className="font-mono-tabular text-[10px] uppercase text-[#ff6b2b] mr-2">
              Section {String(sectionIndex).padStart(2, "0")} · {section.label}
            </span>
            {section.coachNote}
          </p>
          <div className="flex items-center gap-2 shrink-0">
            {jumpTarget && (
              <button
                type="button"
                onClick={() => {
                  onSelectSection(jumpTarget.id);
                  onSeekPct(jumpTarget.startPct + 1);
                }}
                className="text-[10px] font-mono-tabular uppercase tracking-wider text-[#f0ece1] hover:text-[#ff6b2b] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {jumpTarget.label}
                <ArrowRight size={12} />
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                onAskCopilot(
                  `How should I refine the ${section.label} section of "${project.title}" (${project.genre}, ${project.bpm} BPM, ${project.musicalKey})?`
                )
              }
              className="px-2.5 py-1.5 border border-[#f0ece1]/25 bg-[#0e0d0c] text-[10px] font-mono-tabular uppercase tracking-wider text-[#f0ece1] hover:bg-[#ff6b2b] hover:border-[#ff6b2b] hover:text-[#0e0d0c] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Ask Copilot
            </button>
          </div>
        </div>
      </section>

      {/* Live Phase / Motion Scope & Dynamics */}
      <aside
        className={`${sideSlot ? "xl:col-span-3" : "xl:col-span-4"} studio-surface-warm p-5 flex flex-col justify-between gap-4`}
      >
        <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#f0ece1]/12">
          <div>
            <p className="text-[10px] font-mono-tabular uppercase tracking-[0.14em] text-[#938b7f]">
              Live Analysis
            </p>
            <h3 className="font-display text-lg font-bold uppercase tracking-tight text-[#f0ece1]">
              Phase & Motion
            </h3>
          </div>
          <span
            className={`font-mono-tabular text-[10px] uppercase px-1.5 py-0.5 border ${
              isPlaying
                ? "text-[#d4ff32] border-[#d4ff32]/50 bg-[#d4ff32]/10"
                : "text-[#b8b1a5] border-[#f0ece1]/20 bg-[#0e0d0c]"
            }`}
          >
            {isPlaying ? "Running" : "Held"}
          </span>
        </div>

        <div className="bg-black border border-[#f0ece1]/15 p-2 flex items-center justify-center">
          <canvas
            ref={canvasRef}
            width={280}
            height={176}
            className="w-full h-40 block"
            aria-label="Stereo phase and motion visualizer"
          />
        </div>

        <div className="flex items-baseline justify-between border-b border-[#f0ece1]/12 pb-3">
          <div>
            <span className="font-mono-tabular text-3xl font-bold text-[#f0ece1]">
              {grooveScore}
            </span>
            <span className="ml-2 text-[10px] uppercase tracking-wider text-[#938b7f]">
              Groove
            </span>
          </div>
          <span className="text-[10px] font-mono-tabular uppercase text-[#d4ff32]">
            {grooveScore >= 85 ? "Pocket locked" : "Tune swing"}
          </span>
        </div>

        <dl className="grid grid-cols-3 gap-2">
          <div>
            <dt className="text-[10px] uppercase tracking-wider text-[#938b7f]">Phase</dt>
            <dd className="font-mono-tabular text-xs font-bold text-[#f0ece1] mt-0.5">
              +{project.phaseValue.toFixed(2)}
            </dd>
          </div>
          <div>
            <dt className="text-[10px] uppercase tracking-wider text-[#938b7f]">Headrm</dt>
            <dd className="font-mono-tabular text-xs font-bold text-[#f0ece1] mt-0.5">
              {project.headroomDb.toFixed(1)} dB
            </dd>
          </div>
          <div>
            <dt className="text-[10px] uppercase tracking-wider text-[#938b7f]">Dyn</dt>
            <dd className="font-mono-tabular text-xs font-bold text-[#f0ece1] mt-0.5">
              {project.dynamicsLu.toFixed(1)} LU
            </dd>
          </div>
        </dl>
      </aside>

      {/* Optional 3rd Console Column (Recent Jobs Queue on Home view) */}
      {sideSlot && <div className="xl:col-span-3">{sideSlot}</div>}
    </div>
  );
}
