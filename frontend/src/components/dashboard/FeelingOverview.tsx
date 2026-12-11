import { HeartPulse, LineChart as LineChartIcon, Minus, Smile, TrendingDown, TrendingUp } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Analytics, SymptomEntry } from '../../types/api'
import { feelingMessage, latestDiscomfort, type FeelingTone } from '../../utils/feeling'
import { formatDay } from '../../utils/format'
import { bandFor } from '../../utils/severity'
import { SeverityTrendChart } from '../charts/SeverityTrendChart'
import { Panel } from '../ui/Panel'
import { EmptyState } from '../ui/States'

const TONE: Record<FeelingTone, { icon: typeof Smile; box: string; iconBox: string }> = {
  better: { icon: TrendingDown, box: 'border-teal-200 bg-teal-50/70', iconBox: 'bg-teal-100 text-teal-700' },
  worse: { icon: TrendingUp, box: 'border-orange-200 bg-orange-50/70', iconBox: 'bg-orange-100 text-orange-700' },
  same: { icon: Minus, box: 'border-brand-100 bg-brand-50/60', iconBox: 'bg-brand-100 text-brand-700' },
  start: { icon: Smile, box: 'border-line bg-surface', iconBox: 'bg-canvas text-ink-soft' },
}

/** The patient's whole dashboard: a message, today's discomfort level and one simple graph. No model terms. */
export function FeelingOverview({ analytics, entries }: { analytics: Analytics; entries: SymptomEntry[] }) {
  const message = feelingMessage(entries, analytics.trend.direction)
  const latest = latestDiscomfort(entries)
  const tone = TONE[message.tone]
  const Icon = tone.icon

  return (
    <div className="space-y-6">
      <div role="status" className={`flex items-center gap-4 rounded-2xl border p-4 sm:p-5 ${tone.box}`}>
        <span className={`grid size-11 shrink-0 place-items-center rounded-full ${tone.iconBox}`}>
          <Icon className="size-5" aria-hidden />
        </span>
        <p className="text-base font-semibold text-ink sm:text-lg">{message.text}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="panel flex flex-col p-5 sm:p-6" aria-labelledby="discomfort-title">
          <h2 id="discomfort-title" className="flex items-center gap-2 text-sm font-medium text-muted">
            <HeartPulse className="size-4 text-brand-600" aria-hidden />
            {latest
              ? latest.isToday
                ? 'Your discomfort level today'
                : `Your last discomfort level (${formatDay(latest.day)})`
              : 'Your discomfort level today'}
          </h2>
          {latest ? (
            <>
              <p className="mt-3 flex items-baseline gap-1.5">
                <span className="num text-6xl font-semibold tracking-tight text-ink">{latest.score}</span>
                <span className="text-xl text-muted">/10</span>
              </p>
              <span
                className={`mt-3 inline-flex w-fit rounded-full px-2.5 py-0.5 text-sm font-semibold ring-1 ring-inset ${bandFor(latest.score).badge}`}
              >
                {bandFor(latest.score).label}
              </span>
              <p className="mt-2 text-sm text-muted">{bandFor(latest.score).description}</p>
              {!latest.isToday && (
                <Link to="/log" className="btn-secondary mt-6 self-start lg:mt-auto">
                  Log how you feel today
                </Link>
              )}
            </>
          ) : (
            <>
              <p className="mt-3 text-sm text-muted">Nothing logged yet.</p>
              <Link to="/log" className="btn-primary mt-4 self-start">
                Log how you feel
              </Link>
            </>
          )}
        </section>

        <Panel
          title="How have you been feeling?"
          subtitle="Average severity (discomfort) per day · last 30 days · 1 is very mild, 10 is the worst"
          className="lg:col-span-2"
        >
          {analytics.summary.entries_last_30_days === 0 ? (
            <EmptyState
              icon={LineChartIcon}
              title="Nothing logged in the last 30 days"
              description="Log how you feel and your graph will appear here."
            />
          ) : (
            <SeverityTrendChart analytics={analytics} simple />
          )}
        </Panel>
      </div>
    </div>
  )
}
