import { BANDS, SEVERITY_VALUES, bandFor } from '../../utils/severity'

/** On wide screens each band label sits under its own buttons (3 + 3 + 2 + 2). */
const SPAN = { mild: 'sm:col-span-3', moderate: 'sm:col-span-3', high: 'sm:col-span-2', 'very-high': 'sm:col-span-2' }

interface Props {
  value: number | undefined
  onChange: (value: number) => void
  error?: string
  name: string
}

/** 1-10 radio group: native radios, so arrow keys and screen readers work out of the box. */
export function SeveritySelector({ value, onChange, error, name }: Props) {
  const band = value ? bandFor(value) : null
  return (
    <fieldset aria-describedby={error ? `${name}-error` : `${name}-help`}>
      <legend className="label">Severity</legend>

      <div className="mb-4 flex items-center gap-4 rounded-xl border border-line bg-canvas/60 p-4" aria-live="polite">
        <span
          className="num grid size-16 shrink-0 place-items-center rounded-2xl text-3xl font-bold text-white transition-colors"
          style={{ background: band ? band.color : '#cfd7e3' }}
        >
          {value ?? '–'}
        </span>
        <div className="min-w-0">
          <p className="text-base font-semibold text-ink">
            {band ? `${band.label} · ${value} out of 10` : 'Choose how strong it feels'}
          </p>
          <p id={`${name}-help`} className="mt-0.5 text-sm text-muted">
            {band ? band.description : '1 is barely noticeable, 10 is the worst you can imagine.'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-5 gap-2 sm:grid-cols-10" role="radiogroup" aria-label="Severity from 1 to 10">
        {SEVERITY_VALUES.map((n) => {
          const selected = value === n
          const color = bandFor(n).color
          return (
            <label key={n} className="relative">
              <input
                type="radio"
                name={name}
                value={n}
                checked={selected}
                onChange={() => onChange(n)}
                className="peer sr-only"
                aria-label={`${n} – ${bandFor(n).label}`}
              />
              <span
                className="num flex h-12 items-center justify-center rounded-xl border text-base font-semibold transition-all duration-150 select-none peer-focus-visible:ring-4 peer-focus-visible:ring-brand-500/25 hover:-translate-y-px"
                style={
                  selected
                    ? { background: color, borderColor: color, color: '#fff', boxShadow: `0 6px 14px -6px ${color}` }
                    : { borderColor: '#e3e8ef', color: '#33435a', background: '#fff' }
                }
              >
                {n}
              </span>
            </label>
          )
        })}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-xs text-muted sm:grid-cols-10 sm:gap-x-2">
        {Object.values(BANDS).map((b) => (
          <div key={b.band} className={`min-w-0 ${SPAN[b.band]}`}>
            <div className="mb-1 h-1 rounded-full" style={{ background: b.color, opacity: 0.7 }} />
            <span className="font-medium text-ink-soft">{b.label}</span>{' '}
            <span className="num whitespace-nowrap">{b.range}</span>
          </div>
        ))}
      </div>

      {error && (
        <p id={`${name}-error`} role="alert" className="mt-2 text-sm text-rose-700">
          {error}
        </p>
      )}
    </fieldset>
  )
}
