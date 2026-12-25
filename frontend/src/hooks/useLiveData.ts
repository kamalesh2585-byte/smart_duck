import { useCallback, useEffect, useRef, useState } from 'react'
import { useRealtime } from '../context/RealtimeContext'
import { ApiError } from '../lib/api'

export interface LiveDataResult<T> {
  data: T | null
  loading: boolean
  error: string | null
  refresh: () => Promise<void>
}

export function useLiveData<T>(fetcher: () => Promise<T>, deps: unknown[] = []): LiveDataResult<T> {
  const { revision } = useRealtime()
  const fetchRef = useRef(fetcher)
  fetchRef.current = fetcher
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const active = useRef(true)

  const load = useCallback(async () => {
    try {
      const result = await fetchRef.current()
      if (!active.current) return
      setData(result)
      setError(null)
    } catch (err) {
      if (!active.current) return
      setError(err instanceof ApiError ? err.message : 'Unable to load data')
    } finally {
      if (active.current) setLoading(false)
    }
  }, [])

  useEffect(() => {
    active.current = true
    void load()
    return () => {
      active.current = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load, revision, ...deps])

  return { data, loading, error, refresh: load }
}
