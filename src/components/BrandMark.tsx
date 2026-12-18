export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3 shrink-0">
      <div
        aria-hidden="true"
        className="w-8 h-8 bg-black border border-[#ff6b2b] flex items-center justify-center gap-[3px] shrink-0"
      >
        <span className="w-[3px] h-3 bg-[#ff6b2b]" />
        <span className="w-[3px] h-5 bg-[#ff6b2b]" />
        <span className="w-[3px] h-2.5 bg-[#ff6b2b]" />
        <span className="w-[3px] h-4 bg-[#d4ff32]" />
      </div>
      {!compact && (
        <span className="font-display text-[17px] font-extrabold tracking-tight text-[#f0ece1] uppercase whitespace-nowrap">
          Nastor AI Studio
        </span>
      )}
    </div>
  );
}
