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
          ? "studio-surface rounded-none h-[calc(100vh-140px)] min-h-[540px]"
          : "h-full bg-[#140f0c] border-l border-[#ff6b2b]/25"
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#f0ece1]/10 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-8 w-8 rounded-none bg-[#ff6b2b]/15 text-[#ff6b2b] flex items-center justify-center shrink-0">
            <Sparkles size={16} />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-base font-semibold text-[#f0ece1] leading-tight truncate">
              Nastor Copilot
            </h2>
            <p className="text-[11px] text-[#938b7f] truncate">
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
              className="h-8 w-8 rounded-none text-[#938b7f] hover:text-[#f0ece1] hover:bg-[#f0ece1]/8 flex items-center justify-center cursor-pointer"
            >
              <Trash2 size={14} />
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Copilot"
              className="h-8 w-8 rounded-none text-[#b8b1a5] hover:text-[#f0ece1] hover:bg-[#f0ece1]/8 flex items-center justify-center cursor-pointer"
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
              <p className="font-display text-xl font-semibold text-[#f0ece1]">
                Drop an idea. I’ll shape the next move.
              </p>
              <p className="text-sm text-[#b8b1a5] leading-relaxed max-w-md">
                Grounded in your active project context ({project.bpm} BPM, {project.musicalKey}) and Lukulu Recordings Afro House, Afro-Tech & 3-Step taste.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onSend(q)}
                  className="px-3 py-1.5 rounded-none text-xs font-medium bg-[#f0ece1]/[0.06] text-[#f0ece1] hover:bg-[#ff6b2b] hover:text-[#0e0d0c] transition-colors cursor-pointer"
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
            <span className="text-[10px] text-[#938b7f] px-1">
              {m.role === "user" ? "DJ Nastor" : "Copilot"} · {m.timestamp}
            </span>
            <div
              className={`max-w-[90%] rounded-none px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                m.role === "user"
                  ? "bg-[#ff6b2b] text-[#0e0d0c] font-medium"
                  : "bg-[#1b1916] text-[#f0ece1] border border-[#f0ece1]/10"
              }`}
            >
              {m.text}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex items-center gap-2 text-xs text-[#b8b1a5] px-1">
            <Loader2 size={14} className="animate-spin text-[#ff6b2b]" />
            <span>Thinking through the arrangement...</span>
          </div>
        )}

        {error && (
          <div className="rounded-none border border-[#b83b24] bg-[#b83b24]/20 px-4 py-3 text-xs text-[#f0ece1]">
            {error}
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Quick chips while chatting */}
      {messages.length > 0 && (
        <div className="px-5 py-2 border-t border-[#f0ece1]/8 flex items-center gap-1.5 overflow-x-auto shrink-0">
          {QUICK_PROMPTS.slice(0, 4).map((q) => (
            <button
              key={q}
              type="button"
              disabled={loading}
              onClick={() => onSend(q)}
              className="px-2.5 py-1 rounded text-[11px] bg-[#f0ece1]/[0.05] text-[#b8b1a5] hover:text-[#f0ece1] hover:bg-[#f0ece1]/10 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={handleSubmit}
        className="p-4 border-t border-[#f0ece1]/10 flex items-center gap-2 shrink-0"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Message Nastor Copilot..."
          className="flex-1 bg-[#0e0d0c] border border-[#f0ece1]/12 rounded-none px-3.5 py-2.5 text-sm text-[#f0ece1] placeholder:text-[#938b7f] focus:border-[#ff6b2b] focus:outline-none"
        />
        <button
          type="submit"
          disabled={!input.trim() || loading}
          aria-label="Send message"
          className="h-10 w-10 rounded-none bg-[#ff6b2b] text-[#0e0d0c] hover:bg-[#ff7f45] disabled:opacity-40 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
        >
          <Send size={15} />
        </button>
      </form>
    </div>
  );
}
