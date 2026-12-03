import { describe, it, expect, vi } from 'vitest'
import { act, renderHook, waitFor } from '@testing-library/react'
import { useAsync } from '../use-async'

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

describe('useAsync', () => {
  it('loads on mount and exposes the result', async () => {
    const { result } = renderHook(() => useAsync(async () => ['a']))
    expect(result.current.isLoading).toBe(true)
    await waitFor(() => expect(result.current.isLoading).toBe(false))
    expect(result.current.data).toEqual(['a'])
    expect(result.current.error).toBeNull()
  })

  it('reports a failure as an Error and keeps earlier data on a failed reload', async () => {
    const loader = vi.fn().mockResolvedValueOnce('first').mockRejectedValueOnce('boom')
    const { result } = renderHook(() => useAsync<string>(loader))
    await waitFor(() => expect(result.current.data).toBe('first'))

    await act(() => result.current.reload())
    expect(result.current.error?.message).toBe('boom')
    expect(result.current.data).toBe('first')
  })

  it('ignores a response that arrives after a newer request', async () => {
    const slow = deferred<string>()
    const fast = deferred<string>()
    const loader = vi.fn().mockReturnValueOnce(slow.promise).mockReturnValueOnce(fast.promise)
    const { result, rerender } = renderHook(({ id }) => useAsync<string>(loader, [id]), {
      initialProps: { id: 1 },
    })

    rerender({ id: 2 })
    await act(async () => {
      fast.resolve('second')
      await fast.promise
    })
    await act(async () => {
      slow.resolve('first')
      await slow.promise
    })

    expect(result.current.data).toBe('second')
    expect(result.current.isLoading).toBe(false)
  })
})
