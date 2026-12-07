// Per-section async state for the dashboard (plan §6): loading skeleton →
// data → empty → error with retry. A background reload (manual refresh or
// poll) keeps the previous data on screen and reports failures through
// onBackgroundError (toast) instead of flashing an error state. Polling
// (dashboard G1, 60 s) only ticks while the page is visible and never
// stacks requests — a tick is skipped while one is in flight.

import { useCallback, useEffect, useRef, useState } from 'react'

export type SectionStatus = 'loading' | 'ready' | 'error' | 'empty' | 'disabled'

export interface SectionState<T> {
  status: SectionStatus
  data: T | null
  error: Error | null
  /** True while a background reload runs with previous data still shown. */
  refreshing: boolean
  /** Capability name when status is 'disabled'. */
  capability?: string
  reload: () => void
}

interface UseSectionOptions<T> {
  /** When set, `data` counts as empty when this returns true. */
  isEmpty?: (data: T) => boolean
  /** Auto-refetch interval (ms) while the page is visible; unset = off. */
  pollMs?: number
  /** False when the admin lacks the capability for this section. */
  enabled?: boolean
  capability?: string
  /** Called when a background reload (data already shown) fails. */
  onBackgroundError?: (error: unknown) => void
}

export function useSection<T>(
  load: () => Promise<T>,
  key: string,
  options: UseSectionOptions<T> = {},
): SectionState<T> {
  const { isEmpty, pollMs, enabled = true, capability, onBackgroundError } = options
  const [status, setStatus] = useState<SectionStatus>(enabled ? 'loading' : 'disabled')
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<Error | null>(null)
  const [refreshing, setRefreshing] = useState(false)

  const loadRef = useRef(load)
  const mountedRef = useRef(true)
  const inFlightRef = useRef(false)
  const dataRef = useRef<T | null>(null)
  const isEmptyRef = useRef(isEmpty)
  const onBackgroundErrorRef = useRef(onBackgroundError)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  useEffect(() => {
    loadRef.current = load
  })
  useEffect(() => {
    isEmptyRef.current = isEmpty
  })
  useEffect(() => {
    onBackgroundErrorRef.current = onBackgroundError
  })

  const run = useCallback(async () => {
    if (inFlightRef.current) return
    inFlightRef.current = true
    const hadData = dataRef.current !== null
    if (hadData) setRefreshing(true)
    else setStatus('loading')
    try {
      const result = await loadRef.current()
      if (!mountedRef.current) return
      dataRef.current = result
      setData(result)
      setError(null)
      setStatus(isEmptyRef.current?.(result) ? 'empty' : 'ready')
    } catch (err) {
      if (!mountedRef.current) return
      if (hadData) {
        // Keep the stale data on screen; the caller toasts the failure.
        onBackgroundErrorRef.current?.(err)
      } else {
        setError(err instanceof Error ? err : new Error('Something went wrong. Try again.'))
        setStatus('error')
      }
    } finally {
      inFlightRef.current = false
      if (mountedRef.current) setRefreshing(false)
    }
  }, [])

  const reload = useCallback(() => {
    void run()
  }, [run])

  // Load on entry and whenever the key changes (range / manual refresh).
  useEffect(() => {
    if (!enabled) return
    void run()
  }, [key, enabled, run])

  // Poll while visible; a tick is skipped while a request is in flight
  // (run guards) and while the tab is hidden. Returning to the tab
  // refetches immediately instead of waiting for the next tick.
  useEffect(() => {
    if (!enabled || !pollMs) return
    const tick = () => {
      if (document.visibilityState === 'visible') void run()
    }
    const id = window.setInterval(tick, pollMs)
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void run()
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [enabled, pollMs, run])

  return {
    status: enabled ? status : 'disabled',
    data,
    error,
    refreshing,
    capability,
    reload,
  }
}
