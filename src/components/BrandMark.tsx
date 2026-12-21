interface BrandMarkProps {
  compact?: boolean;
  subtitle?: string;
}

export function BrandMark({ compact = false, subtitle }: BrandMarkProps) {
  return (
    <div className="flex items-baseline gap-2.5 min-w-0 select-none">
      <span className="font-display font-bold text-[1.45rem] sm:text-[1.6rem] tracking-[-0.01em] text-[#fffaf3] term-glow-cream whitespace-nowrap leading-none">
        Nastor AI Studio
      </span>
      {!compact && subtitle && (
        <span className="hidden sm:inline font-mono-tabular text-[10px] uppercase tracking-[0.12em] term-glow-amber whitespace-nowrap shrink-0">
          {subtitle}
        </span>
      )}
    </div>
  );
}
