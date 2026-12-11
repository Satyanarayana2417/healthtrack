export function Logo({ className = '', onDark = false }: { className?: string; onDark?: boolean }) {
  return (
    <span className={`flex items-center gap-2.5 ${className}`}>
      <svg viewBox="0 0 32 32" className="size-8 shrink-0" aria-hidden>
        <rect width="32" height="32" rx="9" fill="#1d4fd7" />
        <path
          d="M6 17h5l2.5-6 4 11 2.5-5H26"
          fill="none"
          stroke="#fff"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className={`text-[17px] font-semibold tracking-tight ${onDark ? 'text-white' : 'text-ink'}`}>
        Health<span className={onDark ? 'text-brand-100' : 'text-brand-600'}>Track</span>
      </span>
    </span>
  )
}
