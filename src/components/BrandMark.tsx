export function BrandMark({
  compact = false,
  subtitle,
}: {
  compact?: boolean;
  subtitle?: string;
}) {
  return (
    <div className="flex items-center gap-2.5 shrink-0">
      <div
        aria-hidden="true"
        className="w-[30px] h-[30px] bg-black rounded-[6px] border border-[#e8ecf4]/12 flex items-center justify-center gap-[2.5px] shrink-0"
      >
        <span className="w-[3px] h-2.5 rounded-[1px] bg-[#ff6b35]" />
        <span className="w-[3px] h-[18px] rounded-[1px] bg-[#ff6b35]" />
        <span className="w-[3px] h-2 rounded-[1px] bg-[#8e2b18]" />
        <span className="w-[3px] h-3.5 rounded-[1px] bg-[#00f2a1]" />
      </div>
      {!compact && (
        <div className="min-w-0 leading-tight text-left">
          <span className="block font-display text-[15px] font-bold tracking-[-0.02em] text-[#e8ecf4] whitespace-nowrap">
            Nastor AI Studio
          </span>
          {subtitle && (
            <span className="block font-mono-tabular text-[9px] uppercase tracking-[0.12em] text-[#8b96a8] whitespace-nowrap">
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
