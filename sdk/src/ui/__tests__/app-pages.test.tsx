import React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { AppOverview, SetupGuide, type SetupGuideProps } from '../app-pages'

afterEach(() => vi.unstubAllGlobals())

const steps: SetupGuideProps['steps'] = [
  { title: 'Create a token', content: <p>In the vendor console.</p> },
  {
    title: 'Add a connection',
    content: <p>Store the token.</p>,
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  { title: 'Read the docs', content: <p>More detail.</p>, action: { label: 'Vendor docs', href: 'https://example.com' } },
]

describe('outside the platform', () => {
  it('AppOverview renders the app prose', () => {
    render(<AppOverview><p>Manages policy as code.</p></AppOverview>)
    expect(screen.getByText('Manages policy as code.')).toBeTruthy()
  })

  it('SetupGuide renders every step, linking only where a URL is known', () => {
    render(<SetupGuide steps={steps} intro={<p>Before you start.</p>} />)

    expect(screen.getByText('Before you start.')).toBeTruthy()
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'Create a token',
      'Add a connection',
      'Read the docs',
    ])
    expect(screen.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['https://example.com'])
  })
})

describe('inside the platform', () => {
  it('hands the props to the host implementations', () => {
    const HostOverview = vi.fn(({ children }: { children?: React.ReactNode }) => <section data-host="overview">{children}</section>)
    const HostGuide = vi.fn((props: SetupGuideProps) => <section data-host="guide">{props.steps.length} steps</section>)
    vi.stubGlobal('__VELTRIX_APP_RUNTIME__', { ui: { AppOverview: HostOverview, SetupGuide: HostGuide } })

    const { container } = render(
      <>
        <AppOverview><p>Prose</p></AppOverview>
        <SetupGuide steps={steps} />
      </>,
    )

    expect(container.querySelector('[data-host="overview"]')?.textContent).toBe('Prose')
    expect(container.querySelector('[data-host="guide"]')?.textContent).toBe('3 steps')
    expect(HostGuide.mock.calls[0][0].steps).toBe(steps)
  })
})
