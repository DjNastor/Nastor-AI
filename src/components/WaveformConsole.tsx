import { useEffect, useRef } from "react";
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
      ctx.strokeStyle = "rgba(244, 234, 224, 0.08)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(w / 2, 12);
      ctx.lineTo(w / 2, h - 12);
      ctx.moveTo(12, h / 2);
      ctx.lineTo(w - 12, h / 2);
      ctx.stroke();

      // Concentric reference ring
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, Math.min(w, h) * 0.34, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(200, 122, 50, 0.16)";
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
      const rx = w * 0.32 * (0.45 + energy * 0.65);
      const ry = h * 0.32 * (0.45 + energy * 0.62);
      for (let i = 0; i <= samples; i++) {
        const t = (i / samples) * Math.PI * 2;
        const wobble = Math.sin(t * 3 + phase * 1.4) * 0.14 * energy;
        const x = w / 2 + Math.sin(t + phase) * rx * (1 + wobble) + Math.cos(t * 2 - phase) * rx * 0.18;
        const y = h / 2 + Math.sin(t * 1.0 + phase + 0.62) * ry * (1 - wobble);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = isPlaying ? "#c9f34a" : "rgba(232, 134, 60, 0.68)";
      ctx.lineWidth = isPlaying ? 2 : 1.4;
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
      ctx.strokeStyle = "rgba(232, 134, 60, 0.25)";
      ctx.lineWidth = 1;
      ctx.stroke();

      rafId = requestAnimationFrame(draw);
    };

    draw();
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying]);

  const currentSec = (progressPct / 100) * project.durationSec;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
      {/* Main Arrangement & Waveform Console */}
      <section
        className="xl:col-span-8 studio-surface rounded-xl p-5 sm:p-6 flex flex-col justify-between gap-5"
        aria-labelledby="arrangement-heading"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs text-[#c3b5a4] mb-1">
              Active record · {project.catalog} · {project.genre}
            </p>
            <h2
              id="arrangement-heading"
              className="font-display text-2xl sm:text-3xl font-semibold text-[#f4eae0] tracking-tight"
            >
              {project.title}
            </h2>
          </div>

          <dl className="flex items-center gap-6 shrink-0">
            <div>
              <dt className="text-[11px] text-[#938574]">BPM</dt>
              <dd className="font-mono-tabular text-base font-medium text-[#f4eae0]">
                {project.bpm}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-[#938574]">Key</dt>
              <dd className="font-mono-tabular text-base font-medium text-[#f4eae0]">
                {project.musicalKey}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-[#938574]">Length</dt>
              <dd className="font-mono-tabular text-base font-medium text-[#f4eae0]">
                {project.length}
              </dd>
            </div>
          </dl>
        </div>

        {/* Transport Bar */}
        <div className="flex items-center gap-3 sm:gap-4">
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? "Pause preview" : "Play preview"}
            className="h-10 w-10 rounded-full bg-[#e8863c] text-[#120d0a] flex items-center justify-center hover:bg-[#f0964f] transition-colors shrink-0 cursor-pointer"
          >
            {isPlaying ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" className="ml-0.5" />}
          </button>

          <span className="font-mono-tabular text-xs text-[#f4eae0] w-11 shrink-0">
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
            className="flex-1 h-2 bg-[#f4eae0]/10 rounded-full relative cursor-pointer overflow-hidden"
          >
            <div
              className="absolute inset-y-0 left-0 bg-[#e8863c] rounded-full transition-[width] duration-150"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <span className="font-mono-tabular text-xs text-[#938574] w-11 text-right shrink-0">
            {project.length}
          </span>

          <button
            type="button"
            onClick={() => onSeekPct(0)}
            aria-label="Return to start"
            className="h-8 w-8 rounded-md text-[#c3b5a4] hover:text-[#f4eae0] hover:bg-[#f4eae0]/8 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <RotateCcw size={15} />
          </button>
        </div>

        {/* Section Strips + Waveform */}
        <div className="space-y-2.5">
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
                  className={`px-2 py-1.5 text-[11px] font-medium rounded-md text-left truncate transition-colors cursor-pointer ${
                    selected
                      ? "bg-[#f4eae0]/16 text-[#f4eae0] border border-[#e8863c]/60"
                      : "bg-[#f4eae0]/5 text-[#938574] hover:text-[#f4eae0] border border-transparent"
                  }`}
                >
                  <span
                    className="inline-block w-1.5 h-1.5 rounded-full mr-1.5 align-middle"
                    style={{ backgroundColor: s.color }}
                    aria-hidden="true"
                  />
                  {s.label}
                </button>
              );
            })}
          </div>

          <div
            className="h-28 w-full flex items-end gap-[2px] px-2 py-2.5 rounded-lg bg-[#120d0a]/90 border border-[#f4eae0]/8 relative cursor-pointer overflow-hidden"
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
                  className="flex-1 rounded-t-[2px] transition-colors duration-150"
                  style={{
                    height: `${amp}%`,
                    backgroundColor: played
                      ? inSelected
                        ? "#c9f34a"
                        : "#e8863c"
                      : inSelected
                      ? "rgba(232, 134, 60, 0.5)"
                      : "rgba(244, 234, 224, 0.16)",
                  }}
                />
              );
            })}
            <div
              className="absolute inset-y-0 w-[2px] bg-[#c9f34a] pointer-events-none"
              style={{ left: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Focused Section Coach Note */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#f4eae0]/10">
          <p className="text-sm text-[#c3b5a4] leading-relaxed max-w-2xl">
            <span className="font-mono-tabular text-xs text-[#e8863c] mr-2">
              Section {String(sectionIndex).padStart(2, "0")} · {section.label}
            </span>
            {section.coachNote}
          </p>
          <div className="flex items-center gap-3 shrink-0">
            {jumpTarget && (
              <button
                type="button"
                onClick={() => {
                  onSelectSection(jumpTarget.id);
                  onSeekPct(jumpTarget.startPct + 1);
                }}
                className="text-xs font-medium text-[#f4eae0] hover:text-[#e8863c] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Jump to {jumpTarget.label.toLowerCase()}
                <ArrowRight size={13} />
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                onAskCopilot(
                  `How should I refine the ${section.label} section of "${project.title}" (${project.genre}, ${project.bpm} BPM, ${project.musicalKey})?`
                )
              }
              className="px-3 py-1.5 rounded-md text-xs font-medium bg-[#f4eae0]/8 text-[#f4eae0] hover:bg-[#e8863c] hover:text-[#120d0a] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Ask Copilot
            </button>
          </div>
        </div>
      </section>

      {/* Live Phase / Motion Scope & Dynamics */}
      <aside className="xl:col-span-4 studio-surface-warm rounded-xl p-5 sm:p-6 flex flex-col justify-between gap-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs text-[#938574]">Live analysis</p>
            <h3 className="font-display text-lg font-semibold text-[#f4eae0]">
              Phase & motion
            </h3>
          </div>
          <span className="font-mono-tabular text-xs text-[#c3b5a4]">
            {isPlaying ? "Running" : "Held"}
          </span>
        </div>

        <div className="rounded-lg bg-[#100b09] border border-[#f4eae0]/8 p-2 flex items-center justify-center">
          <canvas
            ref={canvasRef}
            width={280}
            height={176}
            className="w-full h-44 block"
            aria-label="Stereo phase and motion visualizer"
          />
        </div>

        <div className="flex items-baseline justify-between border-b border-[#f4eae0]/10 pb-3">
          <div>
            <span className="font-mono-tabular text-3xl font-semibold text-[#f4eae0]">
              {grooveScore}
            </span>
            <span className="ml-2 text-xs text-[#938574]">Groove index</span>
          </div>
          <span className="text-xs font-medium text-[#c9f34a]">
            {grooveScore >= 85 ? "Pocket locked" : "Tune swing"}
          </span>
        </div>

        <dl className="grid grid-cols-3 gap-3">
          <div>
            <dt className="text-[11px] text-[#938574]">Phase</dt>
            <dd className="font-mono-tabular text-sm font-medium text-[#f4eae0]">
              +{project.phaseValue.toFixed(2)}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] text-[#938574]">Headroom</dt>
            <dd className="font-mono-tabular text-sm font-medium text-[#f4eae0]">
              {project.headroomDb.toFixed(1)} dB
            </dd>
          </div>
          <div>
            <dt className="text-[11px] text-[#938574]">Dynamics</dt>
            <dd className="font-mono-tabular text-sm font-medium text-[#f4eae0]">
              {project.dynamicsLu.toFixed(1)} LU
            </dd>
          </div>
        </dl>
      </aside>
    </div>
  );
}
