/** Date helpers. API timestamps are UTC; entries are shown in the viewer's own time zone. */

const dateFormat = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
const timeFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' })
const dayMonth = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' })
const longDay = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
})

export const formatDate = (iso: string) => dateFormat.format(new Date(iso))
export const formatTime = (iso: string) => timeFormat.format(new Date(iso))
export const formatDateTime = (iso: string) => `${formatDate(iso)}, ${formatTime(iso)}`

/** Chart axis label for an API calendar day ("2026-12-10" -> "10 Dec"). */
export const formatDay = (day: string) => dayMonth.format(new Date(`${day}T00:00:00Z`))
export const formatDayLong = (day: string) => longDay.format(new Date(`${day}T00:00:00Z`))

export const localTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone

/** "2026-12-10" for a local date, for <input type="date"> comparisons. */
export function localDayKey(iso: string): string {
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function greeting(now = new Date()): string {
  const hour = now.getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

export const formatNumber = (value: number | null | undefined, digits = 1) =>
  value === null || value === undefined ? '—' : value.toFixed(digits)

/** First name for a greeting; older accounts may hold an email in the name field, so use the part before "@". */
export function firstName(fullName: string): string {
  const word = fullName.trim().split(/\s+/)[0] ?? ''
  const base = word.includes('@') ? (word.slice(0, word.indexOf('@')).split(/[._+-]/)[0] ?? '') : word
  return base.charAt(0).toUpperCase() + base.slice(1)
}
