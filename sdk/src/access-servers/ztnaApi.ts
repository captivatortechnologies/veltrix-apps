import { authFetch } from '../client'

export const ZTNA_DEVICES_API = '/api/ztna/devices'
const ZTNA_ENROLL_API = '/api/ztna/enroll'

export interface ZtnaEnrollResult {
  enrollmentId: string
  authKey: string
  installCommands: string
}

/** The platform's error text for a non-2xx response, else the raw body, else the status. */
export async function responseError(res: Response): Promise<Error> {
  const text = await res.text().catch(() => '')
  if (!text) return new Error(`HTTP ${res.status}`)
  try {
    const body = JSON.parse(text) as { error?: string; message?: string }
    return new Error(body?.error ?? body?.message ?? text)
  } catch {
    return new Error(text)
  }
}

/** Mints a one-time enrollment key and the commands that join a server to the managed tailnet. */
export async function enrollDevice(label: string): Promise<ZtnaEnrollResult> {
  const res = await authFetch(ZTNA_ENROLL_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ label }),
  })
  if (!res.ok) throw await responseError(res)
  return (await res.json()) as ZtnaEnrollResult
}
