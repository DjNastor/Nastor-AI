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

      // Clear crosshair grid
      ctx.strokeStyle = "rgba(255, 244, 232, 0.16)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(w / 2, 10);
      ctx.lineTo(w / 2, h - 10);
      ctx.moveTo(10, h / 2);
      ctx.lineTo(w - 10, h / 2);
      ctx.stroke();

      // Concentric dashed reference ring
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, Math.min(w, h) * 0.36, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(201, 243, 74, 0.38)";
      ctx.stroke();
      ctx.restore();

      const analyser = audioEngine.getAnalyser();
      let energy = isPlaying ? 0.44 : 0.22;
      if (analyser && isPlaying) {
        analyser.getByteFrequencyData(freqData);
        let sum = 0;
        for (let i = 0; i < 24; i++) sum += freqData[i];
        energy = Math.max(0.24, Math.min(0.95, sum / (24 * 170)));
      }

      // Lissajous phase vector trace with phosphor glow
      phase += isPlaying ? 0.036 : 0.008;
      ctx.save();
      ctx.beginPath();
      const samples = 90;
      const rx = w * 0.33 * (0.48 + energy * 0.6);
      const ry = h * 0.33 * (0.48 + energy * 0.58);
      for (let i = 0; i <= samples; i++) {
        const t = (i / samples) * Math.PI * 2;
        const wobble = Math.sin(t * 3 + phase * 1.4) * 0.14 * energy;
        const x =
          w / 2 +
          Math.sin(t + phase) * rx * (1 + wobble) +
          Math.cos(t * 2 - phase) * rx * 0.16;
        const y = h / 2 + Math.sin(t + phase + 0.62) * ry * (1 - wobble);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.shadowColor = isPlaying ? "rgba(201, 243, 74, 0.7)" : "rgba(201, 243, 74, 0.42)";
      ctx.shadowBlur = isPlaying ? 12 : 6;
      ctx.strokeStyle = isPlaying ? "#c9f34a" : "rgba(201, 243, 74, 0.78)";
      ctx.lineWidth = isPlaying ? 2.2 : 1.75;
      ctx.stroke();
      ctx.restore();

      // Secondary warm echo loop
      ctx.beginPath();
      for (let i = 0; i <= samples; i++) {
        const t = (i / samples) * Math.PI * 2;
        const x = w / 2 + Math.sin(t + phase - 0.5) * rx * 0.66;
        const y = h / 2 + Math.cos(t + phase * 0.7) * ry * 0.6;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = "rgba(246, 164, 91, 0.55)";
      ctx.lineWidth = 1.25;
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
        <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#f8eee4]/14">
          <div className="min-w-0">
            <p className="text-[10px] font-mono-tabular uppercase tracking-[0.12em] term-glow-amber mb-1">
              Arrangement Timeline · {project.catalog}
            </p>
            <h2
              id="arrangement-heading"
              className="font-display text-xl sm:text-2xl font-bold text-[#fffaf3] term-glow-cream tracking-tight"
            >
              {project.title}
            </h2>
          </div>

          <dl className="flex items-center gap-5 shrink-0">
            <div>
              <dt className="text-[10px] font-mono-tabular uppercase tracking-wider text-[#b09e8e]">BPM</dt>
              <dd className="font-mono-tabular text-sm font-bold term-glow-amber">
                {project.bpm}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-mono-tabular uppercase tracking-wider text-[#b09e8e]">Key</dt>
              <dd className="font-mono-tabular text-sm font-bold text-[#fffaf3] term-glow-cream">
                {project.musicalKey}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-mono-tabular uppercase tracking-wider text-[#b09e8e]">Len</dt>
              <dd className="font-mono-tabular text-sm font-bold text-[#fffaf3]">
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
            className="h-9 w-9 rounded-[4px] bg-[#e8863c] text-[#15110d] flex items-center justify-center hover:bg-[#f0954e] transition-colors shrink-0 cursor-pointer"
          >
            {isPlaying ? (
              <Pause size={15} fill="currentColor" />
            ) : (
              <Play size={15} fill="currentColor" className="ml-0.5" />
            )}
          </button>

          <span className="font-mono-tabular text-xs text-[#fdfaf6] w-11 shrink-0">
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
            className="flex-1 h-2 rounded-full bg-[#0c0907] border border-[#fdfaf6]/12 relative cursor-pointer overflow-hidden"
          >
            <div
              className="absolute inset-y-0 left-0 bg-[#e8863c] rounded-full transition-[width] duration-150"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <span className="font-mono-tabular text-xs text-[#9e8e80] w-11 text-right shrink-0">
            {project.length}
          </span>

          <button
            type="button"
            onClick={() => onSeekPct(0)}
            aria-label="Return to start"
            className="h-8 w-8 rounded-[4px] border border-[#fdfaf6]/12 bg-[#0c0907] text-[#b8a89b] hover:text-[#fdfaf6] hover:border-[#fdfaf6]/25 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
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
                  className={`px-2 py-1.5 rounded-[4px] text-[10px] font-mono-tabular uppercase tracking-wide text-left truncate transition-all cursor-pointer border ${
                    selected
                      ? "bg-[#f09248]/18 text-[#fffaf3] border-[#f09248]/70 shadow-[0_0_12px_-4px_rgba(240,146,72,0.55)]"
                      : "bg-[#201914] text-[#cbbba9] hover:text-[#fffaf3] border-[#f8eee4]/12"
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
            className="h-28 w-full flex items-end gap-[2px] px-2.5 py-2.5 studio-meter-well relative cursor-pointer overflow-hidden"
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
                  className="flex-1 rounded-[1px] transition-colors duration-150"
                  style={{
                    height: `${amp}%`,
                    backgroundColor: played
                      ? inSelected
                        ? "#c9f34a"
                        : "#f09248"
                      : inSelected
                      ? "rgba(240, 146, 72, 0.56)"
                      : "rgba(255, 244, 232, 0.25)",
                  }}
                />
              );
            })}
            <div
              className="absolute inset-y-0 w-[2px] bg-[#c9f34a] shadow-[0_0_10px_#c9f34a] pointer-events-none"
              style={{ left: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Focused Section Coach Note */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#f8eee4]/14">
          <p className="text-[11px] text-[#d2c3b5] leading-relaxed max-w-xl">
            <span className="font-mono-tabular text-[10px] uppercase term-glow-amber mr-2">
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
                className="text-[10px] font-mono-tabular uppercase tracking-wider text-[#fdfaf6] hover:text-[#e8863c] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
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
              className="px-2.5 py-1.5 rounded-[4px] border border-[#fdfaf6]/16 bg-[#0c0907] text-[10px] font-mono-tabular uppercase tracking-wider text-[#fdfaf6] hover:bg-[#e8863c] hover:border-[#e8863c] hover:text-[#15110d] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Ask Copilot
            </button>
          </div>
        </div>
      </section>

      {/* Live Phase / Motion Scope & Dynamics */}
      <aside
        className={`${sideSlot ? "xl:col-span-3" : "xl:col-span-4"} studio-surface p-5 flex flex-col justify-between gap-4`}
      >
        <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#f8eee4]/14">
          <div>
            <p className="text-[10px] font-mono-tabular uppercase tracking-[0.12em] term-glow-amber">
              Live Analysis
            </p>
            <h3 className="font-display text-lg font-bold tracking-tight text-[#fffaf3]">
              Phase &amp; Motion
            </h3>
          </div>
          <span
            className={`font-mono-tabular text-[10px] uppercase px-2 py-0.5 rounded-[3px] border ${
              isPlaying
                ? "term-glow-signal border-[#c9f34a]/50 bg-[#c9f34a]/15 shadow-[0_0_12px_-3px_rgba(201,243,74,0.45)]"
                : "text-[#d2c3b5] border-[#f8eee4]/16 bg-[#201914]"
            }`}
          >
            {isPlaying ? "Running" : "Held"}
          </span>
        </div>

        <div className="studio-meter-well p-3 flex items-center justify-center">
          <div className="relative flex items-center justify-center w-[156px] h-[156px] rounded-full border border-dashed border-[#c9f34a]/40 shadow-[inset_0_0_24px_rgba(201,243,74,0.08)]">
            <canvas
              ref={canvasRef}
              width={220}
              height={220}
              className="w-full h-full rounded-full block"
              aria-label="Stereo phase and motion visualizer"
            />
          </div>
        </div>

        <div className="flex items-baseline justify-between border-b border-[#f8eee4]/14 pb-3">
          <div>
            <span className="font-mono-tabular text-3xl font-bold text-[#fffaf3] term-glow-cream">
              {grooveScore}
            </span>
            <span className="ml-2 font-mono-tabular text-[10px] uppercase tracking-wider text-[#b09e8e]">
              Groove
            </span>
          </div>
          <span className="text-[10px] font-mono-tabular uppercase font-semibold term-glow-signal">
            {grooveScore >= 85 ? "Pocket locked" : "Tune swing"}
          </span>
        </div>

        <dl className="grid grid-cols-3 gap-2">
          <div>
            <dt className="text-[10px] font-mono-tabular uppercase tracking-wider text-[#b09e8e]">Phase</dt>
            <dd className="font-mono-tabular text-xs font-bold term-glow-signal mt-0.5">
              +{project.phaseValue.toFixed(2)}
            </dd>
          </div>
          <div>
            <dt className="text-[10px] font-mono-tabular uppercase tracking-wider text-[#b09e8e]">Headroom</dt>
            <dd className="font-mono-tabular text-xs font-bold term-glow-amber mt-0.5">
              {project.headroomDb.toFixed(1)} dB
            </dd>
          </div>
          <div>
            <dt className="text-[10px] font-mono-tabular uppercase tracking-wider text-[#b09e8e]">Dynamics</dt>
            <dd className="font-mono-tabular text-xs font-bold text-[#fffaf3] term-glow-cream mt-0.5">
              {project.dynamicsLu.toFixed(1)} LU
            </dd>
          </div>
        </dl>
      </aside>

      {sideSlot && <div className="xl:col-span-3">{sideSlot}</div>}
    </div>
  );
}
