import { LineChart as LineChartIcon, Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { SeverityTrendChart } from '../components/charts/SeverityTrendChart'
import { RecentEntries } from '../components/dashboard/RecentEntries'
import { SeverityMix } from '../components/dashboard/SeverityMix'
import { StatsStrip } from '../components/dashboard/StatsStrip'
import { FeelingOverview } from '../components/dashboard/FeelingOverview'
import { PatientNameEditor } from '../components/dashboard/PatientNameEditor'
import { TrendInsightPanel } from '../components/dashboard/TrendInsightPanel'
import { Panel } from '../components/ui/Panel'
import { EmptyState, ErrorState, LoadingState, Skeleton } from '../components/ui/States'
import { useAuth } from '../context/AuthContext'
import { usePatient } from '../context/PatientContext'
import { useAnalytics, useSymptomHistory } from '../hooks/usePatientData'
import { firstName as toFirstName, formatDay, greeting } from '../utils/format'

export function DashboardPage() {
  const { patientId } = usePatient()
  const { user } = useAuth()
  const isAdmin = user?.role === 'admin'
  const firstName = user?.role === 'patient' ? toFirstName(user.full_name) : null
  const analytics = useAnalytics()
  const history = useSymptomHistory()
  const data = analytics.data

  return (
    <>
      <div className="mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
        <div>
          {isAdmin ? <PatientNameEditor /> : <p className="text-sm font-medium text-brand-600">Patient {patientId}</p>}
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink sm:text-[30px]">
            {greeting()}
            {firstName && `, ${firstName}`}
          </h1>
          <p className="mt-1 text-[15px] text-muted">Your health journey, one day at a time.</p>
        </div>
        <Link to="/log" className="btn-primary h-11 self-start px-5 sm:self-auto">
          <Plus className="size-4" aria-hidden /> Log symptom
        </Link>
      </div>

      {analytics.error ? (
        <ErrorState error={analytics.error} onRetry={analytics.reload} />
      ) : history.error ? (
        <ErrorState error={history.error} onRetry={history.reload} />
      ) : !data || !history.data ? (
        <div className="space-y-6">
          <Skeleton className="h-20 w-full rounded-2xl" />
          <div className="grid gap-6 lg:grid-cols-3">
            <Skeleton className="h-80 rounded-2xl" />
            <Skeleton className="h-80 rounded-2xl lg:col-span-2" />
          </div>
          {(analytics.slow || history.slow) && <LoadingState slow rows={0} />}
        </div>
      ) : !isAdmin ? (
        <FeelingOverview analytics={data} entries={history.data} />
      ) : (
        <div className="space-y-10">
          <section aria-labelledby="patient-view">
            <h2 id="patient-view" className="eyebrow mb-3 uppercase tracking-wide">
              What the patient sees
            </h2>
            <FeelingOverview analytics={data} entries={history.data} />
          </section>

          <section aria-labelledby="clinical-view" className="space-y-6">
            <h2 id="clinical-view" className="eyebrow uppercase tracking-wide">
              Details and model (administrators only)
            </h2>
            <StatsStrip analytics={data} />

            <div className="grid gap-6 lg:grid-cols-3 lg:items-start">
              <Panel
                title="Severity trend"
                subtitle={`Daily average and fitted trend line · ${formatDay(data.window_start)} – ${formatDay(data.window_end)}`}
                className="lg:col-span-2"
              >
                {data.summary.entries_last_30_days === 0 ? (
                  <EmptyState
                    icon={LineChartIcon}
                    title="No entries in the last 30 days"
                    description="The severity trend appears after symptoms are logged."
                  />
                ) : (
                  <SeverityTrendChart analytics={data} />
                )}
              </Panel>
              <TrendInsightPanel trend={data.trend} showTechnical />
            </div>

            <div className="grid gap-6 lg:grid-cols-3">
              <Panel
                title="Recent entries"
                subtitle="Latest 5, in time order · newest at the bottom"
                className="lg:col-span-2"
              >
                <RecentEntries entries={history.data} />
              </Panel>
              <Panel title="Severity mix" subtitle="Share of entries by band · last 30 days">
                <SeverityMix analytics={data} />
              </Panel>
            </div>
          </section>
        </div>
      )}
    </>
  )
}
