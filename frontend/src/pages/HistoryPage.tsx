import { ArrowDownToLine, ClipboardList, Plus, Search, SearchX, X } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { HistoryTable } from '../components/symptoms/HistoryTable'
import { PageHeader } from '../components/ui/PageHeader'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States'
import { usePatient } from '../context/PatientContext'
import { useSymptomHistory } from '../hooks/usePatientData'
import { localTimeZone } from '../utils/format'
import { NO_FILTERS, applyFilters, type HistoryFilters } from '../utils/historyFilters'
import { BANDS } from '../utils/severity'

export function HistoryPage() {
  const { patientId } = usePatient()
  const { data, error, loading, slow, reload } = useSymptomHistory()
  const [filters, setFilters] = useState<HistoryFilters>(NO_FILTERS)
  const bottomRef = useRef<HTMLDivElement>(null)

  const rows = useMemo(() => applyFilters(data ?? [], filters), [data, filters])
  const filtered = JSON.stringify(filters) !== JSON.stringify(NO_FILTERS)
  const set = <K extends keyof HistoryFilters>(key: K, value: HistoryFilters[K]) =>
    setFilters((f) => ({ ...f, [key]: value }))

  return (
    <>
      <PageHeader
        title="Symptom history"
        description={`Every entry for patient ${patientId}, oldest first. The latest entries are at the bottom.`}
        action={
          <Link to="/log" className="btn-primary h-11 px-5">
            <Plus className="size-4" aria-hidden /> Log symptom
          </Link>
        }
      />

      <section className="panel min-w-0 overflow-hidden" aria-label="Symptom history">
        <div className="grid grid-cols-2 gap-3 border-b border-line p-4 sm:p-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,0.8fr)_minmax(0,0.8fr)_auto]">
          <label className="col-span-2 block lg:col-span-1">
            <span className="mb-1 block text-xs text-muted">Search</span>
            <span className="relative block">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted"
                aria-hidden
              />
              <input
                type="search"
                value={filters.search}
                onChange={(e) => set('search', e.target.value)}
                placeholder="Search symptoms"
                className="field pl-10"
              />
            </span>
          </label>
          <label className="col-span-2 block lg:col-span-1">
            <span className="mb-1 block text-xs text-muted">Severity</span>
            <select
              value={filters.band}
              onChange={(e) => set('band', e.target.value as HistoryFilters['band'])}
              className="field"
            >
              <option value="all">All severities</option>
              {Object.values(BANDS).map((b) => (
                <option key={b.band} value={b.band}>
                  {b.label} ({b.range})
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-muted">From</span>
            <input
              type="date"
              value={filters.from}
              max={filters.to || undefined}
              onChange={(e) => set('from', e.target.value)}
              className="field"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-muted">To</span>
            <input
              type="date"
              value={filters.to}
              min={filters.from || undefined}
              onChange={(e) => set('to', e.target.value)}
              className="field"
            />
          </label>
          <button
            type="button"
            onClick={() => setFilters(NO_FILTERS)}
            disabled={!filtered}
            className={`btn-ghost col-span-2 h-11 self-end lg:col-span-1 ${filtered ? '' : 'max-lg:hidden'}`}
          >
            <X className="size-4" aria-hidden /> Clear
          </button>
        </div>

        {error ? (
          <div className="p-5">
            <ErrorState error={error} onRetry={reload} />
          </div>
        ) : loading && !data ? (
          <div className="p-5">
            <LoadingState rows={6} slow={slow} label="Loading symptom history" />
          </div>
        ) : !data || data.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="No symptoms recorded yet"
            description={`Patient ${patientId} has no entries. Log a symptom to start your history.`}
            action={
              <Link to="/log" className="btn-primary">
                <Plus className="size-4" aria-hidden /> Log your first symptom
              </Link>
            }
          />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title="No entries match these filters"
            action={
              <button type="button" onClick={() => setFilters(NO_FILTERS)} className="btn-secondary">
                Clear filters
              </button>
            }
          />
        ) : (
          <HistoryTable rows={rows} />
        )}

        {data && data.length > 0 && (
          <div
            ref={bottomRef}
            className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3.5 text-xs text-muted"
          >
            <span className="num">
              Showing {rows.length} of {data.length} {data.length === 1 ? 'entry' : 'entries'} · oldest first · times in{' '}
              {localTimeZone()}
            </span>
            {rows.length > 8 && (
              <button
                type="button"
                className="inline-flex items-center gap-1.5 font-semibold text-brand-600 hover:text-brand-700"
                onClick={() => bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })}
              >
                <ArrowDownToLine className="size-3.5" aria-hidden /> Jump to latest
              </button>
            )}
          </div>
        )}
      </section>
    </>
  )
}
