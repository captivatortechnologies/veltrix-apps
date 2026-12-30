import * as React from 'react'
import { getHostUi, fallbackNote } from '../host'

// ---------------------------------------------------------------------------
// Tabs
// ---------------------------------------------------------------------------

export interface TabItem {
  key?: string
  label: string
  content: React.ReactNode
  disabled?: boolean
}

export interface TabsProps {
  tabs: TabItem[]
  defaultActiveIndex?: number
  activeIndex?: number
  onTabChange?: (index: number) => void
  children?: React.ReactNode
  className?: string
}

/**
 * Tabs — delegates to the platform's real (WAI-ARIA tabs pattern) Tabs at render time.
 *
 * @example
 * <Tabs tabs={[{ key: 'indexes', label: 'Indexes', content: <IndexesPanel /> }]} />
 */
export const Tabs: React.FC<TabsProps> = (props) => {
  const HostTabs = getHostUi<React.FC<TabsProps>>('Tabs')
  if (HostTabs) return <HostTabs {...props} />

  const { tabs, defaultActiveIndex = 0, activeIndex, onTabChange, children, className } = props
  const [internalIndex, setInternalIndex] = React.useState(defaultActiveIndex)
  const isControlled = activeIndex !== undefined
  const currentIndex = isControlled ? activeIndex : internalIndex
  const activeTab = tabs[currentIndex]

  const selectTab = (index: number) => {
    if (tabs[index]?.disabled) return
    if (!isControlled) setInternalIndex(index)
    onTabChange?.(index)
  }

  return (
    <div className={className} style={fallbackNote}>
      <div role="tablist" style={{ display: 'flex', gap: 4, flexWrap: 'wrap', borderBottom: '1px solid currentColor' }}>
        {tabs.map((tab, index) => (
          <button
            key={tab.key ?? index}
            type="button"
            role="tab"
            aria-selected={index === currentIndex}
            disabled={tab.disabled}
            onClick={() => selectTab(index)}
            style={{
              padding: '6px 12px',
              border: 'none',
              borderBottom: index === currentIndex ? '2px solid currentColor' : '2px solid transparent',
              color: 'inherit',
              background: 'transparent',
              cursor: tab.disabled ? 'not-allowed' : 'pointer',
              fontWeight: index === currentIndex ? 600 : 400,
              opacity: tab.disabled ? 0.5 : 1,
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" style={{ padding: 12 }}>
        {children || activeTab?.content}
      </div>
    </div>
  )
}
Tabs.displayName = 'Tabs'
