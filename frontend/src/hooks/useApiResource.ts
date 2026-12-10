import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError, toApiError } from '../services/api'

export interface Resource<T> {
  data: T | null
  error: ApiError | null
  loading: boolean
  /** True when a request has been running for a while (e.g. the demo server is waking up). */
  slow: boolean
  reload: () => void
}

/** Loads data with loading / error state. Responses from outdated requests are ignored. */
export function useApiResource<T>(fetcher: () => Promise<T>, deps: unknown[]): Resource<T> {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<ApiError | null>(null)
  const [loading, setLoading] = useState(true)
  const [slow, setSlow] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const latest = useRef(0)

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(fetcher, deps)

  useEffect(() => {
    const requestId = ++latest.current
    setLoading(true)
    setError(null)
    setSlow(false)
    const slowTimer = window.setTimeout(() => requestId === latest.current && setSlow(true), 4000)
    load()
      .then((result) => {
        if (requestId === latest.current) setData(result)
      })
      .catch((err: unknown) => {
        if (requestId === latest.current) setError(toApiError(err))
      })
      .finally(() => {
        window.clearTimeout(slowTimer)
        if (requestId === latest.current) {
          setLoading(false)
          setSlow(false)
        }
      })
    return () => window.clearTimeout(slowTimer)
  }, [load, attempt])

  const reload = useCallback(() => setAttempt((n) => n + 1), [])
  return { data, error, loading, slow, reload }
}
