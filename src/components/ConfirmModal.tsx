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
        className="w-full max-w-md rounded-none bg-[#141311] border border-[#ff6b2b]/40 p-6 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className={`h-9 w-9 rounded-none flex items-center justify-center shrink-0 ${
                destructive ? "bg-[#b83b24]/30 text-[#f0ece1]" : "bg-[#ff6b2b]/18 text-[#ff6b2b]"
              }`}
            >
              <AlertTriangle size={18} />
            </div>
            <div>
              <h2 id="confirm-modal-title" className="font-display text-lg font-semibold text-[#f0ece1]">
                {title}
              </h2>
              <p className="text-sm text-[#b8b1a5] mt-1 leading-relaxed">{description}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close dialog"
            className="text-[#938b7f] hover:text-[#f0ece1] cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {items && items.length > 0 && (
          <ul className="rounded-none bg-[#0e0d0c] border border-[#f0ece1]/10 px-3.5 py-2.5 text-xs text-[#f0ece1] space-y-1 max-h-36 overflow-y-auto">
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
            className="px-4 py-2 rounded-none text-xs font-medium bg-[#f0ece1]/10 text-[#f0ece1] hover:bg-[#f0ece1]/18 cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`px-4 py-2 rounded-none text-xs font-semibold cursor-pointer disabled:opacity-50 ${
              destructive
                ? "bg-[#b83b24] text-[#f0ece1] hover:bg-[#a8361f]"
                : "bg-[#ff6b2b] text-[#0e0d0c] hover:bg-[#ff7f45]"
            }`}
          >
            {busy ? "Working..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
