import { BarChart3, FlaskConical } from 'lucide-react'
import {
  DailyFrequencyChart,
  SeverityDistributionChart,
  SymptomDistribution,
} from '../components/charts/DistributionCharts'
import { SeverityTrendChart } from '../components/charts/SeverityTrendChart'
import { StatsStrip } from '../components/dashboard/StatsStrip'
import { TrendInsightPanel } from '../components/dashboard/TrendInsightPanel'
import { PageHeader } from '../components/ui/PageHeader'
import { Panel } from '../components/ui/Panel'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States'
import { useAuth } from '../context/AuthContext'
import { usePatient } from '../context/PatientContext'
import { useAnalytics } from '../hooks/usePatientData'
import type { Analytics } from '../types/api'
import { formatDay } from '../utils/format'

const METHOD_STEPS = [
  'Entries are grouped by calendar day (UTC) and averaged. Days without entries are skipped, never counted as 0.',
  'A Linear Regression is fitted with days since the first logged day as input and the daily average as output.',
  'The slope gives the direction: more than +0.05 points a day is increasing, below −0.05 is decreasing, otherwise stable.',
  'With 8+ logged days, the latest 25% of days are held out. The line is fitted on earlier days and scored on later ones (MAE), next to a baseline that always predicts the earlier average.',
]

function ModelDetails({ analytics }: { analytics: Analytics }) {
  const t = analytics.trend
  return (
    <Panel
      title={
        <span className="flex items-center gap-2">
          <FlaskConical className="size-4 text-accent-600" aria-hidden /> How the trend is calculated
        </span>
      }
      subtitle="Simple, explainable baseline model (scikit-learn)"
    >
      <ol className="space-y-3 text-sm text-ink-soft">
        {METHOD_STEPS.map((step, i) => (
          <li key={i} className="flex gap-3">
            <span className="num grid size-6 shrink-0 place-items-center rounded-full bg-accent-50 text-xs font-semibold text-accent-700">
              {i + 1}
            </span>
            <span className="leading-relaxed">{step}</span>
          </li>
        ))}
      </ol>
      <dl className="mt-5 grid grid-cols-2 gap-4 rounded-xl bg-canvas p-4 text-sm sm:grid-cols-4">
        {[
          ['Days used', String(t.observed_days)],
          ['Slope / day', t.slope_per_day === null ? '—' : t.slope_per_day.toFixed(3)],
          ['Holdout MAE', t.evaluation ? t.evaluation.mae.toFixed(2) : '—'],
          ['Baseline MAE', t.evaluation ? t.evaluation.baseline_mae.toFixed(2) : '—'],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="num mt-0.5 font-semibold text-ink">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-xs leading-relaxed text-muted">
        Limits: few data points, self-reported scores and a straight-line model. It describes the past only; it is not
        clinically validated and does not forecast health events.
      </p>
    </Panel>
  )
}

export function AnalyticsPage() {
  const { patientId } = usePatient()
  const { data, error, slow, reload } = useAnalytics()
  const isAdmin = useAuth().user?.role === 'admin'

  return (
    <>
      <PageHeader
        title="Analytics"
        description={
          data
            ? `Patient ${patientId} · last 30 days, ${formatDay(data.window_start)} – ${formatDay(data.window_end)}`
            : `Patient ${patientId} · last 30 days`
        }
      />
      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !data ? (
        <div className="panel p-6">
          <LoadingState rows={6} slow={slow} label="Loading analytics" />
        </div>
      ) : data.summary.total_entries_all_time === 0 ? (
        <div className="panel">
          <EmptyState
            icon={BarChart3}
            title="No data to analyse yet"
            description={`Patient ${patientId} has no entries. Charts appear after the first symptom is logged.`}
          />
        </div>
      ) : (
        <div className="space-y-6">
          <StatsStrip analytics={data} />
          <div className="grid gap-6 lg:grid-cols-3">
            <Panel
              title={isAdmin ? 'Average severity over 30 days' : 'How have you been feeling?'}
              subtitle={
                isAdmin
                  ? 'Daily averages and the fitted trend line'
                  : 'Average severity (discomfort) per day · last 30 days · 1 is very mild, 10 is the worst'
              }
              className="lg:col-span-2"
            >
              <SeverityTrendChart analytics={data} simple={!isAdmin} />
            </Panel>
            <TrendInsightPanel trend={data.trend} showTechnical={isAdmin} />
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <Panel title="Daily symptom frequency" subtitle="Entries logged per day">
              <DailyFrequencyChart analytics={data} />
            </Panel>
            <Panel title="Severity distribution" subtitle="How often each score was chosen">
              <SeverityDistributionChart analytics={data} />
            </Panel>
          </div>
          <div className={`grid gap-6 ${isAdmin ? 'lg:grid-cols-2' : ''}`}>
            <Panel title="Symptom distribution" subtitle="Most logged symptoms · last 30 days">
              {data.symptom_distribution.length ? (
                <SymptomDistribution analytics={data} />
              ) : (
                <p className="text-sm text-muted">No entries in the last 30 days.</p>
              )}
            </Panel>
            {isAdmin && <ModelDetails analytics={data} />}
          </div>
        </div>
      )}
    </>
  )
}
