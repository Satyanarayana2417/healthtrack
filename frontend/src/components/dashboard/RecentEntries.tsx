import { ArrowRight, ClipboardList } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { SymptomEntry } from '../../types/api'
import { formatDateTime } from '../../utils/format'
import { SeverityBadge } from '../ui/SeverityBadge'
import { EmptyState } from '../ui/States'

/** The latest five entries, kept in time order (the newest is the last row). */
export function RecentEntries({ entries }: { entries: SymptomEntry[] }) {
  if (entries.length === 0) {
    return (
      <EmptyState
        icon={ClipboardList}
        title="No symptoms logged yet"
        description="Your latest entries will appear here."
        action={
          <Link to="/log" className="btn-primary">
            Log your first symptom
          </Link>
        }
      />
    )
  }
  const latest = entries.slice(-5)
  return (
    <div>
      <ol className="divide-y divide-line">
        {latest.map((entry) => (
          <li key={entry.id} className="flex items-center gap-3 py-3 first:pt-0">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-ink">{entry.symptom_description}</p>
              <p className="num mt-0.5 text-xs text-muted">{formatDateTime(entry.timestamp)}</p>
            </div>
            <SeverityBadge severity={entry.severity} />
          </li>
        ))}
      </ol>
      <Link
        to="/history"
        className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:text-brand-700"
      >
        View full history <ArrowRight className="size-4" aria-hidden />
      </Link>
    </div>
  )
}
