import type * as React from 'react'
import { getHostRuntime } from '../client'

/** Read one named component off the host's `runtime.ui` bag, or undefined. */
export function getHostUi<T>(name: string): T | undefined {
  return getHostRuntime()?.ui?.[name] as T | undefined
}

export const fallbackNote: React.CSSProperties = { fontFamily: 'inherit' }
