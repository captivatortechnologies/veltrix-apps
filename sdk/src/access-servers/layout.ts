import type { CSSProperties } from 'react'

// The SDK has no stack or grid component, so the few arrangements these
// modules need are named once here instead of being repeated inline.

export const STACK: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 16 }

export const ROW: CSSProperties = { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }

export const TOOLBAR: CSSProperties = { ...ROW, gap: 12, justifyContent: 'space-between' }

export const INLINE: CSSProperties = { ...ROW, flexWrap: 'nowrap' }

export const TAGS: CSSProperties = { ...ROW, gap: 4 }

export const ROW_END: CSSProperties = { ...INLINE, justifyContent: 'flex-end' }

export function columns(template: string): CSSProperties {
  return { display: 'grid', gridTemplateColumns: template, gap: 12 }
}
