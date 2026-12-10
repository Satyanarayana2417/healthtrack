import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Analytics } from '../../types/api'
import { formatDay, formatDayLong } from '../../utils/format'
import { bandFor } from '../../utils/severity'

const axisTick = { fill: '#5d6b80', fontSize: 12 }

function SimpleTooltip({
  active,
  payload,
  title,
  unit,
}: {
  active?: boolean
  payload?: { value: number; payload: Record<string, string | number> }[]
  title: (row: Record<string, string | number>) => string
  unit: (value: number) => string
}) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-xl border border-line bg-surface px-3 py-2 text-sm shadow-lg shadow-ink/10">
      <p className="font-semibold text-ink">{title(payload[0].payload)}</p>
      <p className="num text-ink-soft">{unit(payload[0].value)}</p>
    </div>
  )
}

const entries = (n: number) => `${n} ${n === 1 ? 'entry' : 'entries'}`

/** Number of entries logged on each of the last 30 days. */
export function DailyFrequencyChart({ analytics }: { analytics: Analytics }) {
  return (
    <div className="h-[240px] w-full" role="img" aria-label="Bar chart of entries logged per day">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={analytics.daily} margin={{ top: 8, right: 8, bottom: 0, left: -24 }}>
          <CartesianGrid stroke="#e9edf3" vertical={false} />
          <XAxis
            dataKey="date"
            tickFormatter={formatDay}
            tick={axisTick}
            tickLine={false}
            axisLine={{ stroke: '#e3e8ef' }}
            minTickGap={28}
          />
          <YAxis
            allowDecimals={false}
            domain={[0, (max: number) => Math.max(2, max)]}
            tick={axisTick}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip
            cursor={{ fill: '#eef3ff' }}
            content={<SimpleTooltip title={(r) => formatDayLong(String(r.date))} unit={entries} />}
          />
          <Bar dataKey="entry_count" fill="#2f62e9" radius={[4, 4, 0, 0]} maxBarSize={18} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

/** How often each severity value was chosen, coloured by band. */
export function SeverityDistributionChart({ analytics }: { analytics: Analytics }) {
  return (
    <div className="h-[240px] w-full" role="img" aria-label="Bar chart of how often each severity was recorded">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={analytics.severity_distribution} margin={{ top: 8, right: 8, bottom: 0, left: -24 }}>
          <CartesianGrid stroke="#e9edf3" vertical={false} />
          <XAxis dataKey="severity" tick={axisTick} tickLine={false} axisLine={{ stroke: '#e3e8ef' }} />
          <YAxis allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} />
          <Tooltip
            cursor={{ fill: '#f2f5f9' }}
            content={
              <SimpleTooltip
                title={(r) => `Severity ${r.severity} · ${bandFor(Number(r.severity)).label}`}
                unit={entries}
              />
            }
          />
          <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={32} isAnimationActive={false}>
            {analytics.severity_distribution.map((row) => (
              <Cell key={row.severity} fill={bandFor(row.severity).color} fillOpacity={0.85} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

/** Most logged symptoms as labelled HTML bars (long names stay readable on phones). */
export function SymptomDistribution({ analytics }: { analytics: Analytics }) {
  const rows = analytics.symptom_distribution
  const max = Math.max(1, ...rows.map((r) => r.count))
  return (
    <ul className="space-y-3.5">
      {rows.map((row) => (
        <li key={row.symptom}>
          <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate font-medium text-ink" title={row.symptom}>
              {row.symptom}
            </span>
            <span className="num shrink-0 text-muted">{entries(row.count)}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-canvas">
            <div className="h-full rounded-full bg-brand-500" style={{ width: `${(row.count / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  )
}
