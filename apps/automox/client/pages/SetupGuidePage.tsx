import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Generate an API key in Automox',
    content: (
      <>
        <p>
          In the Automox Console, go to <strong>Settings &gt; API Keys</strong> and generate a new key.
          Copy the value — Automox shows it once.
        </p>
        <p>
          Find your numeric <strong>Organization ID</strong> in the console URL (
          <code>console.automox.com/console/organization/&lt;id&gt;/...</code>) or by calling{' '}
          <code>GET /orgs</code> with the new key. Almost every Automox endpoint this app uses requires
          the Organization ID as the <code>o</code> query parameter, so both values are needed.
        </p>
      </>
    ),
  },
  {
    title: 'Create an environment',
    content: (
      <p>
        Every connection and deployment belongs to an environment, such as Production. Create one if
        your organization has none yet.
      </p>
    ),
    action: { label: 'Open Environments', href: '/environments' },
    completes: 'environment',
  },
  {
    title: 'Add a connection',
    content: (
      <>
        <p>On the Connections page, add a connection with:</p>
        <ul>
          <li>
            <strong>Endpoint</strong> — <code>console.automox.com</code>. Automox uses a fixed API
            endpoint (<code>https://console.automox.com/api</code>).
          </li>
          <li>
            <strong>Organization ID</strong> — your numeric Automox Organization ID
          </li>
          <li>
            <strong>API key</strong> — the Automox API key
          </li>
        </ul>
        <p>
          The app authenticates every request with <code>Authorization: Bearer &lt;key&gt;</code>{' '}
          against the fixed endpoint <code>https://console.automox.com/api</code>, appending{' '}
          <code>?o=&lt;organization id&gt;</code> automatically. Saving a connection registers an{' '}
          <strong>automox-org</strong> deploy target automatically.
        </p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Create and deploy a configuration',
    content: (
      <>
        <p>
          Author a configuration in the Configuration Canvas and deploy it through the pipeline. An
          item's <strong>name</strong> is its identity — renaming it in the canvas updates the same
          Automox object in place rather than creating a duplicate.
        </p>
        <ul>
          <li>
            <strong>Policies</strong> — patch policies (schedule, patch rule, filters, notifications,
            device targeting).
          </li>
          <li>
            <strong>Worklets</strong> — Custom (Worklet) policies (evaluation/remediation scripts) and
            Required Software policies (package name/version/installer). Reconciled independently from
            Policies, so a Worklet can share a name with a patch Policy without either overwriting the
            other.
          </li>
          <li>
            <strong>Server Groups</strong> — device groups, patch scan cadence, and WSUS / OS update
            enforcement.
          </li>
        </ul>
      </>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Automox — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
