// ========================================================================
// Page primitives: the pieces an app page is laid out with, so an app does
// not hand-roll headings, property lists, code samples, links or status text.
// Like the rest of `/ui`, each delegates to the host's implementation
// (`runtime.ui.<Name>`) and falls back to plain accessible markup outside the
// platform.
//
// Requires a platform that provides these (2026-12 or later); an app adopting
// them must be released after the platform is.
// ========================================================================

import * as React from 'react'
import { getHostRuntime } from '../client'

function hostComponent<P>(name: string): React.ComponentType<P> | undefined {
  return getHostRuntime()?.ui?.[name] as React.ComponentType<P> | undefined
}

export interface PageHeaderProps {
  title: React.ReactNode
  description?: React.ReactNode
  /** Buttons shown beside the title. */
  actions?: React.ReactNode
}

/**
 * The heading of an app page. The platform owns the `<h1>` (the app's name),
 * so this is an `<h2>`; use `Section` for the blocks beneath it.
 *
 * @example
 * <PageHeader title="Reports" description="Sign-in activity." actions={<Button>Refresh</Button>} />
 */
export const PageHeader: React.FC<PageHeaderProps> = (props) => {
  const Host = hostComponent<PageHeaderProps>('PageHeader')
  if (Host) return <Host {...props} />
  return (
    <header>
      <h2>{props.title}</h2>
      {props.description ? <p>{props.description}</p> : null}
      {props.actions}
    </header>
  )
}

export interface SectionProps {
  title: React.ReactNode
  description?: React.ReactNode
  actions?: React.ReactNode
  children?: React.ReactNode
}

/** A titled block of a page (an `<h3>`), announced as a region named by its title. */
export const Section: React.FC<SectionProps> = (props) => {
  const Host = hostComponent<SectionProps>('Section')
  const headingId = React.useId()
  if (Host) return <Host {...props} />
  return (
    <section aria-labelledby={headingId}>
      <h3 id={headingId}>{props.title}</h3>
      {props.description ? <p>{props.description}</p> : null}
      {props.actions}
      {props.children}
    </section>
  )
}

export interface DescriptionListItem {
  label: React.ReactNode
  value: React.ReactNode
}

export interface DescriptionListProps {
  items: DescriptionListItem[]
  /** Columns on a wide screen; it is always one column on a phone. Defaults to 2. */
  columns?: 1 | 2 | 3
}

/** Label and value pairs, e.g. the properties of a record. An empty value shows as a dash. */
export const DescriptionList: React.FC<DescriptionListProps> = (props) => {
  const Host = hostComponent<DescriptionListProps>('DescriptionList')
  if (Host) return <Host {...props} />
  return (
    <dl>
      {props.items.map((item, index) => (
        <div key={index}>
          <dt>{item.label}</dt>
          <dd>{item.value === null || item.value === undefined || item.value === '' ? '—' : item.value}</dd>
        </div>
      ))}
    </dl>
  )
}

export interface CodeBlockProps {
  code: string
  /** Names the block for assistive technology and the copy button, e.g. "Install command". */
  label?: string
  /** Shows a copy button. Defaults to true. */
  copyable?: boolean
  /** Wraps long lines instead of scrolling sideways. */
  wrap?: boolean
}

/**
 * Preformatted text (a command, a snippet, JSON) with a copy button.
 *
 * @example
 * <CodeBlock label="Role policy" code={JSON.stringify(policy, null, 2)} />
 */
export const CodeBlock: React.FC<CodeBlockProps> = (props) => {
  const Host = hostComponent<CodeBlockProps>('CodeBlock')
  if (Host) return <Host {...props} />
  return (
    <pre aria-label={props.label} tabIndex={0}>
      <code>{props.code}</code>
    </pre>
  )
}

export interface AppLinkProps {
  /** One of the app's own pages, e.g. "/connections". Navigates without reloading. */
  page?: string
  /** A platform route ("/environments") or an external `https:` URL, which opens in a new tab. */
  href?: string
  children: React.ReactNode
  className?: string
}

/**
 * A link from an app page to another of its pages, a platform route or an
 * external site. Use it instead of `<a href>`, which reloads the platform.
 *
 * @example
 * <AppLink page="/connections">Add a connection</AppLink>
 */
export const AppLink: React.FC<AppLinkProps> = (props) => {
  const Host = hostComponent<AppLinkProps>('AppLink')
  if (Host) return <Host {...props} />
  if (props.href && /^(https?:|mailto:|\/)/i.test(props.href)) {
    return (
      <a href={props.href} className={props.className}>
        {props.children}
      </a>
    )
  }
  return <span className={props.className}>{props.children}</span>
}

export type StatusLineTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'loading'

export interface StatusLineProps {
  /** Defaults to "neutral". */
  tone?: StatusLineTone
  children: React.ReactNode
}

/**
 * One line reporting the state of something (a connection, a job, a check),
 * announced when it changes.
 *
 * @example
 * <StatusLine tone="danger">Connection refused by 10.0.0.4</StatusLine>
 */
export const StatusLine: React.FC<StatusLineProps> = (props) => {
  const Host = hostComponent<StatusLineProps>('StatusLine')
  if (Host) return <Host {...props} />
  return <p role="status">{props.children}</p>
}

export interface CanProps {
  /** One of the app's declared resources, or a platform resource with `platform`. */
  resource: string
  action: string
  /** Checks a platform resource (e.g. "credential") instead of one the app declares. */
  platform?: boolean
  /** Shown instead when the user lacks the permission. */
  fallback?: React.ReactNode
  children: React.ReactNode
}

/**
 * Renders its children only for a user who holds the permission, so a
 * read-only user is not offered buttons that will be refused. The platform
 * enforces the permission itself; this only keeps the page honest. Outside
 * the platform the children are always rendered.
 *
 * @example
 * <Can resource="policies" action="write" fallback={<p>You have read-only access.</p>}>
 *   <Button onClick={create}>New policy</Button>
 * </Can>
 */
export const Can: React.FC<CanProps> = (props) => {
  const Host = hostComponent<CanProps>('Can')
  if (Host) return <Host {...props} />
  return <>{props.children}</>
}
