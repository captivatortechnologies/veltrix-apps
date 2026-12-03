import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an administrator on the Check Point Management Server',
    content: (
      <>
        <p>
          Create an administrator on the Management Server with permission to manage network objects (a
          custom permission profile, or Read/Write All), then choose ONE of:
        </p>
        <ul>
          <li>
            <strong>Username + password</strong> → the administrator's own username and password
          </li>
          <li>
            <strong>API key</strong> → in SmartConsole, Object Explorer &gt; New &gt; API Key (or{' '}
            <code>mgmt_cli add api-key</code>)
          </li>
        </ul>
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
            <strong>Endpoint</strong> — the Security Management Server hostname, the same address you
            point SmartConsole at (e.g. <code>mgmt.example.com</code>)
          </li>
          <li>
            <strong>Username</strong> and <strong>Password</strong> — the administrator's username and
            password, if you chose username + password
          </li>
          <li>
            <strong>API key</strong> (the API token) — the API key, if you chose an API key
          </li>
        </ul>
        <p>
          An API key, when present, is used instead of username/password. Saving the connection also
          registers the Management Server as a <code>checkpoint-management</code> deploy target.
        </p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Set TLS verification and the domain',
    content: (
      <>
        <p>
          If the server presents a self-signed certificate (the default for an on-prem Security
          Management Server), leave <strong>Verify TLS certificate</strong> off in the app settings.
          Turn it on once a trusted CA-signed certificate is installed.
        </p>
        <p>
          On a Multi-Domain Security Management server, set the <strong>Domain</strong> setting to the
          Domain Management Server / CMA name to manage. Leave it blank for a standalone server.
        </p>
      </>
    ),
  },
  {
    title: 'Create and deploy a configuration',
    content: (
      <p>
        Author a configuration in the Configuration Canvas, get it approved, and deploy it to an
        environment from the pipeline.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Check Point — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return (
    <SetupGuide steps={STEPS}>
      <section>
        <h2>Sessions &amp; publishing</h2>
        <p>
          Every deploy opens its own Management API session: it logs in, applies every declared change,
          then calls <code>publish</code> to commit them together. If anything fails partway, the whole
          session is <code>discard</code>ed instead — a failed deploy never leaves a half-applied change
          published.
        </p>
        <p>
          Publishing here does <strong>not</strong> install a security policy on any gateway — it only
          commits the object changes to the management database, exactly like clicking Publish in
          SmartConsole.
        </p>
      </section>
    </SetupGuide>
  )
}
