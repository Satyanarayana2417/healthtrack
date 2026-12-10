import type { SymptomEntry } from '../../types/api'
import { formatDate, formatTime } from '../../utils/format'
import { SeverityBadge } from '../ui/SeverityBadge'

export interface NumberedEntry {
  /** Position in the patient's full history (1 = oldest), so numbers stay put when filtering. */
  serial: number
  entry: SymptomEntry
}

/**
 * Entries in the order received from the API: oldest at the top, latest at the bottom.
 * Below 768px each row becomes a compact two-line block; the columns stay the same.
 */
export function HistoryTable({ rows }: { rows: NumberedEntry[] }) {
  return (
    <table className="w-full text-left text-sm">
      <caption className="sr-only">Symptom history, oldest first, latest at the bottom</caption>
      <thead className="border-b border-line bg-canvas/70 text-xs font-medium text-muted max-md:sr-only">
        <tr>
          <th scope="col" className="w-16 px-5 py-3 font-medium">
            S.No.
          </th>
          <th scope="col" className="px-3 py-3 font-medium">
            Symptom
          </th>
          <th scope="col" className="px-3 py-3 font-medium">
            Severity
          </th>
          <th scope="col" className="px-3 py-3 font-medium">
            Date
          </th>
          <th scope="col" className="px-5 py-3 text-right font-medium">
            Time
          </th>
        </tr>
      </thead>
      <tbody className="divide-y divide-line">
        {rows.map(({ serial, entry }) => (
          <tr
            key={entry.id}
            data-testid="history-row"
            className="transition-colors hover:bg-canvas/60 max-md:grid max-md:grid-cols-[2.5rem_minmax(0,1fr)_auto] max-md:gap-x-2 max-md:gap-y-1 max-md:px-4 max-md:py-3.5"
          >
            <td className="num px-5 py-3.5 text-muted max-md:row-span-2 max-md:p-0 max-md:pt-0.5">{serial}</td>
            <td className="px-3 py-3.5 font-medium break-words text-ink max-md:p-0">{entry.symptom_description}</td>
            <td className="px-3 py-3.5 max-md:col-start-3 max-md:row-start-1 max-md:p-0 max-md:text-right">
              <SeverityBadge severity={entry.severity} />
            </td>
            <td className="num px-3 py-3.5 whitespace-nowrap text-ink-soft max-md:col-start-2 max-md:row-start-2 max-md:p-0 max-md:text-xs max-md:text-muted">
              {formatDate(entry.timestamp)}
            </td>
            <td className="num px-5 py-3.5 text-right whitespace-nowrap text-ink-soft max-md:col-start-3 max-md:row-start-2 max-md:p-0 max-md:text-xs max-md:text-muted">
              {formatTime(entry.timestamp)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
