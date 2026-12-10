import { Info, MoveRight, Sparkles, TrendingDown, TrendingUp } from 'lucide-react'
import type { TrendInsight } from '../../types/api'
import { Panel } from '../ui/Panel'

const DIRECTION = {
  increasing: { label: 'Increasing trend', icon: TrendingUp, tone: 'bg-orange-50 text-orange-800 ring-orange-600/20' },
  decreasing: { label: 'Decreasing trend', icon: TrendingDown, tone: 'bg-teal-50 text-teal-800 ring-teal-600/20' },
  stable: { label: 'Relatively stable', icon: MoveRight, tone: 'bg-brand-50 text-brand-700 ring-brand-600/20' },
} as const

function Metric({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="num mt-0.5 text-[15px] font-semibold text-ink">{value}</dd>
      <dd className="text-xs text-muted">{hint}</dd>
    </div>
  )
}

export function TrendInsightPanel({ trend, className = '' }: { trend: TrendInsight; className?: string }) {
  return (
    <Panel
      title={
        <span className="flex items-center gap-2">
          <Sparkles className="size-4 text-accent-600" aria-hidden /> Symptom Trend Insights
        </span>
      }
      subtitle="Linear Regression on your daily averages"
      className={className}
    >
      {trend.status === 'ok' && trend.direction ? <TrendResult trend={trend} /> : <InsufficientData trend={trend} />}
      <p className="mt-5 flex gap-2 border-t border-line pt-4 text-xs leading-relaxed text-muted">
        <Info className="mt-px size-3.5 shrink-0" aria-hidden />
        {trend.disclaimer}
      </p>
    </Panel>
  )
}

function TrendResult({ trend }: { trend: TrendInsight }) {
  const direction = DIRECTION[trend.direction!]
  const Icon = direction.icon
  const weekly = trend.change_per_week ?? 0
  const evaluation = trend.evaluation
  return (
    <div>
      <span
        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold ring-1 ring-inset ${direction.tone}`}
      >
        <Icon className="size-4" aria-hidden /> {direction.label}
      </span>
      <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">{trend.summary}</p>
      <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-4">
        <Metric
          label="Change per week"
          value={`${weekly > 0 ? '+' : ''}${weekly.toFixed(2)} pts`}
          hint="Slope of the fitted line"
        />
        <Metric
          label="Fit (R²)"
          value={trend.r_squared?.toFixed(2) ?? '—'}
          hint={`${trend.fit_quality} straight-line pattern`}
        />
        <Metric
          label="Test error (MAE)"
          value={evaluation ? evaluation.mae.toFixed(2) : 'n/a'}
          hint={
            evaluation
              ? `Baseline ${evaluation.baseline_mae.toFixed(2)} · last ${evaluation.test_days} days held out`
              : 'Needs 8+ days to test'
          }
        />
        <Metric label="Days used" value={String(trend.observed_days)} hint="Only days with entries" />
      </dl>
    </div>
  )
}

function InsufficientData({ trend }: { trend: TrendInsight }) {
  const progress = Math.min(trend.observed_days / trend.min_days_required, 1)
  return (
    <div>
      <p className="text-[15px] font-semibold text-ink">
        {trend.status === 'no_data' ? 'No trend yet' : 'Not enough data for a trend yet'}
      </p>
      <p className="mt-1 text-sm leading-relaxed text-muted">{trend.summary}</p>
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
