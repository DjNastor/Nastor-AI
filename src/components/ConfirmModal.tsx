import { AlertTriangle, X } from "lucide-react";

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  items?: string[];
  confirmLabel?: string;
  destructive?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  open,
  title,
  description,
  items,
  confirmLabel = "Confirm",
  destructive = false,
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-sm flex items-center justify-center px-4"
      onClick={onCancel}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
        className="w-full max-w-md rounded-[4px] bg-[#12151b] border border-[#ff6b35]/40 p-6 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className={`h-9 w-9 rounded-[4px] flex items-center justify-center shrink-0 ${
                destructive ? "bg-[#8e2b18]/30 text-[#e8ecf4]" : "bg-[#ff6b35]/18 text-[#ff6b35]"
              }`}
            >
              <AlertTriangle size={18} />
            </div>
            <div>
              <h2 id="confirm-modal-title" className="font-display text-lg font-semibold text-[#e8ecf4]">
                {title}
              </h2>
              <p className="text-sm text-[#a9b3c4] mt-1 leading-relaxed">{description}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close dialog"
            className="text-[#8b96a8] hover:text-[#e8ecf4] cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {items && items.length > 0 && (
          <ul className="rounded-[4px] bg-[#0c0d10] border border-[#e8ecf4]/10 px-3.5 py-2.5 text-xs text-[#e8ecf4] space-y-1 max-h-36 overflow-y-auto">
            {items.map((item, i) => (
              <li key={i} className="truncate">
                · {item}
              </li>
            ))}
          </ul>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="px-4 py-2 rounded-[4px] text-xs font-medium bg-[#e8ecf4]/10 text-[#e8ecf4] hover:bg-[#e8ecf4]/18 cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`px-4 py-2 rounded-[4px] text-xs font-semibold cursor-pointer disabled:opacity-50 ${
              destructive
                ? "bg-[#8e2b18] text-[#e8ecf4] hover:bg-[#a8361f]"
                : "bg-[#ff6b35] text-[#0c0d10] hover:bg-[#ff804f]"
            }`}
          >
            {busy ? "Working..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
