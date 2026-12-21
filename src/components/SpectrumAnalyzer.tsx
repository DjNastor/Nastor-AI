import { useEffect, useRef, useState } from "react";
import { Activity } from "lucide-react";
import { audioEngine } from "../lib/audioEngine";

export function SpectrumAnalyzer() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hasSignal, setHasSignal] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    let data: Uint8Array<ArrayBuffer> | null = null;
    const peakCaps = new Float32Array(64);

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

    const draw = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const rect = canvas.getBoundingClientRect();
      const width = rect.width;
      const height = rect.height;
      if (width <= 0 || height <= 0) {
        rafId = window.requestAnimationFrame(draw);
        return;
      }

      ctx.clearRect(0, 0, width, height);

      // Clear dB reference grid lines + labels
      const dbLabels = ["-6", "-18", "-30"];
      ctx.lineWidth = 1;
      ctx.font = '500 9px "Geist Mono", monospace';
      ctx.textAlign = "left";
      ctx.textBaseline = "bottom";
      for (let i = 1; i < 4; i++) {
        const y = (height / 4) * i;
        ctx.strokeStyle = i === 1 ? "rgba(240, 146, 72, 0.24)" : "rgba(255, 244, 232, 0.14)";
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();

        ctx.fillStyle = i === 1 ? "#f6a45b" : "#b09e8e";
        ctx.fillText(`${dbLabels[i - 1]} dB`, 4, y - 2);
      }

      const analyser = audioEngine.getAnalyser();
      if (!analyser) {
        ctx.save();
        ctx.shadowColor = "rgba(240, 146, 72, 0.55)";
        ctx.shadowBlur = 8;
        ctx.strokeStyle = "rgba(240, 146, 72, 0.72)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, height - 6);
        ctx.lineTo(width, height - 6);
        ctx.stroke();
        ctx.restore();
        rafId = window.requestAnimationFrame(draw);
        return;
      }

      const bufferLength = analyser.frequencyBinCount;
      if (!data || data.length !== bufferLength) {
        data = new Uint8Array(new ArrayBuffer(bufferLength));
      }
      analyser.getByteFrequencyData(data);

      let peak = 0;
      for (let i = 0; i < bufferLength; i++) if (data[i] > peak) peak = data[i];
      setHasSignal((prev) => {
        const next = peak > 4;
        return prev === next ? prev : next;
      });

      const barCount = Math.min(64, bufferLength);
      const barWidth = width / barCount;
      const decay = Math.exp(-dt / 0.42);
      for (let i = 0; i < barCount; i++) {
        const val = data[i] / 255;
        peakCaps[i] = val >= peakCaps[i] ? val : peakCaps[i] * decay;
        if (peakCaps[i] < 0.005) peakCaps[i] = 0;

        const barH = Math.max(3, val * (height - 14));
        const x = i * barWidth;
        const y = height - barH;
        const grad = ctx.createLinearGradient(0, y, 0, height);
        grad.addColorStop(0, val > 0.68 ? "#c9f34a" : "#f6a45b");
        grad.addColorStop(0.55, "#e8863c");
        grad.addColorStop(1, "rgba(182, 74, 38, 0.58)");
        ctx.fillStyle = grad;
        ctx.fillRect(x + 1, y, Math.max(2, barWidth - 2.5), barH);

        if (peakCaps[i] > 0.02) {
          const capY = height - Math.max(3, peakCaps[i] * (height - 14)) - 2;
          const capColor = peakCaps[i] > 0.68 ? "#c9f34a" : "#fffaf3";
          ctx.save();
          ctx.shadowColor = capColor;
          ctx.shadowBlur = 7;
          ctx.fillStyle = capColor;
          ctx.fillRect(x + 1, capY, Math.max(2, barWidth - 2.5), 2.5);
          ctx.restore();
        }
      }

      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro?.disconnect();
    };
  }, []);

  return (
    <section className="studio-surface p-5 flex flex-col gap-3 h-full">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Activity size={16} className="text-[#f09248] drop-shadow-[0_0_6px_rgba(240,146,72,0.55)]" />
          <h2 className="font-display text-lg font-semibold text-[#fffaf3]">
            Live FFT spectrum analyzer
          </h2>
        </div>
        <span
          className={`text-[11px] font-mono-tabular ${
            hasSignal ? "term-glow-signal font-semibold" : "text-[#cbbba9]"
          }`}
        >
          {hasSignal ? "Receiving Web Audio signal" : "Idle — press Space or Play"}
        </span>
      </div>

      <div className="flex-1 flex flex-col studio-meter-well p-2.5">
        <canvas
          ref={canvasRef}
          className="w-full flex-1 min-h-[175px] block"
        />
        <div className="flex justify-between text-[10px] font-mono-tabular text-[#cbbba9] px-1 pt-1.5">
          <span>30 Hz</span>
          <span>120 Hz</span>
          <span>450 Hz</span>
          <span>1.8 kHz</span>
          <span>6 kHz</span>
          <span>16 kHz</span>
        </div>
      </div>
    </section>
  );
}
