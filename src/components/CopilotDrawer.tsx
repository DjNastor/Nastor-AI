import { useEffect, useRef, useState } from "react";
import { X, Send, Sparkles, Loader2, Trash2 } from "lucide-react";
import { CopilotMessage, StudioProject } from "../types/studio";

interface CopilotPanelProps {
  project: StudioProject;
  messages: CopilotMessage[];
  loading: boolean;
  error: string | null;
  onSend: (text: string) => void;
  onClear: () => void;
  onClose?: () => void;
  fullPage?: boolean;
}

const QUICK_PROMPTS = [
  "Finish this MP3 idea",
  "Plan a DJ Extended version",
  "Separate stemz checklist",
  "Suggest a 3-Step flip",
  "Radio edit cutdown",
  "Audit my low-end mix",
];

export function CopilotPanel({
  project,
  messages,
  loading,
  error,
  onSend,
  onClear,
  onClose,
  fullPage = false,
}: CopilotPanelProps) {
  const [input, setInput] = useState("");
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || loading) return;
    onSend(trimmed);
    setInput("");
  };

  return (
    <div
      className={`flex flex-col ${
        fullPage
          ? "studio-surface rounded-[4px] h-[calc(100vh-140px)] min-h-[540px]"
          : "h-full bg-[#140f0c] border-l border-[#e8863c]/25"
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#fdfaf6]/10 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-8 w-8 rounded-[4px] bg-[#e8863c]/15 text-[#e8863c] flex items-center justify-center shrink-0">
            <Sparkles size={16} />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-base font-semibold text-[#fdfaf6] leading-tight truncate">
              Nastor Copilot
            </h2>
            <p className="text-[11px] text-[#9e8e80] truncate">
              {project.title} · {project.genre} · {project.bpm} BPM · {project.musicalKey}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={onClear}
              aria-label="Clear conversation"
              className="h-8 w-8 rounded-[4px] text-[#9e8e80] hover:text-[#fdfaf6] hover:bg-[#fdfaf6]/8 flex items-center justify-center cursor-pointer"
            >
              <Trash2 size={14} />
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Copilot"
              className="h-8 w-8 rounded-[4px] text-[#b8a89b] hover:text-[#fdfaf6] hover:bg-[#fdfaf6]/8 flex items-center justify-center cursor-pointer"
            >
              <X size={16} />
            </button>
          )}
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4">
        {messages.length === 0 && (
          <div className="space-y-4 py-4">
            <div className="space-y-1.5">
              <p className="font-display text-xl font-semibold text-[#fdfaf6]">
                Drop an idea. I’ll shape the next move.
              </p>
              <p className="text-sm text-[#b8a89b] leading-relaxed max-w-md">
                Grounded in your active project context ({project.bpm} BPM, {project.musicalKey}) and Lukulu Recordings Afro House, Afro-Tech & 3-Step taste.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onSend(q)}
                  className="px-3 py-1.5 rounded-[4px] text-xs font-medium bg-[#fdfaf6]/[0.06] text-[#fdfaf6] hover:bg-[#e8863c] hover:text-[#15110d] transition-colors cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex flex-col gap-1 ${m.role === "user" ? "items-end" : "items-start"}`}
          >
            <span className="text-[10px] text-[#9e8e80] px-1">
              {m.role === "user" ? "DJ Nastor" : "Copilot"} · {m.timestamp}
            </span>
            <div
              className={`max-w-[90%] rounded-[4px] px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                m.role === "user"
                  ? "bg-[#e8863c] text-[#15110d] font-medium"
                  : "bg-[#271f19] text-[#fdfaf6] border border-[#fdfaf6]/10"
              }`}
            >
              {m.text}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex items-center gap-2 text-xs text-[#b8a89b] px-1">
            <Loader2 size={14} className="animate-spin text-[#e8863c]" />
            <span>Thinking through the arrangement...</span>
          </div>
        )}

        {error && (
          <div className="rounded-[4px] border border-[#8e2b18] bg-[#8e2b18]/20 px-4 py-3 text-xs text-[#fdfaf6]">
            {error}
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Quick chips while chatting */}
      {messages.length > 0 && (
        <div className="px-5 py-2 border-t border-[#fdfaf6]/8 flex items-center gap-1.5 overflow-x-auto shrink-0">
          {QUICK_PROMPTS.slice(0, 4).map((q) => (
            <button
              key={q}
              type="button"
              disabled={loading}
              onClick={() => onSend(q)}
              className="px-2.5 py-1 rounded text-[11px] bg-[#fdfaf6]/[0.05] text-[#b8a89b] hover:text-[#fdfaf6] hover:bg-[#fdfaf6]/10 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={handleSubmit}
        className="p-4 border-t border-[#fdfaf6]/10 flex items-center gap-2 shrink-0"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Message Nastor Copilot..."
          className="flex-1 bg-[#15110d] border border-[#fdfaf6]/12 rounded-[4px] px-3.5 py-2.5 text-sm text-[#fdfaf6] placeholder:text-[#9e8e80] focus:border-[#e8863c] focus:outline-none"
        />
        <button
          type="submit"
          disabled={!input.trim() || loading}
          aria-label="Send message"
          className="h-10 w-10 rounded-[4px] bg-[#e8863c] text-[#15110d] hover:bg-[#f0954e] disabled:opacity-40 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
        >
          <Send size={15} />
        </button>
      </form>
    </div>
  );
}
