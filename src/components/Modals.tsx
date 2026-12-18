import { useEffect, useState } from "react";
import { Search, X, ArrowRight } from "lucide-react";
import { NavView, StudioProject } from "../types/studio";

export function CommandPalette({
  open,
  onClose,
  projects,
  onNavigate,
  onSelectProject,
  onOpenCopilot,
  onTogglePlay,
  onOpenPresetModal,
}: {
  open: boolean;
  onClose: () => void;
  projects: StudioProject[];
  onNavigate: (view: NavView) => void;
  onSelectProject: (id: string) => void;
  onOpenCopilot: () => void;
  onTogglePlay: () => void;
  onOpenPresetModal?: () => void;
}) {
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (open) setQuery("");
  }, [open]);

  if (!open) return null;

  const actions = [
    { label: "Home — Control room", group: "Views", run: () => onNavigate("home") },
    { label: "Studio — Waveform & pattern desk", group: "Views", run: () => onNavigate("studio") },
    { label: "Projects — Upload, transcribe & AI audit", group: "Views", run: () => onNavigate("projects") },
    { label: "FL Bridge — FL Studio & FL Cloud plan", group: "Views", run: () => onNavigate("flbridge") },
    { label: "Library — Sounds, devices & smart search", group: "Views", run: () => onNavigate("library") },
    { label: "Presets — Chains & templates vault", group: "Views", run: () => onNavigate("presets") },
    { label: "AI Assistant — Nastor Copilot", group: "Views", run: () => onNavigate("assistant") },
    { label: "Lyrics — Vocal hooks & isiZulu chants", group: "Views", run: () => onNavigate("lyrics") },
    { label: "Prompts — Production prompt desk", group: "Views", run: () => onNavigate("prompts") },
    { label: "Cover Art — Lukulu release prompt builder", group: "Views", run: () => onNavigate("coverart") },
    { label: "Calendar — Production schedule", group: "Views", run: () => onNavigate("calendar") },
    { label: "Reference — DNA crate comparison", group: "Views", run: () => onNavigate("reference") },
    { label: "Mastering — Stemz, rubric & export pack", group: "Views", run: () => onNavigate("mastering") },
    { label: "Plugin Lab — JUCE / HISE DSP blueprints", group: "Views", run: () => onNavigate("plugins") },
    { label: "Integrations — Google Drive, Gmail & FL Cloud", group: "Views", run: () => onNavigate("integrations") },
    { label: "Settings — Sound profile & diagnostics", group: "Views", run: () => onNavigate("settings") },
    { label: "Open Copilot drawer", group: "Actions", run: onOpenCopilot },
    { label: "Play / stop pattern loop", group: "Actions", run: onTogglePlay },
    ...(onOpenPresetModal
      ? [{ label: "Open Preset Library modal (channel routing & VSTs)", group: "Actions", run: onOpenPresetModal }]
      : []),
    ...projects.map((p) => ({
      label: `Switch to ${p.title} (${p.bpm} BPM)`,
      group: "Projects",
      run: () => onSelectProject(p.id),
    })),
  ].filter((a) => a.label.toLowerCase().includes(query.toLowerCase()));

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start justify-center pt-[12vh] px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-[4px] bg-[#1e1813] border border-[#e8863c]/35 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[#fdfaf6]/10">
          <Search size={16} className="text-[#e8863c] shrink-0" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to studio tool, project, or action..."
            className="flex-1 bg-transparent text-sm text-[#fdfaf6] placeholder:text-[#9e8e80] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="text-[#9e8e80] hover:text-[#fdfaf6] cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-[#fdfaf6]/6">
          {actions.length === 0 ? (
            <p className="p-5 text-sm text-[#9e8e80] text-center">No matching tools.</p>
          ) : (
            actions.map((a, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  a.run();
                  onClose();
                }}
                className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#e8863c]/12 transition-colors cursor-pointer"
              >
                <div>
                  <span className="text-sm text-[#fdfaf6]">{a.label}</span>
                  <span className="ml-2 text-[11px] text-[#9e8e80]">{a.group}</span>
                </div>
                <ArrowRight size={13} className="text-[#9e8e80]" />
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export function ShortcutsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;

  const shortcuts = [
    { key: "Ctrl / Cmd + K", desc: "Search studio tools & projects" },
    { key: "Space", desc: "Play or stop active Pattern Desk loop" },
    { key: "?", desc: "Toggle keyboard shortcuts sheet" },
    { key: "Esc", desc: "Close open drawer or modal" },
    { key: "1 – 5", desc: "Switch Home, Studio, Projects, Library, Copilot" },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-[4px] bg-[#1e1813] border border-[#e8863c]/35 shadow-2xl p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-[#fdfaf6]">
            Keyboard shortcuts
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts"
            className="text-[#9e8e80] hover:text-[#fdfaf6] cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>
        <div className="divide-y divide-[#fdfaf6]/10">
          {shortcuts.map((s) => (
            <div key={s.key} className="py-2.5 flex items-center justify-between gap-4 text-sm">
              <span className="text-[#b8a89b]">{s.desc}</span>
              <kbd className="font-mono-tabular text-xs px-2 py-1 rounded bg-[#15110d] border border-[#fdfaf6]/15 text-[#e8863c] shrink-0">
                {s.key}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
