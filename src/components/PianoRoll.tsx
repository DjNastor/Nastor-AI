import { useEffect, useRef, useState } from "react";
import { Play, Square, Download, Trash2, Sparkles } from "lucide-react";
import { audioEngine, exportNotesToMidiBlob, triggerBlobDownload } from "../lib/audioEngine";

interface PianoNote {
  midi: number;
  step: number;
  velocity: number;
  lengthSteps?: number;
}

const SCALES: Record<string, { label: string; notes: Array<{ midi: number; name: string }> }> = {
  "A minor": {
    label: "A minor",
    notes: [
      { midi: 72, name: "C5" },
      { midi: 71, name: "B4" },
      { midi: 69, name: "A4" },
      { midi: 67, name: "G4" },
      { midi: 64, name: "E4" },
      { midi: 62, name: "D4" },
      { midi: 60, name: "C4" },
      { midi: 57, name: "A3" },
    ],
  },
  "D minor": {
    label: "D minor",
    notes: [
      { midi: 74, name: "D5" },
      { midi: 72, name: "C5" },
      { midi: 70, name: "Bb4" },
      { midi: 69, name: "A4" },
      { midi: 65, name: "F4" },
      { midi: 64, name: "E4" },
      { midi: 62, name: "D4" },
      { midi: 57, name: "A3" },
    ],
  },
  "F# minor": {
    label: "F# minor",
    notes: [
      { midi: 73, name: "C#5" },
      { midi: 71, name: "B4" },
      { midi: 69, name: "A4" },
      { midi: 66, name: "F#4" },
      { midi: 64, name: "E4" },
      { midi: 61, name: "C#4" },
      { midi: 59, name: "B3" },
      { midi: 54, name: "F#3" },
    ],
  },
  "G minor": {
    label: "G minor",
    notes: [
      { midi: 74, name: "D5" },
      { midi: 70, name: "Bb4" },
      { midi: 69, name: "A4" },
      { midi: 67, name: "G4" },
      { midi: 65, name: "F4" },
      { midi: 62, name: "D4" },
      { midi: 58, name: "Bb3" },
      { midi: 55, name: "G3" },
    ],
  },
};

const STORAGE_KEY = "nastor_piano_roll_v1";

function starterChordNotes(scaleKey: string, style: "afro" | "3step" | "tech"): PianoNote[] {
  const s = SCALES[scaleKey]?.notes ?? SCALES["A minor"].notes;
  if (style === "afro") {
    return [
      { midi: s[7].midi, step: 0, velocity: 0.8, lengthSteps: 3 },
      { midi: s[6].midi, step: 0, velocity: 0.72, lengthSteps: 3 },
      { midi: s[4].midi, step: 0, velocity: 0.72, lengthSteps: 3 },
      { midi: s[3].midi, step: 3, velocity: 0.64, lengthSteps: 2 },
      { midi: s[5].midi, step: 6, velocity: 0.76, lengthSteps: 2 },
      { midi: s[4].midi, step: 8, velocity: 0.78, lengthSteps: 3 },
      { midi: s[2].midi, step: 8, velocity: 0.74, lengthSteps: 3 },
      { midi: s[1].midi, step: 11, velocity: 0.6, lengthSteps: 2 },
      { midi: s[3].midi, step: 14, velocity: 0.75, lengthSteps: 2 },
    ];
  }
  if (style === "3step") {
    return [
      { midi: s[7].midi, step: 0, velocity: 0.82, lengthSteps: 2 },
      { midi: s[4].midi, step: 2, velocity: 0.66, lengthSteps: 3 },
      { midi: s[3].midi, step: 6, velocity: 0.76, lengthSteps: 3 },
      { midi: s[5].midi, step: 10, velocity: 0.72, lengthSteps: 2 },
      { midi: s[2].midi, step: 12, velocity: 0.78, lengthSteps: 2 },
      { midi: s[1].midi, step: 15, velocity: 0.54, lengthSteps: 1 },
    ];
  }
  return [
    { midi: s[7].midi, step: 0, velocity: 0.88, lengthSteps: 2 },
    { midi: s[7].midi, step: 4, velocity: 0.55, lengthSteps: 2 },
    { midi: s[4].midi, step: 6, velocity: 0.72, lengthSteps: 2 },
    { midi: s[7].midi, step: 8, velocity: 0.86, lengthSteps: 2 },
    { midi: s[3].midi, step: 12, velocity: 0.68, lengthSteps: 2 },
    { midi: s[2].midi, step: 14, velocity: 0.74, lengthSteps: 2 },
  ];
}

export function PianoRoll({
  bpm,
  swing = 0,
  onAskCopilot,
}: {
  bpm: number;
  swing?: number;
  onAskCopilot: (prompt: string) => void;
}) {
  const [scaleKey, setScaleKey] = useState("A minor");
  const [velocity, setVelocity] = useState(0.76);
  const [noteLengthSteps, setNoteLengthSteps] = useState<1 | 2 | 4 | 8>(2);
  const [midiBars, setMidiBars] = useState<1 | 2 | 4>(2);
  const [applySwing, setApplySwing] = useState(true);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [notes, setNotes] = useState<PianoNote[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return JSON.parse(saved) as PianoNote[];
    } catch {
      // ignore
    }
    return starterChordNotes("A minor", "afro");
  });
  const [isPlaying, setIsPlaying] = useState(false);
  const [playStep, setPlayStep] = useState(0);
  const timerRef = useRef<number | null>(null);
  const notesRef = useRef(notes);
  useEffect(() => {
    notesRef.current = notes;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
    } catch {
      // ignore
    }
  }, [notes]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const stop = () => {
    setIsPlaying(false);
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const togglePlay = () => {
    if (isPlaying) {
      stop();
      return;
    }
    setIsPlaying(true);
    let step = 0;
    const tick = () => {
      const stepSec = 60 / Math.max(80, Math.min(160, bpm)) / 4;
      const hit = notesRef.current.filter((n) => n.step === step);
      if (hit.length > 0) {
        const avgLen =
          hit.reduce((sum, n) => sum + (n.lengthSteps ?? 1), 0) / hit.length;
        audioEngine.playChord(
          hit.map((n) => n.midi),
          0.72,
          Math.max(0.24, Math.min(1.6, avgLen * stepSec * 0.95))
        );
      }
      setPlayStep(step);
      step = (step + 1) % 16;
      timerRef.current = window.setTimeout(tick, stepSec * 1000);
    };
    tick();
  };

  const toggleCell = (midi: number, step: number) => {
    const exists = notes.some((n) => n.midi === midi && n.step === step);
    if (exists) {
      setNotes((prev) => prev.filter((n) => !(n.midi === midi && n.step === step)));
    } else {
      const stepSec = 60 / Math.max(80, Math.min(160, bpm)) / 4;
      const clampedLen = Math.min(noteLengthSteps, 16 - step);
      audioEngine.playNote(midi, velocity, Math.max(0.22, clampedLen * stepSec * 0.95));
      setNotes((prev) => [
        ...prev,
        { midi, step, velocity, lengthSteps: clampedLen },
      ]);
    }
  };

  const handleExportMidi = () => {
    if (notes.length === 0) return;
    const usedSwing = applySwing ? swing : 0;
    const blob = exportNotesToMidiBlob(
      bpm,
      notes.map((n) => ({
        midi: n.midi,
        step: n.step,
        lengthSteps: n.lengthSteps ?? 1,
        velocity: n.velocity,
      })),
      {
        swing: usedSwing,
        bars: midiBars,
        trackName: `Nastor Piano Roll — ${scaleKey} (${bpm} BPM)`,
        midiChannel: 0,
      }
    );
    const filename = `nastor-pianoroll-${scaleKey.toLowerCase().replace(/\s+/g, "-")}-${bpm}bpm-${midiBars}bars.mid`;
    triggerBlobDownload(blob, filename);
    setExportNotice(
      `Exported ${filename} (${notes.length * midiBars} notes${usedSwing > 0 ? `, ${usedSwing}% swing` : ""})`
    );
    window.setTimeout(() => setExportNotice(null), 4000);
  };

  const scale = SCALES[scaleKey] ?? SCALES["A minor"];

  return (
    <section className="studio-surface rounded-[4px] p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs text-[#b8a89b] mb-1">Scale-aware MIDI editor · Web Audio synth</p>
          <h2 className="font-display text-2xl font-semibold text-[#fdfaf6]">
            Piano Roll & chord sketches
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={scaleKey}
            onChange={(e) => {
              setScaleKey(e.target.value);
              setNotes(starterChordNotes(e.target.value, "afro"));
            }}
            aria-label="Scale lock"
            className="bg-[#15110d] border border-[#fdfaf6]/12 rounded-[4px] px-3 py-1.5 text-xs text-[#fdfaf6]"
          >
            {Object.keys(SCALES).map((k) => (
              <option key={k} value={k}>{k}</option>
            ))}
          </select>

          <button
            type="button"
            onClick={togglePlay}
            className={`px-3.5 py-1.5 rounded-[4px] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
              isPlaying ? "bg-[#c9f34a] text-[#15110d]" : "bg-[#fdfaf6] text-[#15110d] hover:bg-[#e8863c]"
            }`}
          >
            {isPlaying ? <Square size={12} fill="currentColor" /> : <Play size={12} fill="currentColor" />}
            {isPlaying ? "Stop" : "Play chords"}
          </button>

          <div className="flex items-center rounded-[4px] bg-[#15110d] border border-[#fdfaf6]/14 overflow-hidden">
            <select
              value={midiBars}
              onChange={(e) => setMidiBars(Number(e.target.value) as 1 | 2 | 4)}
              aria-label="Piano roll MIDI export bars"
              className="bg-transparent px-2 py-1.5 text-[11px] font-mono-tabular text-[#b8a89b] border-r border-[#fdfaf6]/12 focus:outline-none cursor-pointer"
            >
              <option value={1} className="bg-[#15110d]">1 bar</option>
              <option value={2} className="bg-[#15110d]">2 bars</option>
              <option value={4} className="bg-[#15110d]">4 bars</option>
            </select>
            <button
              type="button"
              onClick={handleExportMidi}
              disabled={notes.length === 0}
              className="px-3 py-1.5 text-xs font-medium text-[#fdfaf6] hover:bg-[#e8863c] hover:text-[#15110d] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 transition-colors"
            >
              <Download size={13} />
              Export .mid
            </button>
          </div>
        </div>
      </div>

      {/* Starters + Note Length + Velocity + Swing */}
      <div className="flex flex-wrap items-center justify-between gap-3 py-2.5 border-y border-[#fdfaf6]/10 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[#9e8e80] mr-1">Load progression:</span>
          <button
            type="button"
            onClick={() => setNotes(starterChordNotes(scaleKey, "afro"))}
            className="px-2.5 py-1 rounded bg-[#fdfaf6]/[0.06] text-[#fdfaf6] hover:bg-[#e8863c] hover:text-[#15110d] cursor-pointer"
          >
            Afro Minor 9th
          </button>
          <button
            type="button"
            onClick={() => setNotes(starterChordNotes(scaleKey, "3step"))}
            className="px-2.5 py-1 rounded bg-[#fdfaf6]/[0.06] text-[#fdfaf6] hover:bg-[#e8863c] hover:text-[#15110d] cursor-pointer"
          >
            3-Step Soul
          </button>
          <button
            type="button"
            onClick={() => setNotes(starterChordNotes(scaleKey, "tech"))}
            className="px-2.5 py-1 rounded bg-[#fdfaf6]/[0.06] text-[#fdfaf6] hover:bg-[#e8863c] hover:text-[#15110d] cursor-pointer"
          >
            Afro-Tech Pedal
          </button>
          <button
            type="button"
            onClick={() => setNotes([])}
            className="px-2.5 py-1 rounded text-[#9e8e80] hover:text-[#fdfaf6] inline-flex items-center gap-1 cursor-pointer"
          >
            <Trash2 size={12} />
            Clear
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1">
            <span className="text-[#9e8e80] mr-0.5">Note Len</span>
            {([
              { steps: 1, label: "1/16" },
              { steps: 2, label: "1/8" },
              { steps: 4, label: "1/4" },
              { steps: 8, label: "1/2" },
            ] as const).map((len) => (
              <button
                key={len.steps}
                type="button"
                onClick={() => setNoteLengthSteps(len.steps)}
                className={`px-1.5 py-0.5 rounded-[3px] font-mono-tabular text-[10.5px] border cursor-pointer ${
                  noteLengthSteps === len.steps
                    ? "bg-[#e8863c] border-[#e8863c] text-[#15110d] font-semibold"
                    : "bg-[#15110d] border-[#fdfaf6]/12 text-[#b8a89b] hover:text-[#fdfaf6]"
                }`}
              >
                {len.label}
              </button>
            ))}
          </div>

          {swing > 0 && (
            <label className="inline-flex items-center gap-1.5 cursor-pointer text-[11px] text-[#b8a89b]">
              <input
                type="checkbox"
                checked={applySwing}
                onChange={(e) => setApplySwing(e.target.checked)}
                className="accent-[#e8863c]"
              />
              <span>Swing ({swing}%)</span>
            </label>
          )}

          <label className="flex items-center gap-2">
            <span className="text-[#9e8e80]">Velocity</span>
            <input
              type="range"
              min={0.25}
              max={1}
              step={0.05}
              value={velocity}
              onChange={(e) => setVelocity(Number(e.target.value))}
              className="studio-slider w-20"
            />
            <span className="font-mono-tabular text-[#fdfaf6] w-8">{Math.round(velocity * 100)}%</span>
          </label>
        </div>
      </div>

      {/* Note grid */}
      <div className="overflow-x-auto">
        <div className="min-w-[680px] space-y-1">
          {scale.notes.map((row) => (
            <div key={row.midi} className="grid grid-cols-[64px_1fr] gap-2 items-center">
              <button
                type="button"
                onClick={() => audioEngine.playNote(row.midi, velocity, 0.35)}
                className="h-7 rounded bg-[#15110d] border border-[#fdfaf6]/12 px-2 text-left text-[11px] font-mono-tabular text-[#fdfaf6] hover:border-[#e8863c] cursor-pointer"
              >
                {row.name}
              </button>
              <div className="grid grid-cols-16 gap-1">
                {Array.from({ length: 16 }).map((_, step) => {
                  const head = notes.find((n) => n.midi === row.midi && n.step === step);
                  const tail = !head
                    ? notes.find(
                        (n) =>
                          n.midi === row.midi &&
                          step > n.step &&
                          step < n.step + (n.lengthSteps ?? 1)
                      )
                    : undefined;
                  const activeStep = isPlaying && playStep === step;
                  return (
                    <button
                      key={step}
                      type="button"
                      onClick={() => toggleCell(row.midi, step)}
                      aria-label={`${row.name} step ${step + 1}`}
                      className={`h-7 rounded-[4px] border transition-colors cursor-pointer ${
                        head
                          ? activeStep
                            ? "bg-[#c9f34a] border-[#c9f34a]"
                            : "bg-[#e8863c] border-[#e8863c]"
                          : tail
                          ? "bg-[#e8863c]/45 border-[#e8863c]/60"
                          : activeStep
                          ? "bg-[#c9f34a]/20 border-[#c9f34a]/50"
                          : Math.floor(step / 4) % 2 === 1
                          ? "bg-[#fdfaf6]/[0.04] border-[#fdfaf6]/8 hover:border-[#e8863c]/50"
                          : "bg-[#15110d]/75 border-[#fdfaf6]/6 hover:border-[#e8863c]/50"
                      }`}
                      style={
                        head && !activeStep
                          ? { opacity: Math.max(0.45, head.velocity) }
                          : undefined
                      }
                    />
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#9e8e80]">
        <div className="flex flex-wrap items-center gap-3">
          <span>{notes.length} notes in {scale.label} · Saved locally</span>
          {exportNotice && (
            <span className="font-mono-tabular text-[11px] text-[#c9f34a]">
              {exportNotice}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() =>
            onAskCopilot(
              `Suggest a lush 4-bar chord progression and subtle top melody in ${scale.label} at ${bpm} BPM that pairs cleanly with a deep log drum pocket.`
            )
          }
          className="text-[#e8863c] hover:text-[#fdfaf6] inline-flex items-center gap-1.5 font-medium cursor-pointer"
        >
          <Sparkles size={13} />
          Ask Copilot for melody idea
        </button>
      </div>
    </section>
  );
}
