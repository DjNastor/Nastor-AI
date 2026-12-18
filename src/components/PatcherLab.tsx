import { useState } from "react";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Plus,
  Power,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";

export interface EffectNode {
  id: string;
  name: string;
  type: "EQ" | "Comp" | "Sat" | "Stereo" | "Delay" | "Limiter";
  active: boolean;
  paramLabel: string;
  paramValue: number;
  unit: string;
}

interface SavedChain {
  id: string;
  name: string;
  nodes: EffectNode[];
}

const NODE_LIBRARY: Array<Omit<EffectNode, "id" | "active">> = [
  { name: "High-Pass EQ", type: "EQ", paramLabel: "Cutoff", paramValue: 32, unit: "Hz" },
  { name: "Low-End Bell", type: "EQ", paramLabel: "Gain", paramValue: 2, unit: "dB" },
  { name: "Bus Compressor", type: "Comp", paramLabel: "Glue", paramValue: 35, unit: "%" },
  { name: "Analog Tape Sat", type: "Sat", paramLabel: "Drive", paramValue: 28, unit: "%" },
  { name: "Mid-Side Width", type: "Stereo", paramLabel: "Width", paramValue: 118, unit: "%" },
  { name: "Dub Echo Throw", type: "Delay", paramLabel: "Mix", paramValue: 18, unit: "%" },
  { name: "True Peak Guard", type: "Limiter", paramLabel: "Ceiling", paramValue: -1, unit: "dB" },
];

const DEFAULT_CHAIN: EffectNode[] = [
  { id: "n1", name: "High-Pass EQ", type: "EQ", active: true, paramLabel: "Cutoff", paramValue: 32, unit: "Hz" },
  { id: "n2", name: "Analog Tape Sat", type: "Sat", active: true, paramLabel: "Drive", paramValue: 28, unit: "%" },
  { id: "n3", name: "Bus Compressor", type: "Comp", active: true, paramLabel: "Glue", paramValue: 35, unit: "%" },
  { id: "n4", name: "Mid-Side Width", type: "Stereo", active: true, paramLabel: "Width", paramValue: 118, unit: "%" },
  { id: "n5", name: "True Peak Guard", type: "Limiter", active: true, paramLabel: "Ceiling", paramValue: -1, unit: "dB" },
];

const STORAGE_KEY = "nastor_patcher_chains_v1";

export function PatcherLab({ onAskCopilot }: { onAskCopilot: (prompt: string) => void }) {
  const [chainName, setChainName] = useState("Lukulu Master Warmth");
  const [nodes, setNodes] = useState<EffectNode[]>(DEFAULT_CHAIN);
  const [macros, setMacros] = useState({ warmth: 42, air: 28, glue: 36, width: 55 });
  const [savedChains, setSavedChains] = useState<SavedChain[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as SavedChain[]) : [];
    } catch {
      return [];
    }
  });
  const [notice, setNotice] = useState<string | null>(null);

  const moveNode = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= nodes.length) return;
    const next = [...nodes];
    const [item] = next.splice(idx, 1);
    next.splice(target, 0, item);
    setNodes(next);
  };

  const addNode = (tpl: Omit<EffectNode, "id" | "active">) => {
    setNodes((prev) => [...prev, { ...tpl, id: `n-${Date.now()}`, active: true }]);
  };

  const saveChain = () => {
    const entry: SavedChain = {
      id: `ch-${Date.now()}`,
      name: chainName.trim() || "Untitled Chain",
      nodes: nodes.map((n) => ({ ...n })),
    };
    const next = [entry, ...savedChains.slice(0, 7)];
    setSavedChains(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    setNotice(`Saved "${entry.name}" locally.`);
    setTimeout(() => setNotice(null), 1800);
  };

  return (
    <section className="studio-surface-warm rounded-[4px] p-5 sm:p-6 space-y-5 border border-[#ff6b35]/30">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs text-[#ff6b35] mb-1">FL Patcher-inspired routing designer</p>
          <h2 className="font-display text-2xl font-semibold text-[#e8ecf4]">
            Visual effect chain builder
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={chainName}
            onChange={(e) => setChainName(e.target.value)}
            className="bg-[#0c0d10] border border-[#e8ecf4]/12 rounded-[4px] px-3 py-1.5 text-xs text-[#e8ecf4]"
            aria-label="Chain preset name"
          />
          <button
            type="button"
            onClick={saveChain}
            className="px-3 py-1.5 rounded-[4px] bg-[#ff6b35] text-[#0c0d10] hover:bg-[#ff804f] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Save size={13} />
            Save chain
          </button>
        </div>
      </div>

      {notice && <p className="text-xs text-[#00f2a1]">{notice}</p>}

      {/* Signal Flow Chain */}
      <div className="overflow-x-auto pb-2">
        <div className="flex items-center gap-2 min-w-max">
          <div className="rounded-[4px] bg-[#0c0d10] border border-[#00f2a1]/40 px-3 py-3 text-center shrink-0">
            <p className="text-[10px] font-mono-tabular text-[#00f2a1]">IN</p>
            <p className="text-xs font-semibold text-[#e8ecf4]">Stem Bus</p>
          </div>

          {nodes.map((node, idx) => (
            <div key={node.id} className="flex items-center gap-2 shrink-0">
              <ArrowRight size={14} className="text-[#ff6b35]" />
              <div
                className={`w-[168px] rounded-[4px] p-3 border space-y-2.5 transition-opacity ${
                  node.active
                    ? "bg-[#12151b] border-[#ff6b35]/45"
                    : "bg-[#0c0d10]/60 border-[#e8ecf4]/10 opacity-60"
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] font-mono-tabular text-[#8b96a8]">{node.type}</span>
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => moveNode(idx, -1)}
                      disabled={idx === 0}
                      className="h-5 w-5 rounded hover:bg-[#e8ecf4]/10 text-[#8b96a8] disabled:opacity-30 flex items-center justify-center cursor-pointer"
                      aria-label="Move left"
                    >
                      <ChevronLeft size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveNode(idx, 1)}
                      disabled={idx === nodes.length - 1}
                      className="h-5 w-5 rounded hover:bg-[#e8ecf4]/10 text-[#8b96a8] disabled:opacity-30 flex items-center justify-center cursor-pointer"
                      aria-label="Move right"
                    >
                      <ChevronRight size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setNodes((prev) =>
                          prev.map((n) => (n.id === node.id ? { ...n, active: !n.active } : n))
                        )
                      }
                      className={`h-5 w-5 rounded flex items-center justify-center cursor-pointer ${
                        node.active ? "text-[#00f2a1]" : "text-[#8b96a8]"
                      }`}
                      aria-label={node.active ? "Bypass node" : "Enable node"}
                    >
                      <Power size={11} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setNodes((prev) => prev.filter((n) => n.id !== node.id))}
                      className="h-5 w-5 rounded text-[#8b96a8] hover:text-[#e8ecf4] flex items-center justify-center cursor-pointer"
                      aria-label="Remove node"
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                </div>

                <p className="text-xs font-semibold text-[#e8ecf4] truncate">{node.name}</p>

                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] font-mono-tabular">
                    <span className="text-[#8b96a8]">{node.paramLabel}</span>
                    <span className="text-[#ff6b35]">
                      {node.paramValue} {node.unit}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={node.type === "Limiter" ? -6 : node.type === "EQ" && node.unit === "dB" ? -6 : 0}
                    max={node.unit === "Hz" ? 200 : node.unit === "dB" ? 6 : 150}
                    value={node.paramValue}
                    onChange={(e) =>
                      setNodes((prev) =>
                        prev.map((n) =>
                          n.id === node.id ? { ...n, paramValue: Number(e.target.value) } : n
                        )
                      )
                    }
                    className="studio-slider w-full"
                  />
                </div>
              </div>
            </div>
          ))}

          <ArrowRight size={14} className="text-[#ff6b35]" />
          <div className="rounded-[4px] bg-[#0c0d10] border border-[#ff6b35]/40 px-3 py-3 text-center shrink-0">
            <p className="text-[10px] font-mono-tabular text-[#ff6b35]">OUT</p>
            <p className="text-xs font-semibold text-[#e8ecf4]">Master</p>
          </div>
        </div>
      </div>

      {/* Add module bar + Macros */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-3 border-t border-[#e8ecf4]/10">
        <div className="lg:col-span-7 space-y-2">
          <p className="text-[11px] font-medium text-[#8b96a8]">Add effect block</p>
          <div className="flex flex-wrap gap-1.5">
            {NODE_LIBRARY.map((tpl) => (
              <button
                key={tpl.name}
                type="button"
                onClick={() => addNode(tpl)}
                className="px-2.5 py-1.5 rounded bg-[#e8ecf4]/[0.06] text-[#e8ecf4] hover:bg-[#ff6b35] hover:text-[#0c0d10] text-xs inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus size={12} />
                {tpl.name}
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
          {(["warmth", "air", "glue", "width"] as const).map((m) => (
            <label key={m} className="space-y-1 text-center">
              <span className="text-[10px] uppercase tracking-wider text-[#8b96a8] block">{m}</span>
              <input
                type="range"
                min={0}
                max={100}
                value={macros[m]}
                onChange={(e) => setMacros({ ...macros, [m]: Number(e.target.value) })}
                className="studio-slider w-full"
              />
              <span className="text-[11px] font-mono-tabular text-[#e8ecf4] block">{macros[m]}%</span>
            </label>
          ))}
        </div>
      </div>

      {/* Saved Chains & Copilot Export */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#e8ecf4]/10">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {savedChains.length === 0 ? (
            <span className="text-[#8b96a8]">No saved chains yet. Design a routing path and click Save chain.</span>
          ) : (
            savedChains.map((sc) => (
              <button
                key={sc.id}
                type="button"
                onClick={() => {
                  setChainName(sc.name);
                  setNodes(sc.nodes.map((n) => ({ ...n })));
                }}
                className="px-2.5 py-1 rounded bg-[#0c0d10] border border-[#e8ecf4]/15 text-[#e8ecf4] hover:border-[#ff6b35] cursor-pointer"
              >
                {sc.name}
              </button>
            ))
          )}
        </div>
        <button
          type="button"
          onClick={() =>
            onAskCopilot(
              `Convert this Lukulu Patcher chain ("${chainName}") into concrete FL Studio stock plugin settings and a JUCE 8 DSP blueprint:\n${nodes
                .filter((n) => n.active)
                .map((n, i) => `${i + 1}. ${n.name} (${n.paramLabel}: ${n.paramValue}${n.unit})`)
                .join("\n")}\nMacros: Warmth ${macros.warmth}%, Air ${macros.air}%, Glue ${macros.glue}%, Width ${macros.width}%.`
            )
          }
          className="text-xs font-medium text-[#ff6b35] hover:text-[#e8ecf4] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Sparkles size={13} />
          Convert to FL / JUCE spec
        </button>
      </div>
    </section>
  );
}
