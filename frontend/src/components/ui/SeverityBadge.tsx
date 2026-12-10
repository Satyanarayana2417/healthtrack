import { bandFor } from '../../utils/severity'

/** "7 · High" pill. The number is always shown, colour is only a secondary cue. */
export function SeverityBadge({ severity, compact = false }: { severity: number; compact?: boolean }) {
  const band = bandFor(severity)
  return (
    <span
      className={`num inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ring-1 ring-inset ${band.badge}`}
      aria-label={`Severity ${severity} of 10, ${band.label}`}
    >
      <span className="text-[13px]">{severity}</span>
      {!compact && <span className="font-medium opacity-80">· {band.label}</span>}
    </span>
  )
}
