import { useCallback, useEffect, useRef, useState, type DependencyList } from 'react'

export interface AsyncState<T> {
  data: T | null
  error: Error | null
  isLoading: boolean
  /** Runs the loader again, keeping the current data on screen meanwhile. */
  reload: () => Promise<void>
}

/**
 * Loads data when the component mounts and whenever `deps` change. A response
 * that arrives after a newer request started, or after unmount, is ignored.
 *
 * @example
 * ```tsx
 * const { data, error, isLoading, reload } = useAsync(() => listReports(appId), [appId])
 * ```
 */
export function useAsync<T>(loader: () => Promise<T>, deps: DependencyList = []): AsyncState<T> {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<Error | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const latest = useRef(0)
  const loaderRef = useRef(loader)
  loaderRef.current = loader

  const reload = useCallback(async () => {
    const request = ++latest.current
    setIsLoading(true)
    try {
      const result = await loaderRef.current()
      if (request !== latest.current) return
      setData(result)
      setError(null)
    } catch (caught) {
      if (request !== latest.current) return
      setError(caught instanceof Error ? caught : new Error(String(caught)))
    } finally {
      if (request === latest.current) setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    const counter = latest
    void reload()
    return () => {
      counter.current++
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  return { data, error, isLoading, reload }
}
