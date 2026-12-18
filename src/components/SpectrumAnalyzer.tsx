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

      // Subtle dB grid lines
      ctx.strokeStyle = "rgba(248, 238, 228, 0.08)";
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i++) {
        const y = (height / 4) * i;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      const analyser = audioEngine.getAnalyser();
      if (!analyser) {
        ctx.strokeStyle = "rgba(232, 134, 60, 0.45)";
        ctx.beginPath();
        ctx.moveTo(0, height - 6);
        ctx.lineTo(width, height - 6);
        ctx.stroke();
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

        const barH = Math.max(2, val * (height - 14));
        const x = i * barWidth;
        const y = height - barH;
        const grad = ctx.createLinearGradient(0, y, 0, height);
        grad.addColorStop(0, val > 0.72 ? "#c9f34a" : "#e8863c");
        grad.addColorStop(1, "rgba(142, 43, 24, 0.32)");
        ctx.fillStyle = grad;
        ctx.fillRect(x + 1, y, Math.max(1.5, barWidth - 3), barH);

        if (peakCaps[i] > 0.02) {
          const capY = height - Math.max(2, peakCaps[i] * (height - 14)) - 2;
          ctx.fillStyle = peakCaps[i] > 0.72 ? "#c9f34a" : "#fdfaf6";
          ctx.fillRect(x + 1, capY, Math.max(1.5, barWidth - 3), 2);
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
          <Activity size={16} className="text-[#e8863c]" />
          <h2 className="font-display text-lg font-semibold text-[#fdfaf6]">
            Live FFT spectrum analyzer
          </h2>
        </div>
        <span className={`text-[11px] font-mono-tabular ${hasSignal ? "text-[#c9f34a]" : "text-[#9e8e80]"}`}>
          {hasSignal ? "Receiving Web Audio signal" : "Idle — press Space or Play"}
        </span>
      </div>

      <div className="flex-1 flex flex-col rounded-[4px] bg-[#0c0907] border border-[#fdfaf6]/8 p-2">
        <canvas
          ref={canvasRef}
          className="w-full flex-1 min-h-[175px] block"
        />
        <div className="flex justify-between text-[10px] font-mono-tabular text-[#9e8e80] px-1 pt-1.5">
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
