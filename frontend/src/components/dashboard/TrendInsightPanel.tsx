import { ArrowRight, ChevronDown, Info, MoveRight, Sparkles, TrendingDown, TrendingUp } from 'lucide-react'
import type { TrendInsight } from '../../types/api'
import { formatDay } from '../../utils/format'
import { bandFor } from '../../utils/severity'
import { Panel } from '../ui/Panel'

/** Plain-language wording first; the model's numbers stay available under "Technical details". */
const DIRECTION = {
  decreasing: {
    headline: 'Getting better',
    sentence: 'Your symptom scores have been going down.',
    icon: TrendingDown,
    tone: 'bg-teal-50 text-teal-700',
  },
  increasing: {
    headline: 'Getting stronger',
    sentence: 'Your symptom scores have been going up. If this worries you, talk to a doctor.',
    icon: TrendingUp,
    tone: 'bg-orange-50 text-orange-700',
  },
  stable: {
    headline: 'Staying about the same',
    sentence: 'Your symptom scores have not changed much.',
    icon: MoveRight,
    tone: 'bg-brand-50 text-brand-700',
  },
} as const

const CONFIDENCE = {
  strong: { label: 'Clear pattern', level: 3, hint: 'Your scores follow this direction closely.' },
  moderate: { label: 'Fairly clear pattern', level: 2, hint: 'Your scores mostly follow this direction.' },
  weak: { label: 'Unclear pattern', level: 1, hint: 'Your scores go up and down a lot from day to day.' },
} as const

const clampScore = (value: number) => Math.min(10, Math.max(1, value))

function weeklyChange(change: number, direction: keyof typeof DIRECTION) {
  const size = Math.abs(change)
  if (direction === 'stable' || size < 0.05) return 'Less than half a point of change per week.'
  const amount =
    size < 0.95
      ? `about ${size.toFixed(1)} points`
      : `about ${Math.round(size)} ${Math.round(size) === 1 ? 'point' : 'points'}`
  return `That is ${amount} ${change < 0 ? 'lower' : 'higher'} each week, on a scale of 1 to 10.`
}

/** Patients get plain words only; `showTechnical` (admins) adds the model's numbers, open by default. */
export function TrendInsightPanel({
  trend,
  className = '',
  showTechnical = false,
}: {
  trend: TrendInsight
  className?: string
  showTechnical?: boolean
}) {
  return (
    <Panel
      title={
        <span className="flex items-center gap-2">
          <Sparkles className="size-4 text-accent-600" aria-hidden /> How you are doing
        </span>
      }
      subtitle="Based on the severity scores you logged"
      className={className}
    >
      {trend.status === 'ok' && trend.direction ? (
        <TrendResult trend={trend} showTechnical={showTechnical} />
      ) : (
        <InsufficientData trend={trend} />
      )}
      <p className="mt-5 flex gap-2 border-t border-line pt-4 text-xs leading-relaxed text-muted">
        <Info className="mt-px size-3.5 shrink-0" aria-hidden />
        {showTechnical
          ? trend.disclaimer
          : 'This only reflects the scores you logged. It is not a diagnosis or medical advice.'}
      </p>
    </Panel>
  )
}

function ScoreBox({ caption, date, score }: { caption: string; date: string; score: number }) {
  const band = bandFor(Math.round(score))
  return (
    <div className="min-w-0 flex-1 rounded-xl bg-canvas px-3 py-2.5">
      <p className="text-xs text-muted">
        {caption} <span className="whitespace-nowrap">· {formatDay(date)}</span>
      </p>
      <p className="mt-0.5 flex items-baseline gap-1">
        <span className="num text-2xl font-semibold text-ink">{score.toFixed(1)}</span>
        <span className="text-xs text-muted">/ 10</span>
      </p>
      <span
        className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${band.badge}`}
      >
        {band.label}
      </span>
    </div>
  )
}

function TrendResult({ trend, showTechnical }: { trend: TrendInsight; showTechnical: boolean }) {
  const direction = DIRECTION[trend.direction!]
  const Icon = direction.icon
  const first = trend.trend_line[0]
  const last = trend.trend_line[trend.trend_line.length - 1]
  const confidence = trend.fit_quality ? CONFIDENCE[trend.fit_quality] : null
  const evaluation = trend.evaluation
  const weekly = trend.change_per_week ?? 0

  return (
    <div>
      <div className="flex items-center gap-3">
        <span className={`grid size-11 shrink-0 place-items-center rounded-full ${direction.tone}`}>
          <Icon className="size-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="text-lg font-semibold text-ink">{direction.headline}</p>
          <p className="text-sm leading-snug text-ink-soft">{direction.sentence}</p>
        </div>
      </div>

      {first && last && (
        <div className="mt-4">
          <div className="flex items-center gap-2">
            <ScoreBox caption="Earlier" date={first.date} score={clampScore(first.estimated_severity)} />
            <ArrowRight className="size-4 shrink-0 text-muted" aria-hidden />
            <ScoreBox caption="Latest" date={last.date} score={clampScore(last.estimated_severity)} />
          </div>
          <p className="mt-2 text-sm text-ink-soft">{weeklyChange(weekly, trend.direction!)}</p>
        </div>
      )}

      {confidence && (
        <div className="mt-4">
          <p className="flex items-center justify-between gap-3 text-sm">
            <span className="text-muted">How sure is this?</span>
            <span className="flex items-center gap-2 font-semibold text-ink">
              {confidence.label}
              <span className="flex gap-0.5" aria-hidden>
                {[1, 2, 3].map((n) => (
                  <span
                    key={n}
                    className={`h-2 w-4 rounded-full ${n <= confidence.level ? 'bg-accent-500' : 'bg-line'}`}
                  />
                ))}
              </span>
            </span>
          </p>
          <p className="mt-0.5 text-xs text-muted">
            {confidence.hint} Based on {trend.observed_days} days with entries.
          </p>
        </div>
      )}

      {showTechnical && (
        <details open className="group mt-4 rounded-xl border border-line">
          <summary className="flex cursor-pointer list-none items-center justify-between px-3 py-2.5 text-sm font-medium text-ink-soft select-none hover:text-ink [&::-webkit-details-marker]:hidden">
            Technical details
            <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <div className="border-t border-line px-3 py-3">
            <p className="text-xs leading-relaxed text-muted">
              Linear Regression (scikit-learn) fitted to the daily average severity. {trend.summary}
            </p>
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
              <TechMetric label="Slope per week" value={`${weekly > 0 ? '+' : ''}${weekly.toFixed(2)} pts`} />
              <TechMetric label="Fit (R²)" value={trend.r_squared?.toFixed(2) ?? '—'} />
              <TechMetric
                label="Test error (MAE)"
                value={
                  evaluation
                    ? `${evaluation.mae.toFixed(2)} (baseline ${evaluation.baseline_mae.toFixed(2)})`
                    : 'Needs 8+ days'
                }
              />
              <TechMetric
                label="Days used"
                value={
                  evaluation
                    ? `${trend.observed_days} (last ${evaluation.test_days} held out)`
                    : String(trend.observed_days)
                }
              />
            </dl>
          </div>
        </details>
      )}
    </div>
  )
}

function TechMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-muted">{label}</dt>
      <dd className="num mt-0.5 font-semibold text-ink">{value}</dd>
    </div>
  )
}

function InsufficientData({ trend }: { trend: TrendInsight }) {
  const progress = Math.min(trend.observed_days / trend.min_days_required, 1)
  const remaining = Math.max(trend.min_days_required - trend.observed_days, 0)
  return (
    <div>
      <p className="text-[15px] font-semibold text-ink">
        {trend.status === 'no_data' ? 'No entries yet' : 'Keep logging to see your trend'}
      </p>
      <p className="mt-1 text-sm leading-relaxed text-muted">
        {trend.status === 'no_data'
          ? `Log how you feel on ${trend.min_days_required} different days and this card will show whether your symptoms are getting better or worse.`
          : `Log on ${remaining} more different ${remaining === 1 ? 'day' : 'days'} and this card will show whether your symptoms are getting better or worse.`}
      </p>
      <div className="mt-4">
        <div className="mb-1.5 flex justify-between text-xs text-muted">
          <span>Days with entries</span>
          <span className="num font-medium text-ink">
            {trend.observed_days} / {trend.min_days_required}
          </span>
        </div>
        <div
          className="h-2 overflow-hidden rounded-full bg-canvas"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={trend.min_days_required}
          aria-valuenow={trend.observed_days}
          aria-label="Days with entries"
        >
          <div className="h-full rounded-full bg-accent-500" style={{ width: `${progress * 100}%` }} />
        </div>
      </div>
    </div>
  )
}
