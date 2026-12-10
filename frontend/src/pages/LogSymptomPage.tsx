import { ShieldCheck } from 'lucide-react'
import { SymptomForm } from '../components/symptoms/SymptomForm'
import { PageHeader } from '../components/ui/PageHeader'
import { Panel } from '../components/ui/Panel'
import { BANDS } from '../utils/severity'

export function LogSymptomPage() {
  return (
    <>
      <PageHeader
        title="Log a symptom"
        description="Describe how you feel and rate it from 1 to 10. Each entry is saved with the current time."
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <Panel className="lg:col-span-2">
          <SymptomForm />
        </Panel>
        <div className="space-y-6">
          <Panel title="Severity guide" subtitle="Use the same scale every time">
            <ul className="space-y-4">
              {Object.values(BANDS).map((band) => (
                <li key={band.band} className="flex gap-3">
                  <span
                    className="num mt-0.5 grid h-7 min-w-11 place-items-center rounded-lg px-1.5 text-xs font-semibold text-white"
                    style={{ background: band.color }}
                  >
                    {band.range}
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-ink">{band.label}</p>
                    <p className="text-sm text-muted">{band.description}</p>
                  </div>
                </li>
              ))}
            </ul>
          </Panel>
          <div className="flex gap-3 rounded-2xl border border-line bg-surface/60 p-5 text-sm text-muted">
            <ShieldCheck className="mt-0.5 size-5 shrink-0 text-accent-600" aria-hidden />
            <p>
              HealthTrack records what you enter so you can share a clear history with your doctor. It does not diagnose
              or give treatment advice. If symptoms are severe or sudden, contact a doctor or emergency services.
            </p>
          </div>
        </div>
      </div>
    </>
  )
}
