import { useCallback, useEffect, useState } from 'react'
import { authFetch } from '../client'
import { ZTNA_DEVICES_API, responseError } from './ztnaApi'
import type { ZtnaDeviceSummary } from './types'

const SERVICE_UNAVAILABLE = 503

export interface ZtnaDevicesState {
  /** Null until the first successful read; the last known list after that. */
  devices: ZtnaDeviceSummary[] | null
  /** Set when the platform answered 503 (ZTNA is not configured). Polling is stopped while set. */
  unavailableReason: string | null
  /** The latest read's failure, cleared by the next success. Polling continues. */
  error: string | null
  /** Reads now and restarts polling, including after a 503 stopped it. */
  refresh: () => void
}

/**
 * Live device status of the platform-managed tailnet, re-read on an interval.
 * A 503 means ZTNA is not configured, which no amount of retrying fixes, so
 * polling stops until `refresh` is called.
 */
export function useZtnaDevices(pollIntervalMs = 30000): ZtnaDevicesState {
  const [devices, setDevices] = useState<ZtnaDeviceSummary[] | null>(null)
  const [unavailableReason, setUnavailableReason] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [run, setRun] = useState(0)

  useEffect(() => {
    let active = true
    let timer: number | undefined

    const stop = () => {
      if (timer !== undefined) window.clearInterval(timer)
      timer = undefined
    }

    const read = async () => {
      try {
        const res = await authFetch(ZTNA_DEVICES_API)
        if (!res.ok) {
          if (res.status === SERVICE_UNAVAILABLE) stop()
          const { message } = await responseError(res)
          if (!active) return
          if (res.status === SERVICE_UNAVAILABLE) setUnavailableReason(message)
          else setError(message)
          return
        }
        const data = (await res.json()) as unknown
        if (!active) return
        setDevices(Array.isArray(data) ? (data as ZtnaDeviceSummary[]) : [])
        setError(null)
      } catch (caught) {
        if (active) setError(caught instanceof Error ? caught.message : String(caught))
      }
    }

    timer = window.setInterval(() => void read(), pollIntervalMs)
    void read()
    return () => {
      active = false
      stop()
    }
  }, [run, pollIntervalMs])

  const refresh = useCallback(() => {
    setUnavailableReason(null)
    setError(null)
    setRun((count) => count + 1)
  }, [])

  return { devices, unavailableReason, error, refresh }
}
