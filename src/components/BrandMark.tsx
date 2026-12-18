export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3 shrink-0">
      <svg
        width="34"
        height="34"
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className="shrink-0 rounded-lg border border-[#e8863c]/35 bg-[#120d0a]"
      >
        <rect x="13" y="20" width="6" height="24" rx="3" fill="#e8863c" />
        <rect x="24" y="12" width="6" height="40" rx="3" fill="#e8863c" />
        <rect x="35" y="24" width="6" height="16" rx="3" fill="#8e2b18" />
        <rect x="46" y="15" width="6" height="34" rx="3" fill="#c9f34a" />
      </svg>
      {!compact && (
        <span className="font-display text-[17px] font-semibold tracking-tight text-[#f4eae0] whitespace-nowrap">
          Nastor AI Studio
        </span>
      )}
    </div>
  );
}
