import { Activity, CalendarRange, Gauge, ListChecks, type LucideIcon } from 'lucide-react'
import type { Analytics } from '../../types/api'
import { formatNumber } from '../../utils/format'
import { bandFor } from '../../utils/severity'

interface Stat {
  label: string
  value: string
  suffix?: string
  caption: string
  icon: LucideIcon
}

function buildStats(analytics: Analytics): Stat[] {
  const s = analytics.summary
  const avg = s.average_severity_last_30_days
  return [
    { label: 'Total entries', value: String(s.total_entries_all_time), caption: 'All time', icon: ListChecks },
    {
      label: 'Average severity',
      value: formatNumber(avg),
      suffix: avg === null ? undefined : '/ 10',
      caption: avg === null ? 'No entries in 30 days' : `${bandFor(avg).label} · last 30 days`,
      icon: Gauge,
    },
    {
      label: 'Most frequent symptom',
      value: s.most_frequent_symptom?.symptom ?? '—',
      caption: s.most_frequent_symptom
        ? `Logged ${s.most_frequent_symptom.count} ${s.most_frequent_symptom.count === 1 ? 'time' : 'times'} in 30 days`
        : 'Nothing logged yet',
      icon: Activity,
    },
    {
      label: 'Entries in last 30 days',
      value: String(s.entries_last_30_days),
      caption: `On ${s.days_with_entries_last_30_days} different ${s.days_with_entries_last_30_days === 1 ? 'day' : 'days'}`,
      icon: CalendarRange,
    },
  ]
}

export function StatsStrip({ analytics }: { analytics: Analytics }) {
  return (
    <section aria-label="Key figures" className="panel grid grid-cols-2 lg:grid-cols-4">
      {buildStats(analytics).map((stat, i) => (
        <div
          key={stat.label}
          className={`min-w-0 p-4 sm:p-5 ${i % 2 === 1 ? 'border-l border-line' : ''} ${i >= 2 ? 'border-t border-line lg:border-t-0' : ''} ${i === 2 ? 'lg:border-l' : ''}`}
        >
          <p className="flex items-start gap-2 text-xs font-medium text-muted sm:text-[13px]">
            <stat.icon className="mt-px size-4 shrink-0 text-brand-600" aria-hidden />
            <span className="leading-snug">{stat.label}</span>
          </p>
          <p className="mt-2 flex items-baseline gap-1.5">
            <span
              className={`num font-semibold tracking-tight text-ink ${stat.value.length > 12 ? 'line-clamp-2 text-base leading-snug break-words sm:text-xl' : 'text-2xl sm:text-[28px]'}`}
              title={stat.value}
            >
              {stat.value}
            </span>
            {stat.suffix && <span className="text-sm text-muted">{stat.suffix}</span>}
          </p>
          <p className="mt-1 text-xs leading-snug text-muted sm:text-[13px]">{stat.caption}</p>
        </div>
      ))}
    </section>
  )
}
