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
    const draw = () => {
      const width = canvas.width;
      const height = canvas.height;
      ctx.clearRect(0, 0, width, height);

      // Subtle dB grid lines
      ctx.strokeStyle = "rgba(240, 236, 225, 0.08)";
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
        ctx.strokeStyle = "rgba(255, 107, 43, 0.4)";
        ctx.beginPath();
        ctx.moveTo(0, height - 6);
        ctx.lineTo(width, height - 6);
        ctx.stroke();
        rafId = window.requestAnimationFrame(draw);
        return;
      }

      const bufferLength = analyser.frequencyBinCount;
      const data = new Uint8Array(bufferLength);
      analyser.getByteFrequencyData(data);

      let peak = 0;
      for (let i = 0; i < bufferLength; i++) if (data[i] > peak) peak = data[i];
      setHasSignal((prev) => {
        const next = peak > 4;
        return prev === next ? prev : next;
      });

      const barCount = Math.min(64, bufferLength);
      const barWidth = width / barCount;
      for (let i = 0; i < barCount; i++) {
        const val = data[i] / 255;
        const barH = Math.max(2, val * (height - 14));
        const x = i * barWidth;
        const y = height - barH;
        const grad = ctx.createLinearGradient(0, y, 0, height);
        grad.addColorStop(0, val > 0.72 ? "#d4ff32" : "#ff6b2b");
        grad.addColorStop(1, "rgba(142, 43, 24, 0.35)");
        ctx.fillStyle = grad;
        ctx.fillRect(x + 1, y, Math.max(1, barWidth - 3), barH);
      }

      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return (
    <section className="studio-surface rounded-none p-5 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Activity size={16} className="text-[#ff6b2b]" />
          <h2 className="font-display text-lg font-semibold text-[#f0ece1]">
            Live FFT spectrum analyzer
          </h2>
        </div>
        <span className={`text-[11px] font-mono-tabular ${hasSignal ? "text-[#d4ff32]" : "text-[#938b7f]"}`}>
          {hasSignal ? "Receiving Web Audio signal" : "Idle — press Space or Play loop"}
        </span>
      </div>

      <div className="rounded-none bg-[#0e0d0c] border border-[#f0ece1]/10 p-2">
        <canvas
          ref={canvasRef}
          width={860}
          height={150}
          className="w-full h-[140px] block"
        />
        <div className="flex justify-between text-[10px] font-mono-tabular text-[#938b7f] px-1 pt-1">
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
