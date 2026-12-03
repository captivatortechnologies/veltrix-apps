// ========================================================================
// Whole pages the platform provides to every app: the Overview and the Setup
// Guide. Like the rest of `/ui`, each delegates to the host's implementation
// (`runtime.ui.<Name>`), which knows the tenant's own state — environments,
// connections, configurations, deployments — that an app cannot read itself.
// Outside the platform they fall back to a plain rendering of what was passed.
//
// Requires a platform that provides these (2026-12 or later). On an older
// platform an app importing them fails to render the page, so an app adopting
// them must be released after the platform is.
// ========================================================================

import * as React from 'react'
import { getHostRuntime } from '../client'

function hostComponent<P>(name: string): React.ComponentType<P> | undefined {
  return getHostRuntime()?.ui?.[name] as React.ComponentType<P> | undefined
}

export interface AppOverviewProps {
  /** The app's own description of what it manages, as prose (`<p>` elements). */
  children?: React.ReactNode
}

/**
 * The app's Overview page. Inside the platform it shows the steps left before
 * a first deployment, the app's pipeline at a glance and its configuration
 * types as links; the app supplies only its description.
 *
 * @example
 * export default function OverviewPage() {
 *   return (
 *     <AppOverview>
 *       <p>Manages Example Cloud policy as code through its REST API.</p>
 *     </AppOverview>
 *   )
 * }
 */
export const AppOverview: React.FC<AppOverviewProps> = (props) => {
  const Host = hostComponent<AppOverviewProps>('AppOverview')
  if (Host) return <Host {...props} />
  return <div>{props.children}</div>
}

/** A milestone the platform can check for the tenant, to tick a step as done. */
export type SetupMilestone = 'environment' | 'connection' | 'configuration' | 'deployment'

export interface SetupGuideStep {
  /** Must be unique within the guide. */
  title: string
  content: React.ReactNode
  /**
   * Where the step is carried out: one of the app's own pages (`page`, e.g.
   * "/connections") or any URL (`href`). Use the page's nav label as `label`.
   */
  action?: { label: string; page?: string; href?: string }
  /** Shows the step as done once the tenant has reached this milestone. */
  completes?: SetupMilestone
}

export interface SetupGuideProps {
  steps: SetupGuideStep[]
  /** Shown above the steps. */
  intro?: React.ReactNode
  /** Reference material shown after the steps, e.g. troubleshooting (`<section>` with an `<h2>`). */
  children?: React.ReactNode
}

/**
 * The app's Setup Guide: numbered steps, all visible, each optionally linking
 * to the page where it is done. The platform adds the list of what the app
 * manages from its manifest — do not hard-code one.
 *
 * @example
 * <SetupGuide
 *   steps={[
 *     { title: 'Create an API token', content: <p>In Example Cloud, open Settings.</p> },
 *     {
 *       title: 'Add a connection',
 *       content: <p>Store the token and the API endpoint.</p>,
 *       action: { label: 'Open Connections', page: '/connections' },
 *       completes: 'connection',
 *     },
 *   ]}
 * />
 */
export const SetupGuide: React.FC<SetupGuideProps> = (props) => {
  const Host = hostComponent<SetupGuideProps>('SetupGuide')
  if (Host) return <Host {...props} />
  return (
    <div>
      {props.intro}
      <ol>
        {props.steps.map((step) => (
          <li key={step.title}>
            <h3>{step.title}</h3>
            {step.content}
            {step.action?.href ? <a href={step.action.href}>{step.action.label}</a> : null}
          </li>
        ))}
      </ol>
      {props.children}
    </div>
  )
}
