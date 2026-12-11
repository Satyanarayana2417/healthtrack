import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Analytics } from '../../types/api'
import { buildTrendRows, type TrendRow as Row } from '../../utils/chartRows'
import { formatDay, formatDayLong } from '../../utils/format'

const OBSERVED = '#1d4fd7'
const ESTIMATE = '#12a594'

interface TooltipPayload {
  payload: Row
}

function TrendTooltip({
  active,
  payload,
  simple = false,
}: {
  active?: boolean
  payload?: TooltipPayload[]
  simple?: boolean
}) {
  if (!active || !payload?.length) return null
  const row = payload[0].payload
  return (
    <div className="rounded-xl border border-line bg-surface px-3.5 py-3 text-sm shadow-lg shadow-ink/10">
      <p className="mb-1.5 font-semibold text-ink">{formatDayLong(row.date)}</p>
      {row.observed === null ? (
        <p className="text-muted">No entries this day</p>
      ) : (
        <p className="flex items-center gap-2 text-ink-soft">
          <span className="size-2 rounded-full" style={{ background: OBSERVED }} />
          {simple ? 'Discomfort level' : 'Your score'}{' '}
          <span className="num ml-auto pl-3 font-semibold text-ink">{row.observed.toFixed(1)} / 10</span>
        </p>
      )}
      {row.observed !== null && (
        <p className="mt-0.5 pl-4 text-xs text-muted">
          {row.count} {row.count === 1 ? 'entry' : 'entries'}
        </p>
      )}
      {!simple && row.estimate !== null && (
        <p className="mt-1.5 flex items-center gap-2 text-ink-soft">
          <span className="h-0.5 w-2 rounded" style={{ background: ESTIMATE }} />
          Overall direction <span className="num ml-auto pl-3 font-semibold text-ink">{row.estimate.toFixed(1)}</span>
        </p>
      )}
    </div>
  )
}

/** `simple` (patients): only the daily score line, no legend and no fitted line. */
export function SeverityTrendChart({ analytics, simple = false }: { analytics: Analytics; simple?: boolean }) {
  const rows = buildTrendRows(analytics)
  const hasEstimate = !simple && analytics.trend.trend_line.length > 0

  return (
    <div
      className="h-[300px] w-full sm:h-[340px] lg:h-[384px]"
      role="img"
      aria-label="Line chart of average daily severity over the last 30 days"
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows} margin={{ top: 8, right: 12, bottom: 0, left: -18 }}>
          <CartesianGrid stroke="#e9edf3" vertical={false} />
          <XAxis
            dataKey="date"
            tickFormatter={formatDay}
            tick={{ fill: '#5d6b80', fontSize: 12 }}
            tickLine={false}
            axisLine={{ stroke: '#e3e8ef' }}
            minTickGap={28}
            interval="preserveStartEnd"
          />
          <YAxis
            domain={[1, 10]}
            ticks={[2, 4, 6, 8, 10]}
            tick={{ fill: '#5d6b80', fontSize: 12 }}
            tickLine={false}
            axisLine={false}
            allowDecimals={false}
          />
          <Tooltip content={<TrendTooltip simple={simple} />} cursor={{ stroke: '#cfd7e3', strokeDasharray: '4 4' }} />
          {!simple && (
            <Legend
              verticalAlign="top"
              align="right"
              height={32}
              iconType="plainline"
              wrapperStyle={{ fontSize: 12, color: '#33435a' }}
            />
          )}
          <Line
            name="Your daily score"
            type="linear"
            dataKey="observed"
            stroke={OBSERVED}
            strokeWidth={2.25}
            dot={{ r: 3.5, fill: '#fff', stroke: OBSERVED, strokeWidth: 2 }}
            activeDot={{ r: 5, fill: OBSERVED, stroke: '#fff', strokeWidth: 2 }}
            connectNulls
            isAnimationActive={false}
          />
          {hasEstimate && (
            <Line
              name="Overall direction"
              type="linear"
              dataKey="estimate"
              stroke={ESTIMATE}
              strokeWidth={2}
              strokeDasharray="6 5"
              dot={false}
              activeDot={false}
              isAnimationActive={false}
            />
          )}
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
