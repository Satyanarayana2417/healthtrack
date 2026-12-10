import type { Analytics } from '../../types/api'
import { BANDS, bandFor, type SeverityBand } from '../../utils/severity'

/** Share of the last 30 days' entries in each severity band, as one stacked bar. */
export function SeverityMix({ analytics }: { analytics: Analytics }) {
  const totals: Record<SeverityBand, number> = { mild: 0, moderate: 0, high: 0, 'very-high': 0 }
  for (const { severity, count } of analytics.severity_distribution) totals[bandFor(severity).band] += count
  const all = Object.values(totals).reduce((a, b) => a + b, 0)

  if (all === 0) return <p className="text-sm text-muted">No entries in the last 30 days.</p>

  const used = analytics.severity_distribution.filter((d) => d.count > 0).map((d) => d.severity)
  const facts = [
    ['Highest score', Math.max(...used)],
    ['Lowest score', Math.min(...used)],
    ['Entries', all],
  ] as const

  return (
    <div>
      <dl className="mb-5 grid grid-cols-3 divide-x divide-line rounded-xl bg-canvas py-3 text-center">
        {facts.map(([label, value]) => (
          <div key={label} className="min-w-0 px-2">
            <dt className="truncate text-xs text-muted">{label}</dt>
            <dd className="num mt-0.5 text-lg font-semibold text-ink">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="flex h-3 overflow-hidden rounded-full bg-canvas" aria-hidden>
        {Object.values(BANDS).map((b) =>
          totals[b.band] ? (
            <div key={b.band} style={{ width: `${(totals[b.band] / all) * 100}%`, background: b.color }} />
          ) : null,
        )}
      </div>
      <ul className="mt-5 space-y-3">
        {Object.values(BANDS).map((b) => (
          <li key={b.band} className="flex items-center gap-3 text-sm">
            <span className="size-2.5 shrink-0 rounded-full" style={{ background: b.color }} aria-hidden />
            <span className="font-medium text-ink">{b.label}</span>
            <span className="num text-xs text-muted">{b.range}</span>
            <span className="num ml-auto text-ink-soft">
              {totals[b.band]} <span className="text-muted">({Math.round((totals[b.band] / all) * 100)}%)</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
