import React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { AppLink, Can, CodeBlock, DescriptionList, PageHeader, Section, StatusLine } from '../primitives'

afterEach(() => vi.unstubAllGlobals())

describe('outside the platform', () => {
  it('lays out a page with plain accessible markup', () => {
    render(
      <>
        <PageHeader title="Reports" description="Sign-in activity." />
        <Section title="Risky users">
          <DescriptionList items={[{ label: 'Tenant', value: 'contoso' }, { label: 'Region', value: '' }]} />
          <CodeBlock code="npm install" label="Install command" />
          <StatusLine tone="danger">Connection refused</StatusLine>
        </Section>
      </>,
    )

    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Reports')
    expect(screen.getByRole('region', { name: 'Risky users' })).toBeTruthy()
    expect(screen.getByText('contoso').tagName).toBe('DD')
    expect(screen.getByText('—')).toBeTruthy()
    expect(screen.getByLabelText('Install command').textContent).toBe('npm install')
    expect(screen.getByRole('status').textContent).toBe('Connection refused')
  })

  it('AppLink links only where the URL is known and safe', () => {
    render(
      <>
        <AppLink page="/connections">Connections</AppLink>
        <AppLink href="https://example.com">Docs</AppLink>
        <AppLink href="javascript:alert(1)">Bad</AppLink>
      </>,
    )
    expect(screen.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['https://example.com'])
  })

  it('Can renders its children, since nothing can be checked', () => {
    render(
      <Can resource="policies" action="write" fallback={<p>Read-only</p>}>
        <button>New policy</button>
      </Can>,
    )
    expect(screen.getByRole('button', { name: 'New policy' })).toBeTruthy()
  })
})

describe('inside the platform', () => {
  it('hands the props to the host implementations', () => {
    const names = ['PageHeader', 'Section', 'DescriptionList', 'CodeBlock', 'AppLink', 'StatusLine', 'Can'] as const
    const ui = Object.fromEntries(names.map((name) => [name, vi.fn((_props: Record<string, unknown>) => <div data-host={name} />)]))
    vi.stubGlobal('__VELTRIX_APP_RUNTIME__', { ui })

    const { container } = render(
      <>
        <PageHeader title="Reports" />
        <Section title="Risky users" />
        <DescriptionList items={[]} columns={3} />
        <CodeBlock code="x" wrap />
        <AppLink page="/connections">Connections</AppLink>
        <StatusLine tone="success">Connected</StatusLine>
        <Can resource="policies" action="write">
          <button>New policy</button>
        </Can>
      </>,
    )

    expect([...container.querySelectorAll('[data-host]')].map((el) => el.getAttribute('data-host'))).toEqual([...names])
    expect(ui.DescriptionList.mock.calls[0][0]).toMatchObject({ columns: 3 })
    expect(ui.AppLink.mock.calls[0][0]).toMatchObject({ page: '/connections' })
    expect(ui.Can.mock.calls[0][0]).toMatchObject({ resource: 'policies', action: 'write' })
  })
})
