import { useMemo, useRef, useState } from "react";
import {
  Check,
  Download,
  Plus,
  Power,
  Search,
  Sliders,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  ChannelRoutingEntry,
  PatternChannel,
  PresetItem,
  VstPluginSlot,
} from "../types/studio";

interface PresetLibraryModalProps {
  open: boolean;
  onClose: () => void;
  presets: PresetItem[];
  bpm: number;
  swing: number;
  channels: PatternChannel[];
  activeGenre: string;
  activeKey: string;
  onSavePreset: (preset: PresetItem) => void;
  onLoadPreset: (preset: PresetItem) => void;
  onDeletePreset: (preset: PresetItem) => void;
  cloudSignedIn: boolean;
}

const CATEGORIES: Array<"All" | PresetItem["category"]> = [
  "All",
  "Drums",
  "Mix Chain",
  "Mastering",
  "Synth",
  "Template",
  "Effect",
];

const SEND_BUSES: ChannelRoutingEntry["sendBus"][] = [
  "NONE",
  "DRUM BUS",
  "REVERB",
  "DELAY",
  "PARALLEL",
];

const DEFAULT_VSTS: VstPluginSlot[] = [
  {
    id: "v1",
    name: "Fruity Parametric EQ 2",
    type: "EQ",
    active: true,
    preset: "HPF 30 Hz + 52 Hz Kick Shelf",
    paramLabel: "Cutoff",
    paramValue: 32,
    unit: "Hz",
  },
  {
    id: "v2",
    name: "Fruity Blood Overdrive",
    type: "Sat",
    active: true,
    preset: "Analog Tape Warmth",
    paramLabel: "Drive",
    paramValue: 24,
    unit: "%",
  },
  {
    id: "v3",
    name: "Fruity Compressor",
    type: "Comp",
    active: true,
    preset: "3-Step Bus Glue 2:1",
    paramLabel: "Ratio",
    paramValue: 25,
    unit: "%",
  },
  {
    id: "v4",
    name: "Fruity Limiter",
    type: "Limiter",
    active: true,
    preset: "True Peak Guard -1.0 dBTP",
    paramLabel: "Ceiling",
    paramValue: -1,
    unit: "dB",
  },
];

function buildInitialRouting(channels: PatternChannel[]): ChannelRoutingEntry[] {
  const defaultBuses: ChannelRoutingEntry["sendBus"][] = [
    "DRUM BUS",
    "REVERB",
    "PARALLEL",
    "DELAY",
  ];
  return channels.map((ch, idx) => ({
    id: ch.id,
    name: ch.name,
    device: ch.device,
    muted: ch.muted,
    solo: ch.solo,
    gain: ch.gain,
    mixerTrack: idx + 1,
    sendBus: defaultBuses[idx % defaultBuses.length],
  }));
}

export function PresetLibraryModal({
  open,
  onClose,
  presets,
  bpm,
  swing,
  channels,
  activeGenre,
  activeKey,
  onSavePreset,
  onLoadPreset,
  onDeletePreset,
  cloudSignedIn,
}: PresetLibraryModalProps) {
  const [tab, setTab] = useState<"browse" | "save">("browse");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<"All" | PresetItem["category"]>("All");
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Save form state
  const [name, setName] = useState("");
  const [saveCat, setSaveCat] = useState<PresetItem["category"]>("Mix Chain");
  const [targetPlugin, setTargetPlugin] = useState("FL Studio 2024 / Patcher");
  const [genre, setGenre] = useState(activeGenre || "Afro House");
  const [musicalKey, setMusicalKey] = useState(activeKey || "A minor");
  const [saveBpm, setSaveBpm] = useState(bpm);
  const [saveSwing, setSaveSwing] = useState(swing);
  const [notes, setNotes] = useState("");
  const [routing, setRouting] = useState<ChannelRoutingEntry[]>(() =>
    buildInitialRouting(channels)
  );
  const [vsts, setVsts] = useState<VstPluginSlot[]>(DEFAULT_VSTS);
  const [newVstName, setNewVstName] = useState("");
  const [newVstType, setNewVstType] = useState<VstPluginSlot["type"]>("EQ");
  const [newVstPreset, setNewVstPreset] = useState("");

  const importInputRef = useRef<HTMLInputElement | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return presets.filter((p) => {
      if (category !== "All" && p.category !== category) return false;
      if (!q) return true;
      const routingText = (p.channelRouting ?? [])
        .map((r) => `${r.name} ${r.device} ch${r.mixerTrack} ${r.sendBus}`)
        .join(" ");
      const vstText = (p.vstConfig ?? [])
        .map((v) => `${v.name} ${v.type} ${v.preset ?? ""}`)
        .join(" ");
      return `${p.name} ${p.category} ${p.targetPlugin} ${p.genre ?? ""} ${p.musicalKey ?? ""} ${p.notes ?? ""} ${routingText} ${vstText}`
        .toLowerCase()
        .includes(q);
    });
  }, [presets, search, category]);

  if (!open) return null;

  const flash = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 2400);
  };

  const handleOpenSaveTab = () => {
    setSaveBpm(bpm);
    setSaveSwing(swing);
    setGenre(activeGenre || "Afro House");
    setMusicalKey(activeKey || "A minor");
    setRouting(buildInitialRouting(channels));
    setTab("save");
  };

  const handleAddVst = () => {
    if (!newVstName.trim()) return;
    setVsts((prev) => [
      ...prev,
      {
        id: `v-${Date.now()}`,
        name: newVstName.trim(),
        type: newVstType,
        active: true,
        preset: newVstPreset.trim() || undefined,
        paramLabel: newVstType === "Limiter" ? "Ceiling" : "Mix",
        paramValue: newVstType === "Limiter" ? -1 : 40,
        unit: newVstType === "Limiter" ? "dB" : "%",
      },
    ]);
    setNewVstName("");
    setNewVstPreset("");
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const summaryBits = [
      notes.trim(),
      `Routing: ${routing.map((r) => `${r.name}->CH${r.mixerTrack}(${r.sendBus})`).join(", ")}`,
      `VSTs: ${vsts
        .filter((v) => v.active)
        .map((v) => v.name)
        .join(" -> ")}`,
    ].filter(Boolean);

    const preset: PresetItem = {
      id: `pre-${Date.now()}`,
      name: name.trim(),
      category: saveCat,
      targetPlugin: targetPlugin.trim() || "FL Studio / VST Chain",
      genre: genre.trim(),
      musicalKey: musicalKey.trim(),
      bpm: saveBpm,
      swing: saveSwing,
      notes: summaryBits.join(" | ").slice(0, 980),
      channelRouting: routing.map((r) => ({ ...r })),
      vstConfig: vsts.map((v) => ({ ...v })),
    };

    onSavePreset(preset);
    setName("");
    setNotes("");
    setTab("browse");
    flash(`Saved "${preset.name}" with ${routing.length} channels & ${vsts.length} VST slots.`);
  };

  const handleLoad = (preset: PresetItem) => {
    onLoadPreset(preset);
    setLoadedId(preset.id);
    flash(`Loaded "${preset.name}" into active studio console.`);
    setTimeout(() => setLoadedId(null), 1800);
  };

  const handleExportPreset = (preset?: PresetItem) => {
    const payload = preset
      ? { type: "nastor-preset", exportedAt: new Date().toISOString(), preset }
      : { type: "nastor-preset-library", exportedAt: new Date().toISOString(), presets };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = preset
      ? `nastor-preset-${preset.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.json`
      : "nastor-preset-library.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as {
        preset?: PresetItem;
        presets?: PresetItem[];
      };
      if (parsed.preset && parsed.preset.name) {
        onSavePreset({ ...parsed.preset, id: `pre-${Date.now()}` });
        flash(`Imported preset "${parsed.preset.name}".`);
      } else if (Array.isArray(parsed.presets)) {
        let count = 0;
        for (const p of parsed.presets) {
          if (p && p.name) {
            onSavePreset({ ...p, id: `pre-${Date.now()}-${count}` });
            count++;
          }
        }
        flash(`Imported ${count} presets.`);
      } else {
        flash("JSON format not recognized as a Nastor preset export.");
      }
    } catch {
      flash("Could not read JSON file.");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="preset-modal-title"
        className="w-full max-w-4xl max-h-[90vh] bg-[#141311] border border-[#ff6b2b]/60 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-[#0e0d0c] border-b border-[#f0ece1]/20 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 bg-black border border-[#ff6b2b] text-[#ff6b2b] flex items-center justify-center shrink-0">
              <Sliders size={16} />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-mono-tabular uppercase tracking-[0.14em] text-[#ff6b2b]">
                Routing & VST Vault · {cloudSignedIn ? "Firestore + Local" : "Local Storage"}
              </p>
              <h2
                id="preset-modal-title"
                className="font-display text-lg sm:text-xl font-extrabold uppercase tracking-tight text-[#f0ece1] truncate"
              >
                Preset Library Modal
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center border border-[#f0ece1]/20 bg-black p-0.5">
              <button
                type="button"
                onClick={() => setTab("browse")}
                className={`px-3 py-1.5 text-[10px] font-mono-tabular uppercase tracking-wider cursor-pointer ${
                  tab === "browse"
                    ? "bg-[#ff6b2b] text-[#0e0d0c] font-bold"
                    : "text-[#b8b1a5] hover:text-[#f0ece1]"
                }`}
              >
                Browse ({presets.length})
              </button>
              <button
                type="button"
                onClick={handleOpenSaveTab}
                className={`px-3 py-1.5 text-[10px] font-mono-tabular uppercase tracking-wider cursor-pointer ${
                  tab === "save"
                    ? "bg-[#ff6b2b] text-[#0e0d0c] font-bold"
                    : "text-[#b8b1a5] hover:text-[#f0ece1]"
                }`}
              >
                + Save Config
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close preset library"
              className="h-8 w-8 border border-[#f0ece1]/20 text-[#b8b1a5] hover:text-[#f0ece1] hover:border-[#ff6b2b] flex items-center justify-center cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {statusMsg && (
          <div className="px-5 py-2 bg-[#d4ff32]/12 border-b border-[#d4ff32]/40 text-xs font-mono-tabular text-[#d4ff32]">
            {statusMsg}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {tab === "browse" ? (
            <>
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative flex-1 min-w-[220px]">
                  <Search
                    size={14}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#938b7f]"
                  />
                  <input
                    autoFocus
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search preset, VST, channel routing, mixer track, or genre..."
                    className="w-full bg-black border border-[#f0ece1]/20 pl-9 pr-3 py-2 text-xs text-[#f0ece1] placeholder:text-[#938b7f] focus:border-[#ff6b2b] focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => importInputRef.current?.click()}
                  className="px-3 py-2 bg-[#0e0d0c] border border-[#f0ece1]/20 text-[10px] font-mono-tabular uppercase tracking-wider text-[#f0ece1] hover:border-[#ff6b2b] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload size={12} />
                  Import JSON
                </button>
                <input
                  ref={importInputRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={(e) => {
                    handleImportJson(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  onClick={() => handleExportPreset()}
                  className="px-3 py-2 bg-[#0e0d0c] border border-[#f0ece1]/20 text-[10px] font-mono-tabular uppercase tracking-wider text-[#f0ece1] hover:border-[#ff6b2b] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download size={12} />
                  Export All
                </button>
              </div>

              <div className="flex flex-wrap gap-1">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`px-2.5 py-1 border text-[10px] font-mono-tabular uppercase tracking-wider cursor-pointer ${
                      category === cat
                        ? "bg-[#ff6b2b] text-[#0e0d0c] border-[#ff6b2b] font-bold"
                        : "bg-[#0e0d0c] text-[#b8b1a5] border-[#f0ece1]/15 hover:text-[#f0ece1]"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {filtered.length === 0 ? (
                <div className="border border-[#f0ece1]/15 bg-black p-8 text-center space-y-2">
                  <p className="text-xs text-[#938b7f]">
                    No presets match &ldquo;{search}&rdquo; in {category}.
                  </p>
                  <button
                    type="button"
                    onClick={handleOpenSaveTab}
                    className="px-3 py-1.5 bg-[#ff6b2b] text-[#0e0d0c] text-[10px] font-mono-tabular uppercase font-bold cursor-pointer"
                  >
                    Save current routing & VST config
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filtered.map((p) => {
                    const isLoaded = loadedId === p.id;
                    return (
                      <article
                        key={p.id}
                        className="bg-[#0e0d0c] border border-[#f0ece1]/20 hover:border-[#ff6b2b]/65 p-4 flex flex-col justify-between gap-3 transition-colors"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2 text-[10px] font-mono-tabular uppercase text-[#938b7f]">
                            <span>{p.category}</span>
                            <span>
                              {p.bpm ?? 120} BPM · {p.swing !== undefined ? `${p.swing}% swing · ` : ""}
                              {p.musicalKey ?? "Any"}
                            </span>
                          </div>
                          <div>
                            <h3 className="font-display text-base font-bold uppercase tracking-tight text-[#f0ece1]">
                              {p.name}
                            </h3>
                            <p className="text-[11px] text-[#ff6b2b] font-mono-tabular">
                              {p.targetPlugin}
                            </p>
                          </div>

                          {p.channelRouting && p.channelRouting.length > 0 && (
                            <div className="border border-[#f0ece1]/12 bg-black p-2 space-y-1">
                              <p className="text-[9px] font-mono-tabular uppercase tracking-wider text-[#938b7f]">
                                Channel Routing
                              </p>
                              <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[10px] font-mono-tabular text-[#b8b1a5]">
                                {p.channelRouting.map((r) => (
                                  <span key={r.id} className="truncate">
                                    CH{r.mixerTrack} {r.name} &rarr; {r.sendBus}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}

                          {p.vstConfig && p.vstConfig.length > 0 && (
                            <div className="border border-[#f0ece1]/12 bg-black p-2 space-y-1">
                              <p className="text-[9px] font-mono-tabular uppercase tracking-wider text-[#938b7f]">
                                VST Chain ({p.vstConfig.filter((v) => v.active).length} active)
                              </p>
                              <p className="text-[10px] font-mono-tabular text-[#d4ff32] leading-snug">
                                {p.vstConfig
                                  .filter((v) => v.active)
                                  .map((v) => `${v.name}`)
                                  .join(" → ")}
                              </p>
                            </div>
                          )}

                          {!p.channelRouting && !p.vstConfig && p.notes && (
                            <p className="text-[11px] text-[#b8b1a5] leading-relaxed">{p.notes}</p>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#f0ece1]/12">
                          <button
                            type="button"
                            onClick={() => handleLoad(p)}
                            className={`px-3 py-1.5 text-[10px] font-mono-tabular uppercase tracking-wider font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                              isLoaded
                                ? "bg-[#d4ff32] text-[#0e0d0c]"
                                : "bg-[#ff6b2b] text-[#0e0d0c] hover:bg-[#ff7f45]"
                            }`}
                          >
                            {isLoaded ? <Check size={12} /> : <Sliders size={12} />}
                            {isLoaded ? "Loaded" : "Load Config"}
                          </button>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleExportPreset(p)}
                              aria-label={`Export ${p.name}`}
                              className="h-7 w-7 border border-[#f0ece1]/20 text-[#b8b1a5] hover:text-[#f0ece1] hover:border-[#ff6b2b] flex items-center justify-center cursor-pointer"
                            >
                              <Download size={12} />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeletePreset(p)}
                              aria-label={`Delete ${p.name}`}
                              className="h-7 w-7 border border-[#f0ece1]/20 text-[#938b7f] hover:text-[#f0ece1] hover:bg-[#b83b24] hover:border-[#b83b24] flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            <form onSubmit={handleSave} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-5 space-y-1">
                  <label className="text-[10px] font-mono-tabular uppercase text-[#938b7f]">
                    Preset Name
                  </label>
                  <input
                    required
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Ladysmith 3-Step Routing Rack"
                    className="w-full bg-black border border-[#f0ece1]/20 px-3 py-2 text-xs text-[#f0ece1] focus:border-[#ff6b2b] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-3 space-y-1">
                  <label className="text-[10px] font-mono-tabular uppercase text-[#938b7f]">
                    Category
                  </label>
                  <select
                    value={saveCat}
                    onChange={(e) => setSaveCat(e.target.value as PresetItem["category"])}
                    className="w-full bg-black border border-[#f0ece1]/20 px-2.5 py-2 text-xs text-[#f0ece1]"
                  >
                    {CATEGORIES.filter((c) => c !== "All").map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-4 space-y-1">
                  <label className="text-[10px] font-mono-tabular uppercase text-[#938b7f]">
                    Target DAW / Plugin Host
                  </label>
                  <input
                    type="text"
                    value={targetPlugin}
                    onChange={(e) => setTargetPlugin(e.target.value)}
                    className="w-full bg-black border border-[#f0ece1]/20 px-3 py-2 text-xs text-[#f0ece1]"
                  />
                </div>
                <div className="sm:col-span-3 space-y-1">
                  <label className="text-[10px] font-mono-tabular uppercase text-[#938b7f]">
                    Genre
                  </label>
                  <input
                    type="text"
                    value={genre}
                    onChange={(e) => setGenre(e.target.value)}
                    className="w-full bg-black border border-[#f0ece1]/20 px-3 py-2 text-xs text-[#f0ece1]"
                  />
                </div>
                <div className="sm:col-span-3 space-y-1">
                  <label className="text-[10px] font-mono-tabular uppercase text-[#938b7f]">
                    Key
                  </label>
                  <input
                    type="text"
                    value={musicalKey}
                    onChange={(e) => setMusicalKey(e.target.value)}
                    className="w-full bg-black border border-[#f0ece1]/20 px-3 py-2 text-xs text-[#f0ece1]"
                  />
                </div>
                <div className="sm:col-span-3 space-y-1">
                  <label className="text-[10px] font-mono-tabular uppercase text-[#938b7f]">
                    BPM
                  </label>
                  <input
                    type="number"
                    min={60}
                    max={220}
                    value={saveBpm}
                    onChange={(e) => setSaveBpm(Number(e.target.value))}
                    className="w-full bg-black border border-[#f0ece1]/20 px-3 py-2 text-xs font-mono-tabular text-[#f0ece1]"
                  />
                </div>
                <div className="sm:col-span-3 space-y-1">
                  <label className="text-[10px] font-mono-tabular uppercase text-[#938b7f]">
                    Swing (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={65}
                    value={saveSwing}
                    onChange={(e) => setSaveSwing(Number(e.target.value))}
                    className="w-full bg-black border border-[#f0ece1]/20 px-3 py-2 text-xs font-mono-tabular text-[#f0ece1]"
                  />
                </div>
              </div>

              {/* Channel Routing Editor */}
              <div className="space-y-2 border-t border-[#f0ece1]/15 pt-4">
                <p className="text-[10px] font-mono-tabular uppercase tracking-[0.14em] text-[#ff6b2b]">
                  Channel Routing Matrix
                </p>
                <div className="space-y-2">
                  {routing.map((row, idx) => (
                    <div
                      key={row.id}
                      className="grid grid-cols-12 gap-2 items-center bg-black border border-[#f0ece1]/15 p-2.5 text-xs"
                    >
                      <span className="col-span-3 font-semibold text-[#f0ece1] truncate">
                        {row.name}
                      </span>
                      <input
                        type="text"
                        value={row.device}
                        onChange={(e) =>
                          setRouting((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, device: e.target.value } : r))
                          )
                        }
                        aria-label={`${row.name} device`}
                        className="col-span-3 bg-[#141311] border border-[#f0ece1]/15 px-2 py-1 text-[11px] text-[#b8b1a5]"
                      />
                      <label className="col-span-2 flex items-center gap-1 text-[10px] font-mono-tabular text-[#938b7f]">
                        CH
                        <input
                          type="number"
                          min={1}
                          max={64}
                          value={row.mixerTrack}
                          onChange={(e) =>
                            setRouting((prev) =>
                              prev.map((r, i) =>
                                i === idx ? { ...r, mixerTrack: Number(e.target.value) } : r
                              )
                            )
                          }
                          className="w-full bg-[#141311] border border-[#f0ece1]/15 px-1.5 py-1 text-[11px] text-[#f0ece1]"
                        />
                      </label>
                      <select
                        value={row.sendBus}
                        onChange={(e) =>
                          setRouting((prev) =>
                            prev.map((r, i) =>
                              i === idx
                                ? {
                                    ...r,
                                    sendBus: e.target.value as ChannelRoutingEntry["sendBus"],
                                  }
                                : r
                            )
                          )
                        }
                        aria-label={`${row.name} send bus`}
                        className="col-span-2 bg-[#141311] border border-[#f0ece1]/15 px-1.5 py-1 text-[10px] font-mono-tabular text-[#f0ece1]"
                      >
                        {SEND_BUSES.map((b) => (
                          <option key={b} value={b}>
                            {b}
                          </option>
                        ))}
                      </select>
                      <div className="col-span-2 flex justify-end gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            setRouting((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, muted: !r.muted } : r))
                            )
                          }
                          className={`h-6 w-6 border text-[10px] font-bold cursor-pointer ${
                            row.muted
                              ? "bg-[#b83b24] border-[#b83b24] text-[#f0ece1]"
                              : "bg-[#141311] border-[#f0ece1]/20 text-[#938b7f]"
                          }`}
                        >
                          M
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setRouting((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, solo: !r.solo } : r))
                            )
                          }
                          className={`h-6 w-6 border text-[10px] font-bold cursor-pointer ${
                            row.solo
                              ? "bg-[#d4ff32] border-[#d4ff32] text-[#0e0d0c]"
                              : "bg-[#141311] border-[#f0ece1]/20 text-[#938b7f]"
                          }`}
                        >
                          S
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* VST Configuration Rack */}
              <div className="space-y-2 border-t border-[#f0ece1]/15 pt-4">
                <p className="text-[10px] font-mono-tabular uppercase tracking-[0.14em] text-[#ff6b2b]">
                  VST & Effect Chain Configuration
                </p>
                <div className="space-y-1.5">
                  {vsts.map((v, idx) => (
                    <div
                      key={v.id}
                      className="flex flex-wrap items-center justify-between gap-2 bg-black border border-[#f0ece1]/15 px-3 py-2 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <button
                          type="button"
                          onClick={() =>
                            setVsts((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, active: !item.active } : item
                              )
                            )
                          }
                          aria-label={v.active ? `Bypass ${v.name}` : `Enable ${v.name}`}
                          className={`h-6 w-6 border flex items-center justify-center cursor-pointer ${
                            v.active
                              ? "border-[#d4ff32]/60 text-[#d4ff32]"
                              : "border-[#f0ece1]/20 text-[#938b7f]"
                          }`}
                        >
                          <Power size={11} />
                        </button>
                        <span className="text-[10px] font-mono-tabular uppercase text-[#938b7f] w-12 shrink-0">
                          {v.type}
                        </span>
                        <span
                          className={`font-semibold truncate ${
                            v.active ? "text-[#f0ece1]" : "text-[#938b7f] line-through"
                          }`}
                        >
                          {v.name}
                        </span>
                        {v.preset && (
                          <span className="text-[10px] text-[#b8b1a5] hidden sm:inline truncate">
                            · {v.preset}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setVsts((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-[#938b7f] hover:text-[#f0ece1] cursor-pointer"
                        aria-label={`Remove ${v.name}`}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <select
                    value={newVstType}
                    onChange={(e) => setNewVstType(e.target.value as VstPluginSlot["type"])}
                    className="bg-black border border-[#f0ece1]/20 px-2 py-1.5 text-xs text-[#f0ece1]"
                  >
                    <option value="EQ">EQ</option>
                    <option value="Comp">Comp</option>
                    <option value="Sat">Sat</option>
                    <option value="Stereo">Stereo</option>
                    <option value="Delay">Delay</option>
                    <option value="Limiter">Limiter</option>
                    <option value="Synth">Synth</option>
                    <option value="FX">FX</option>
                  </select>
                  <input
                    type="text"
                    value={newVstName}
                    onChange={(e) => setNewVstName(e.target.value)}
                    placeholder="Plugin name (e.g. FabFilter Pro-Q 3)"
                    className="flex-1 min-w-[160px] bg-black border border-[#f0ece1]/20 px-2.5 py-1.5 text-xs text-[#f0ece1]"
                  />
                  <input
                    type="text"
                    value={newVstPreset}
                    onChange={(e) => setNewVstPreset(e.target.value)}
                    placeholder="Preset / note"
                    className="w-44 bg-black border border-[#f0ece1]/20 px-2.5 py-1.5 text-xs text-[#f0ece1]"
                  />
                  <button
                    type="button"
                    onClick={handleAddVst}
                    className="px-3 py-1.5 border border-[#f0ece1]/25 bg-[#0e0d0c] text-[10px] font-mono-tabular uppercase text-[#f0ece1] hover:border-[#ff6b2b] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus size={12} />
                    Add VST
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-mono-tabular uppercase text-[#938b7f]">
                  Notes
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional recall notes (e.g. Sidechain log drum -2.5 dB from kick)"
                  className="w-full bg-black border border-[#f0ece1]/20 px-3 py-2 text-xs text-[#f0ece1]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#f0ece1]/15">
                <button
                  type="button"
                  onClick={() => setTab("browse")}
                  className="px-4 py-2 border border-[#f0ece1]/20 text-xs font-mono-tabular uppercase text-[#b8b1a5] hover:text-[#f0ece1] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#ff6b2b] text-[#0e0d0c] hover:bg-[#ff7f45] text-xs font-bold font-mono-tabular uppercase tracking-wider cursor-pointer"
                >
                  Save Preset Config
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
