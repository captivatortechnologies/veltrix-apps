import type React from 'react'

// Layout only: the SDK has no stack or grid primitive. Colour, borders and
// typography come from SDK components.
const TILE_MIN = 200
const TILE_GAP = 12
const FOUR_ACROSS = TILE_MIN * 4 + TILE_GAP * 3

export const PAGE: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 16, padding: 24 }
export const STACK: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 16 }
export const ROW: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }
export const TOOLBAR: React.CSSProperties = { ...ROW, justifyContent: 'space-between' }
/**
 * Four equal-height tiles that sit four, two or one across. Below the width
 * that fits four, the minimum track becomes half the row, so a row never ends
 * with a single orphan tile.
 */
export const QUAD_GRID: React.CSSProperties = {
  display: 'grid',
  gap: TILE_GAP,
  gridAutoRows: '1fr',
  gridTemplateColumns: `repeat(auto-fit, minmax(max(${TILE_MIN}px, min(50% - ${TILE_GAP / 2}px, (${FOUR_ACROSS}px - 100%) * 99999)), 1fr))`,
  listStyle: 'none',
  margin: 0,
  padding: 0,
}
export const TILE: React.CSSProperties = { display: 'flex', minWidth: 0 }
export const TILE_BODY: React.CSSProperties = { flex: 1, minWidth: 0 }
export const MUTED: React.CSSProperties = { fontSize: 13, color: 'rgb(var(--color-content-secondary-rgb, var(--color-content-secondary)))' }
export const MONO: React.CSSProperties = { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 12 }
export const MONO_MUTED: React.CSSProperties = { ...MONO, ...MUTED }
