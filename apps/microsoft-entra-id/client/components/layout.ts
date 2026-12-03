import type React from 'react'

// Layout only: the SDK has no stack primitive for spacing form fields.
export const FORM_STACK: React.CSSProperties = { display: 'grid', gap: 16, maxWidth: 640 }
export const PAGE_STACK: React.CSSProperties = { display: 'grid', gap: 24, minWidth: 0 }
