import { useEffect, useRef } from "react";
import { Gauge, Play, RotateCcw, Square } from "lucide-react";
import { audioEngine } from "../lib/audioEngine";

interface LevelMetersProps {
  variant: "horizontal" | "mastering";
  isPlaying?: boolean;
  onTogglePlay?: () => void;
  targetHeadroomDb?: number;
}

const MIN_DB = -48;
const MAX_DB = 3;
const DB_RANGE = MAX_DB - MIN_DB;
const DB_TICKS = [-48, -36, -24, -18, -12, -6, -3, 0, 3];
const HOLD_DURATION_MS = 1400;

function linearToDb(amp: number): number {
  if (amp <= 0.00001) return -96;
  return 20 * Math.log10(amp);
}

function dbToNorm(db: number): number {
  if (db <= MIN_DB) return 0;
  if (db >= MAX_DB) return 1;
  // Slightly perceptually weighted curve so -18..-6 dB gets generous visual resolution
  const linear = (db - MIN_DB) / DB_RANGE;
  return Math.pow(linear, 1.35);
}

function formatDb(db: number): string {
  if (db <= -60) return "-∞";
  const sign = db > 0.05 ? "+" : "";
  return `${sign}${db.toFixed(1)}`;
}

interface MeterChannelState {
  peakLin: number;
  rmsLin: number;
  holdLin: number;
  holdUntil: number;
  clipped: boolean;
}

function createChannelState(): MeterChannelState {
  return { peakLin: 0, rmsLin: 0, holdLin: 0, holdUntil: 0, clipped: false };
}

export function LevelMeters({
  variant,
  isPlaying = false,
  onTogglePlay,
  targetHeadroomDb = -6,
}: LevelMetersProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const peakReadoutRef = useRef<HTMLSpanElement | null>(null);
  const rmsReadoutRef = useRef<HTMLSpanElement | null>(null);
  const crestReadoutRef = useRef<HTMLSpanElement | null>(null);
  const clipBadgeRef = useRef<HTMLButtonElement | null>(null);

  const stateRef = useRef<{
    left: MeterChannelState;
    right: MeterChannelState;
    corr: number;
    maxPeakDb: number;
  }>({
    left: createChannelState(),
    right: createChannelState(),
    corr: 1,
    maxPeakDb: -96,
  });

  const resetPeaks = () => {
    const s = stateRef.current;
    s.left.holdLin = s.left.peakLin;
    s.right.holdLin = s.right.peakLin;
    s.left.holdUntil = 0;
    s.right.holdUntil = 0;
    s.left.clipped = false;
    s.right.clipped = false;
    s.maxPeakDb = -96;
    if (peakReadoutRef.current) peakReadoutRef.current.textContent = "-∞ dB";
    if (rmsReadoutRef.current) rmsReadoutRef.current.textContent = "-∞ dB";
    if (crestReadoutRef.current) crestReadoutRef.current.textContent = "-- dB";
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    let lastReadoutAt = 0;
    let leftBuf: Float32Array<ArrayBuffer> | null = null;
    let rightBuf: Float32Array<ArrayBuffer> | null = null;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
    ro?.observe(canvas);

    const drawHorizontal = (w: number, h: number) => {
      const s = stateRef.current;
      const padL = 22;
      const padR = 10;
      const scaleH = 16;
      const trackW = Math.max(40, w - padL - padR);
      const trackTop = 6;
      const barH = Math.max(10, Math.floor((h - scaleH - 18) / 2));
      const gap = 6;

      ctx.fillStyle = "#17120e";
      ctx.fillRect(0, 0, w, h);

      // Headroom target marker line (e.g. -6 dB)
      const targetNorm = dbToNorm(targetHeadroomDb);
      const targetX = padL + targetNorm * trackW;

      // Optimal premaster sweet-spot band (-12 dB to -6 dB)
      const optStart = padL + dbToNorm(-12) * trackW;
      const optEnd = padL + dbToNorm(-6) * trackW;
      ctx.fillStyle = "rgba(201, 243, 74, 0.1)";
      ctx.fillRect(optStart, trackTop, Math.max(2, optEnd - optStart), barH * 2 + gap);

      // Grid lines & scale ticks
      ctx.font = '500 9.5px "Geist Mono", monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      for (const db of DB_TICKS) {
        const x = padL + dbToNorm(db) * trackW;
        ctx.strokeStyle =
          db === 0
            ? "rgba(255, 90, 67, 0.72)"
            : db === Math.round(targetHeadroomDb)
            ? "rgba(240, 146, 72, 0.72)"
            : "rgba(255, 244, 232, 0.16)";
        ctx.lineWidth = db === 0 ? 1.3 : 1;
        ctx.beginPath();
        ctx.moveTo(x, trackTop);
        ctx.lineTo(x, trackTop + barH * 2 + gap);
        ctx.stroke();

        if (db !== 3 || w > 380) {
          ctx.fillStyle =
            db === 0
              ? "#ff6b57"
              : db === Math.round(targetHeadroomDb)
              ? "#f6a45b"
              : "#cbbba9";
          ctx.fillText(db > 0 ? `+${db}` : String(db), x, trackTop + barH * 2 + gap + 4);
        }
      }

      const drawLane = (label: string, ch: MeterChannelState, y: number) => {
        // Channel label
        ctx.fillStyle = ch.clipped ? "#ff6b57" : "#d8c9ba";
        ctx.font = '700 10px "Geist Mono", monospace';
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(label, 5, y + barH / 2);

        // Backlit background track
        ctx.fillStyle = "#2b221b";
        ctx.fillRect(padL, y, trackW, barH);

        const peakNorm = dbToNorm(linearToDb(ch.peakLin));
        const rmsNorm = dbToNorm(linearToDb(ch.rmsLin));
        const holdNorm = dbToNorm(linearToDb(ch.holdLin));

        // Peak outer bar (segmented gradient)
        if (peakNorm > 0.002) {
          const pw = peakNorm * trackW;
          const grad = ctx.createLinearGradient(padL, 0, padL + trackW, 0);
          grad.addColorStop(0, "#c9f34a");
          grad.addColorStop(dbToNorm(-12), "#d6ff5b");
          grad.addColorStop(dbToNorm(-6), "#f6b249");
          grad.addColorStop(dbToNorm(-1), "#f09248");
          grad.addColorStop(dbToNorm(0), "#ff5a43");
          grad.addColorStop(1, "#ff3b30");
          ctx.globalAlpha = 0.64;
          ctx.fillStyle = grad;
          ctx.fillRect(padL, y + 1, pw, barH - 2);
          ctx.globalAlpha = 1;
        }

        // RMS solid inner core bar with subtle phosphor glow
        if (rmsNorm > 0.002) {
          const rw = rmsNorm * trackW;
          const grad = ctx.createLinearGradient(padL, 0, padL + trackW, 0);
          grad.addColorStop(0, "#c9f34a");
          grad.addColorStop(dbToNorm(-10), "#d9ff63");
          grad.addColorStop(dbToNorm(-4), "#f09248");
          grad.addColorStop(1, "#ff5a43");
          ctx.save();
          ctx.shadowColor = "rgba(201, 243, 74, 0.55)";
          ctx.shadowBlur = 10;
          ctx.fillStyle = grad;
          ctx.fillRect(padL, y + 2, rw, Math.max(4, barH - 4));
          ctx.restore();
        }

        // Subtle LED segment dividers
        ctx.fillStyle = "rgba(23, 18, 14, 0.52)";
        const segStep = 6;
        for (let sx = padL + segStep; sx < padL + trackW; sx += segStep) {
          ctx.fillRect(sx, y, 1.5, barH);
        }

        // Peak-hold tick needle with glow
        if (holdNorm > 0.01) {
          const hx = padL + holdNorm * trackW;
          const holdDb = linearToDb(ch.holdLin);
          const needleColor = holdDb >= -0.3 ? "#ff4d3d" : holdDb >= -6 ? "#f6a45b" : "#fffaf3";
          ctx.save();
          ctx.shadowColor = needleColor;
          ctx.shadowBlur = 8;
          ctx.fillStyle = needleColor;
          ctx.fillRect(Math.max(padL, hx - 1.5), y, 2.5, barH);
          ctx.restore();
        }

        // Right-edge clip lamp
        if (ch.clipped) {
          ctx.fillStyle = "#ff3b30";
          ctx.fillRect(padL + trackW - 4, y, 4, barH);
        }
      };

      drawLane("L", s.left, trackTop);
      drawLane("R", s.right, trackTop + barH + gap);

      // Dashed target headroom marker spanning both lanes
      ctx.save();
      ctx.strokeStyle = "rgba(246, 164, 91, 0.85)";
      ctx.shadowColor = "rgba(240, 146, 72, 0.55)";
      ctx.shadowBlur = 6;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(targetX, trackTop - 2);
      ctx.lineTo(targetX, trackTop + barH * 2 + gap + 2);
      ctx.stroke();
      ctx.restore();
    };

    const drawVerticalMastering = (w: number, h: number) => {
      const s = stateRef.current;
      ctx.fillStyle = "#17120e";
      ctx.fillRect(0, 0, w, h);

      const padTop = 14;
      const padBot = 24;
      const corrH = 16;
      const meterAreaH = Math.max(60, h - padTop - padBot - corrH - 8);
      const scaleW = 30;
      const availW = Math.max(70, w - scaleW - 20);
      const barW = Math.max(20, Math.min(46, Math.floor((availW - 18) / 2)));
      const totalBarsW = barW * 2 + 12;
      const startX = Math.floor((w - totalBarsW + scaleW * 0.4) / 2);

      // Target -6 dB premaster optimal sweet spot zone (-12 dB to -6 dB)
      const zoneTopY = padTop + (1 - dbToNorm(-6)) * meterAreaH;
      const zoneBotY = padTop + (1 - dbToNorm(-12)) * meterAreaH;
      ctx.fillStyle = "rgba(201, 243, 74, 0.14)";
      ctx.fillRect(startX - 4, zoneTopY, totalBarsW + 8, Math.max(1, zoneBotY - zoneTopY));

      // dB horizontal lines & labels
      ctx.font = '500 9.5px "Geist Mono", monospace';
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      for (const db of DB_TICKS) {
        const y = padTop + (1 - dbToNorm(db)) * meterAreaH;
        const isTarget = db === Math.round(targetHeadroomDb);
        ctx.strokeStyle =
          db === 0
            ? "rgba(255, 90, 67, 0.72)"
            : isTarget
            ? "rgba(240, 146, 72, 0.75)"
            : "rgba(255, 244, 232, 0.16)";
        ctx.lineWidth = db === 0 || isTarget ? 1.25 : 1;
        ctx.beginPath();
        ctx.moveTo(startX - 4, y);
        ctx.lineTo(startX + totalBarsW + 4, y);
        ctx.stroke();

        ctx.fillStyle = db === 0 ? "#ff6b57" : isTarget ? "#f6a45b" : "#cbbba9";
        ctx.fillText(db > 0 ? `+${db}` : String(db), startX - 9, y);
      }

      const drawColumn = (label: string, ch: MeterChannelState, x: number) => {
        // Backlit track backing
        ctx.fillStyle = "#2b221b";
        ctx.fillRect(x, padTop, barW, meterAreaH);

        const peakNorm = dbToNorm(linearToDb(ch.peakLin));
        const rmsNorm = dbToNorm(linearToDb(ch.rmsLin));
        const holdNorm = dbToNorm(linearToDb(ch.holdLin));

        const grad = ctx.createLinearGradient(0, padTop + meterAreaH, 0, padTop);
        grad.addColorStop(0, "#c9f34a");
        grad.addColorStop(dbToNorm(-12), "#d6ff5b");
        grad.addColorStop(dbToNorm(-6), "#f6b249");
        grad.addColorStop(dbToNorm(-1), "#f09248");
        grad.addColorStop(1, "#ff4d3d");

        // Peak outer envelope
        if (peakNorm > 0.002) {
          const ph = peakNorm * meterAreaH;
          ctx.globalAlpha = 0.62;
          ctx.fillStyle = grad;
          ctx.fillRect(x + 1, padTop + meterAreaH - ph, barW - 2, ph);
          ctx.globalAlpha = 1;
        }

        // Solid RMS core column with glow
        if (rmsNorm > 0.002) {
          const rh = rmsNorm * meterAreaH;
          ctx.save();
          ctx.shadowColor = "rgba(201, 243, 74, 0.52)";
          ctx.shadowBlur = 10;
          ctx.fillStyle = grad;
          const inset = Math.max(3, Math.floor(barW * 0.16));
          ctx.fillRect(x + inset, padTop + meterAreaH - rh, barW - inset * 2, rh);
          ctx.restore();
        }

        // Subtle horizontal LED segments
        ctx.fillStyle = "rgba(23, 18, 14, 0.52)";
        for (let sy = padTop + 5; sy < padTop + meterAreaH; sy += 5) {
          ctx.fillRect(x, sy, barW, 1.3);
        }

        // Peak-hold horizontal cap with glow
        if (holdNorm > 0.01) {
          const hy = padTop + meterAreaH - holdNorm * meterAreaH;
          const holdDb = linearToDb(ch.holdLin);
          const capColor = holdDb >= -0.3 ? "#ff4d3d" : holdDb >= -6 ? "#f6a45b" : "#fffaf3";
          ctx.save();
          ctx.shadowColor = capColor;
          ctx.shadowBlur = 8;
          ctx.fillStyle = capColor;
          ctx.fillRect(x, Math.max(padTop, hy - 1.5), barW, 2.5);
          ctx.restore();
        }

        // Top clip LED bar
        ctx.fillStyle = ch.clipped ? "#ff3b30" : "rgba(255, 244, 232, 0.16)";
        ctx.fillRect(x, padTop - 7, barW, 4);

        // Label below column
        ctx.fillStyle = ch.clipped ? "#ff6b57" : "#fffaf3";
        ctx.font = '700 10.5px "Geist Mono", monospace';
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillText(label, x + barW / 2, padTop + meterAreaH + 6);
      };

      drawColumn("L", s.left, startX);
      drawColumn("R", s.right, startX + barW + 12);

      // Phase correlation strip (-1 to +1)
      const corrY = h - corrH - 4;
      const corrX = 12;
      const corrW = w - 24;
      ctx.fillStyle = "#2b221b";
      ctx.fillRect(corrX, corrY + 6, corrW, 6);
      // Center zero mark
      ctx.fillStyle = "rgba(255, 244, 232, 0.35)";
      ctx.fillRect(corrX + corrW / 2 - 0.5, corrY + 4, 1, 10);
      // Correlation dot with glow
      const normCorr = Math.max(-1, Math.min(1, s.corr));
      const dotX = corrX + ((normCorr + 1) / 2) * corrW;
      const dotColor = normCorr < 0 ? "#ff5a43" : "#c9f34a";
      ctx.save();
      ctx.shadowColor = dotColor;
      ctx.shadowBlur = 8;
      ctx.fillStyle = dotColor;
      ctx.fillRect(dotX - 3.5, corrY + 5, 7, 8);
      ctx.restore();

      ctx.font = '500 8.5px "Geist Mono", monospace';
      ctx.fillStyle = "#cbbba9";
      ctx.textBaseline = "bottom";
      ctx.textAlign = "left";
      ctx.fillText("-1", corrX, corrY + 4);
      ctx.textAlign = "center";
      ctx.fillText("PHASE CORR", corrX + corrW / 2, corrY + 4);
      ctx.textAlign = "right";
      ctx.fillText("+1", corrX + corrW, corrY + 4);
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const s = stateRef.current;
      const stereo = audioEngine.getStereoAnalysers();

      let rawPeakL = 0;
      let rawRmsL = 0;
      let rawPeakR = 0;
      let rawRmsR = 0;
      let sumLR = 0;
      let sumLL = 0;
      let sumRR = 0;

      if (stereo) {
        const len = stereo.left.fftSize;
        if (!leftBuf || leftBuf.length !== len) {
          leftBuf = new Float32Array(new ArrayBuffer(len * 4));
          rightBuf = new Float32Array(new ArrayBuffer(len * 4));
        }
        stereo.left.getFloatTimeDomainData(leftBuf);
        stereo.right.getFloatTimeDomainData(rightBuf!);

        let sqL = 0;
        let sqR = 0;
        for (let i = 0; i < len; i++) {
          const l = leftBuf[i];
          const r = rightBuf![i];
          const al = Math.abs(l);
          const ar = Math.abs(r);
          if (al > rawPeakL) rawPeakL = al;
          if (ar > rawPeakR) rawPeakR = ar;
          sqL += l * l;
          sqR += r * r;
          sumLR += l * r;
          sumLL += l * l;
          sumRR += r * r;
        }
        rawRmsL = Math.sqrt(sqL / len);
        rawRmsR = Math.sqrt(sqR / len);
      }

      const updateChannel = (ch: MeterChannelState, peak: number, rms: number) => {
        // Fast attack, smooth exponential PPM/RMS release
        const peakDecay = Math.exp(-dt / 0.14);
        const rmsDecay = Math.exp(-dt / 0.28);
        ch.peakLin = peak >= ch.peakLin ? peak : ch.peakLin * peakDecay;
        ch.rmsLin = rms >= ch.rmsLin ? rms * 0.45 + ch.rmsLin * 0.55 : ch.rmsLin * rmsDecay;

        if (ch.peakLin < 0.0005) ch.peakLin = 0;
        if (ch.rmsLin < 0.0005) ch.rmsLin = 0;

        if (peak >= ch.holdLin) {
          ch.holdLin = peak;
          ch.holdUntil = now + HOLD_DURATION_MS;
        } else if (now > ch.holdUntil) {
          ch.holdLin *= Math.exp(-dt / 0.42);
          if (ch.holdLin < 0.0005) ch.holdLin = 0;
        }

        if (peak >= 0.99) ch.clipped = true;
      };

      updateChannel(s.left, rawPeakL, rawRmsL);
      updateChannel(s.right, rawPeakR, rawRmsR);

      const denom = Math.sqrt(sumLL * sumRR);
      const targetCorr = denom > 0.00001 ? sumLR / denom : 1;
      s.corr += (targetCorr - s.corr) * Math.min(1, dt * 8);

      const instPeakDb = linearToDb(Math.max(s.left.peakLin, s.right.peakLin));
      if (instPeakDb > s.maxPeakDb) s.maxPeakDb = instPeakDb;

      // Render crisp canvas frame
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        if (variant === "horizontal") {
          drawHorizontal(rect.width, rect.height);
        } else {
          drawVerticalMastering(rect.width, rect.height);
        }
      }

      // Throttle DOM numeric text updates to ~12fps (zero React re-renders!)
      if (now - lastReadoutAt > 80) {
        lastReadoutAt = now;
        const avgRms = Math.sqrt((s.left.rmsLin ** 2 + s.right.rmsLin ** 2) / 2);
        const rmsDb = linearToDb(avgRms);
        const holdDb = linearToDb(Math.max(s.left.holdLin, s.right.holdLin));
        const crestDb = instPeakDb > -58 && rmsDb > -58 ? Math.max(0, instPeakDb - rmsDb) : -1;

        if (peakReadoutRef.current) {
          peakReadoutRef.current.textContent = `${formatDb(holdDb)} dB`;
          peakReadoutRef.current.style.color =
            holdDb >= -0.3 ? "#ff3b30" : holdDb >= targetHeadroomDb ? "#e8863c" : "#fdfaf6";
        }
        if (rmsReadoutRef.current) {
          rmsReadoutRef.current.textContent = `${formatDb(rmsDb)} dB`;
        }
        if (crestReadoutRef.current) {
          crestReadoutRef.current.textContent = crestDb >= 0 ? `${crestDb.toFixed(1)} dB` : "-- dB";
        }
        if (clipBadgeRef.current) {
          const clipped = s.left.clipped || s.right.clipped;
          clipBadgeRef.current.dataset.clipped = clipped ? "true" : "false";
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro?.disconnect();
    };
  }, [variant, targetHeadroomDb]);

  if (variant === "horizontal") {
    return (
      <section className="studio-surface px-4 py-3 flex flex-col md:flex-row md:items-center gap-3">
        <div className="flex items-center justify-between md:justify-start gap-2.5 shrink-0 md:w-[205px]">
          <div className="flex items-center gap-2 min-w-0">
            <Gauge size={15} className="text-[#f09248] drop-shadow-[0_0_6px_rgba(240,146,72,0.55)] shrink-0" />
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-[#fffaf3] leading-tight">
                Master Output
              </p>
              <p className="text-[10px] font-mono-tabular term-glow-amber leading-tight">
                Peak / RMS · Target {targetHeadroomDb.toFixed(0)} dB
              </p>
            </div>
          </div>
          {onTogglePlay && (
            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? "Stop playback" : "Play loop to meter audio"}
              className={`h-7 w-7 rounded-[4px] border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                isPlaying
                  ? "bg-[#f09248] border-[#f6a45b] text-[#15110d] shadow-[0_0_12px_rgba(240,146,72,0.55)]"
                  : "bg-[#201914] border-[#f8eee4]/20 text-[#fffaf3] hover:border-[#f09248]"
              }`}
            >
              {isPlaying ? <Square size={11} fill="currentColor" /> : <Play size={11} fill="currentColor" />}
            </button>
          )}
        </div>

        <div
          onClick={resetPeaks}
          title="Click to reset peak hold & clip indicators"
          className="flex-1 min-w-0 studio-meter-well p-1 cursor-pointer"
        >
          <canvas ref={canvasRef} className="w-full h-[54px] block" />
        </div>

        <div className="flex items-center gap-4 shrink-0 text-[10.5px] font-mono-tabular">
          <div>
            <p className="text-[9px] uppercase text-[#b09e8e]">Peak Hold</p>
            <span ref={peakReadoutRef} className="text-[#fffaf3] term-glow-cream font-semibold">
              -∞ dB
            </span>
          </div>
          <div>
            <p className="text-[9px] uppercase text-[#b09e8e]">RMS</p>
            <span ref={rmsReadoutRef} className="term-glow-signal font-semibold">
              -∞ dB
            </span>
          </div>
          <div className="hidden sm:block">
            <p className="text-[9px] uppercase text-[#b09e8e]">Crest</p>
            <span ref={crestReadoutRef} className="text-[#d2c3b5] font-semibold">
              -- dB
            </span>
          </div>
          <button
            ref={clipBadgeRef}
            type="button"
            onClick={resetPeaks}
            title="Reset peak hold"
            className="h-7 px-2 rounded-[4px] border border-[#f8eee4]/16 bg-[#201914] text-[#d2c3b5] hover:text-[#fffaf3] hover:border-[#f09248] data-[clipped=true]:bg-[#a33822] data-[clipped=true]:border-[#ff3b30] data-[clipped=true]:text-white inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw size={11} />
            <span className="text-[9.5px] uppercase">Reset</span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="studio-surface p-5 flex flex-col gap-3 h-full">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Gauge size={16} className="text-[#f09248] drop-shadow-[0_0_6px_rgba(240,146,72,0.55)] shrink-0" />
          <h2 className="font-display text-lg font-semibold text-[#fffaf3] truncate">
            Peak &amp; RMS Meters
          </h2>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {onTogglePlay && (
            <button
              type="button"
              onClick={onTogglePlay}
              className={`h-7 px-2.5 rounded-[4px] border text-[10px] font-mono-tabular inline-flex items-center gap-1 cursor-pointer transition-colors ${
                isPlaying
                  ? "bg-[#f09248] border-[#f6a45b] text-[#15110d] font-bold shadow-[0_0_12px_rgba(240,146,72,0.55)]"
                  : "bg-[#201914] border-[#f8eee4]/20 text-[#fffaf3] hover:border-[#f09248]"
              }`}
            >
              {isPlaying ? <Square size={10} fill="currentColor" /> : <Play size={10} fill="currentColor" />}
              {isPlaying ? "Stop" : "Play"}
            </button>
          )}
          <button
            ref={clipBadgeRef}
            type="button"
            onClick={resetPeaks}
            title="Reset peak hold & clip indicators"
            className="h-7 px-2 rounded-[4px] border border-[#f8eee4]/16 bg-[#201914] text-[#d2c3b5] hover:text-[#fffaf3] hover:border-[#f09248] data-[clipped=true]:bg-[#a33822] data-[clipped=true]:border-[#ff3b30] data-[clipped=true]:text-white inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw size={11} />
          </button>
        </div>
      </div>

      <div
        onClick={resetPeaks}
        title="Click to reset peak hold & clip indicators"
        className="flex-1 min-h-[175px] studio-meter-well p-1.5 cursor-pointer"
      >
        <canvas ref={canvasRef} className="w-full h-full min-h-[168px] block" />
      </div>

      <div className="grid grid-cols-3 gap-2 pt-0.5 text-center font-mono-tabular">
        <div className="rounded-[4px] bg-[#201914] border border-[#f8eee4]/14 py-1.5 px-2">
          <p className="text-[9px] uppercase text-[#b09e8e]">Peak</p>
          <span ref={peakReadoutRef} className="text-[11px] font-semibold text-[#fffaf3] term-glow-cream">
            -∞ dB
          </span>
        </div>
        <div className="rounded-[4px] bg-[#201914] border border-[#f8eee4]/14 py-1.5 px-2">
          <p className="text-[9px] uppercase text-[#b09e8e]">RMS</p>
          <span ref={rmsReadoutRef} className="text-[11px] font-semibold term-glow-signal">
            -∞ dB
          </span>
        </div>
        <div className="rounded-[4px] bg-[#201914] border border-[#f8eee4]/14 py-1.5 px-2">
          <p className="text-[9px] uppercase text-[#b09e8e]">Crest</p>
          <span ref={crestReadoutRef} className="text-[11px] font-semibold term-glow-amber">
            -- dB
          </span>
        </div>
      </div>
    </section>
  );
}
