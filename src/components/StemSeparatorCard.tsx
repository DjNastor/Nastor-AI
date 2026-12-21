import { useMemo, useState } from "react";
import { Check, Copy, Download, ExternalLink, Layers } from "lucide-react";
import { triggerTextDownload } from "../lib/flBridgeKit";

const MODELS = [
  {
    id: "model_bs_roformer_ep_317_sdr_12.9755.ckpt",
    label: "BS-RoFormer (Best Vocal/Instrumental)",
    stems: "2 stems (Vocals / Instrumental)",
  },
  {
    id: "UVR-MDX-NET-Inst_HQ_4.onnx",
    label: "UVR MDX-NET Inst HQ 4 (Fast ONNX)",
    stems: "2 stems (Vocals / Instrumental)",
  },
  {
    id: "htdemucs_ft.yaml",
    label: "HTDemucs Fine-Tuned (4-Stem Mix)",
    stems: "4 stems (Drums / Bass / Vocals / Other)",
  },
];

export function StemSeparatorCard({ defaultSourceName }: { defaultSourceName?: string }) {
  const [inputPath, setInputPath] = useState(
    defaultSourceName
      ? `C:\\Program Files\\Image-Line\\FL Studio 2026\\${defaultSourceName}`
      : "C:\\Program Files\\Image-Line\\FL Studio 2026\\track.wav"
  );
  const [outputDir, setOutputDir] = useState("C:\\Users\\Public\\Music\\Lukulu Stems");
  const [model, setModel] = useState(MODELS[0].id);
  const [format, setFormat] = useState<"WAV" | "FLAC" | "MP3" | "M4A">("WAV");
  const [singleStem, setSingleStem] = useState<"all" | "Vocals" | "Instrumental">("all");
  const [gpuMode, setGpuMode] = useState<"gpu" | "cpu">("cpu");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const installCmd = useMemo(
    () => (gpuMode === "gpu" ? 'pip install "audio-separator[gpu]"' : 'pip install "audio-separator[cpu]"'),
    [gpuMode]
  );

  const cliCommand = useMemo(() => {
    const parts = [
      `audio-separator "${inputPath}"`,
      `--model_filename ${model}`,
      `--output_format ${format}`,
      `--output_dir "${outputDir}"`,
    ];
    if (singleStem !== "all") {
      parts.push(`--single_stem ${singleStem}`);
    }
    return parts.join(" ");
  }, [inputPath, model, format, outputDir, singleStem]);

  const copy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const downloadBat = () => {
    const bat = [
      "@echo off",
      "title Nastor AI Studio - Stem Separator (python-audio-separator)",
      "echo Running python-audio-separator locally...",
      "echo.",
      `if not exist "${outputDir}" mkdir "${outputDir}"`,
      cliCommand,
      "echo.",
      "echo Done! Check your output folder:",
      `echo ${outputDir}`,
      "pause",
      "",
    ].join("\r\n");
    triggerTextDownload("nastor-separate-stems.bat", bat, "text/plain;charset=utf-8");
  };

  return (
    <section className="studio-surface p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#fdfaf6]/8">
        <div className="flex items-start gap-3">
          <div className="h-9 w-9 rounded-[4px] bg-[#0c0907] border border-[#e8863c]/35 text-[#e8863c] flex items-center justify-center shrink-0">
            <Layers size={16} />
          </div>
          <div>
            <p className="text-[10px] font-mono-tabular uppercase tracking-[0.12em] text-[#e8863c]">
              Local Python Runner · No Cloud Upload
            </p>
            <h2 className="font-display text-lg font-bold text-[#fdfaf6]">
              AI Stem Separation (python-audio-separator)
            </h2>
            <p className="text-xs text-[#9e8e80] max-w-2xl">
              Because `python-audio-separator` runs PyTorch/ONNX models locally on your PC, generate your exact separation command or downloadable `.bat` launcher below.
            </p>
          </div>
        </div>
        <a
          href="https://github.com/nomadkaraoke/python-audio-separator"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] bg-[#0c0907] border border-[#fdfaf6]/12 text-[11px] font-mono-tabular text-[#fdfaf6] hover:border-[#e8863c]"
        >
          GitHub Repo
          <ExternalLink size={12} />
        </a>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-6 space-y-1">
          <label className="text-[10px] font-mono-tabular uppercase text-[#9e8e80]">
            Input audio file path on your PC
          </label>
          <input
            type="text"
            value={inputPath}
            onChange={(e) => setInputPath(e.target.value)}
            className="w-full rounded-[4px] bg-[#0c0907] border border-[#fdfaf6]/12 px-3 py-2 text-xs font-mono-tabular text-[#fdfaf6]"
          />
        </div>
        <div className="md:col-span-6 space-y-1">
          <label className="text-[10px] font-mono-tabular uppercase text-[#9e8e80]">
            Output stems folder
          </label>
          <input
            type="text"
            value={outputDir}
            onChange={(e) => setOutputDir(e.target.value)}
            className="w-full rounded-[4px] bg-[#0c0907] border border-[#fdfaf6]/12 px-3 py-2 text-xs font-mono-tabular text-[#fdfaf6]"
          />
        </div>
        <div className="md:col-span-6 space-y-1">
          <label className="text-[10px] font-mono-tabular uppercase text-[#9e8e80]">
            Separation model
          </label>
          <select
            value={model}
            onChange={(e) => setModel(e.target.value)}
            className="w-full rounded-[4px] bg-[#0c0907] border border-[#fdfaf6]/12 px-2.5 py-2 text-xs text-[#fdfaf6]"
          >
            {MODELS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label} — {m.stems}
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-2 space-y-1">
          <label className="text-[10px] font-mono-tabular uppercase text-[#9e8e80]">
            Format
          </label>
          <select
            value={format}
            onChange={(e) => setFormat(e.target.value as typeof format)}
            className="w-full rounded-[4px] bg-[#0c0907] border border-[#fdfaf6]/12 px-2.5 py-2 text-xs font-mono-tabular text-[#fdfaf6]"
          >
            <option>WAV</option>
            <option>FLAC</option>
            <option>MP3</option>
            <option>M4A</option>
          </select>
        </div>
        <div className="md:col-span-2 space-y-1">
          <label className="text-[10px] font-mono-tabular uppercase text-[#9e8e80]">
            Stem output
          </label>
          <select
            value={singleStem}
            onChange={(e) => setSingleStem(e.target.value as typeof singleStem)}
            className="w-full rounded-[4px] bg-[#0c0907] border border-[#fdfaf6]/12 px-2.5 py-2 text-xs text-[#fdfaf6]"
          >
            <option value="all">All stems</option>
            <option value="Vocals">Vocals only</option>
            <option value="Instrumental">Instrumental only</option>
          </select>
        </div>
        <div className="md:col-span-2 space-y-1">
          <label className="text-[10px] font-mono-tabular uppercase text-[#9e8e80]">
            Install mode
          </label>
          <select
            value={gpuMode}
            onChange={(e) => setGpuMode(e.target.value as typeof gpuMode)}
            className="w-full rounded-[4px] bg-[#0c0907] border border-[#fdfaf6]/12 px-2.5 py-2 text-xs text-[#fdfaf6]"
          >
            <option value="cpu">CPU (any PC)</option>
            <option value="gpu">CUDA GPU</option>
          </select>
        </div>
      </div>

      <div className="space-y-2.5 pt-1">
        <div className="rounded-[4px] bg-[#0c0907] border border-[#fdfaf6]/8 p-3 flex flex-wrap items-center justify-between gap-2">
          <code className="text-[11px] font-mono-tabular text-[#b8a89b] break-all">
            {installCmd}
          </code>
          <button
            type="button"
            onClick={() => copy("install", installCmd)}
            className="px-2.5 py-1 rounded-[4px] bg-[#271f19] border border-[#fdfaf6]/12 text-[10px] font-mono-tabular text-[#fdfaf6] hover:border-[#e8863c] inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            {copiedKey === "install" ? <Check size={11} /> : <Copy size={11} />}
            {copiedKey === "install" ? "Copied" : "Copy install"}
          </button>
        </div>

        <div className="rounded-[4px] bg-[#0c0907] border border-[#fdfaf6]/8 p-3 space-y-2.5">
          <code className="block text-[11px] font-mono-tabular text-[#c9f34a] break-all leading-relaxed">
            {cliCommand}
          </code>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => copy("cmd", cliCommand)}
              className="px-3 py-1.5 rounded-[4px] bg-[#271f19] border border-[#fdfaf6]/16 text-[11px] font-mono-tabular text-[#fdfaf6] hover:border-[#e8863c] inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copiedKey === "cmd" ? <Check size={12} /> : <Copy size={12} />}
              {copiedKey === "cmd" ? "Copied command" : "Copy CLI command"}
            </button>
            <button
              type="button"
              onClick={downloadBat}
              className="px-3 py-1.5 rounded-[4px] bg-[#e8863c] text-[#15110d] hover:bg-[#f0954e] text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download size={12} />
              Download Windows .bat
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
