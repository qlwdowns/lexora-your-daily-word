export function LexoraMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} role="img" aria-label="Lexora">
      <defs>
        <linearGradient id="lexora-mark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="currentColor" stopOpacity="0.95" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0.6" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="44" height="44" rx="13" fill="url(#lexora-mark)" />
      <path
        d="M17 13v18h11"
        fill="none"
        stroke="var(--color-primary-foreground)"
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect
        x="24.5"
        y="17.5"
        width="12"
        height="16"
        rx="3"
        fill="none"
        stroke="var(--color-primary-foreground)"
        strokeWidth="2.6"
        opacity="0.9"
      />
    </svg>
  );
}

export function LexoraLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5 text-primary">
      <LexoraMark className="h-9 w-9" />
      {!compact && (
        <div className="leading-none">
          <p className="font-display text-lg font-bold tracking-tight text-foreground">LEXORA</p>
          <p className="text-[11px] text-muted-foreground">Tu palabra. Cada día.</p>
        </div>
      )}
    </div>
  );
}
