import { AlertTriangle, RefreshCw, WifiOff, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import type { ApiError } from '../../services/api'

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`skeleton rounded-lg ${className}`} aria-hidden />
}

/** Shown while loading. Mentions the free demo server when a request is slow. */
export function LoadingState({ slow, rows = 3, label = 'Loading' }: { slow?: boolean; rows?: number; label?: string }) {
  return (
    <div role="status" aria-label={label} className="space-y-3">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className={i === 0 ? 'h-5 w-2/5' : 'h-10 w-full'} />
      ))}
      {slow && (
        <p className="pt-1 text-sm text-muted">
          Still loading… the demo server may be waking up, which can take up to a minute.
        </p>
      )}
    </div>
  )
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon
  title: string
  description?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center px-4 py-10 text-center">
      <span className="mb-4 grid size-12 place-items-center rounded-2xl bg-brand-50 text-brand-600">
        <Icon className="size-6" aria-hidden />
      </span>
      <h3 className="text-base font-semibold text-ink">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm text-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function ErrorState({
  error,
  onRetry,
  compact = false,
}: {
  error: ApiError
  onRetry?: () => void
  compact?: boolean
}) {
  const offline = error.kind === 'network' || error.kind === 'timeout'
  const Icon = offline ? WifiOff : AlertTriangle
  return (
    <div
      role="alert"
      className={`flex flex-col items-start gap-3 rounded-xl border border-rose-200 bg-rose-50/60 text-rose-900 sm:flex-row sm:items-center ${compact ? 'p-3' : 'p-4'}`}
    >
      <Icon className="size-5 shrink-0 text-rose-600" aria-hidden />
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-semibold">{offline ? 'Connection problem' : 'Could not load data'}</p>
        <p className="mt-0.5 text-rose-800">{error.message}</p>
      </div>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn-secondary h-9 border-rose-200 text-rose-900">
          <RefreshCw className="size-4" aria-hidden /> Try again
        </button>
      )}
    </div>
  )
}
