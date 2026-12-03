import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Enable ERS in Cisco ISE',
    content: (
      <>
        <p>
          On the ISE PAN/admin node, go to{' '}
          <strong>
            Administration &gt; System &gt; Settings &gt; API Settings &gt; ERS Settings
          </strong>{' '}
          and enable <strong>&quot;ERS (Read/Write)&quot;</strong>.
        </p>
        <p>
          ERS runs on its own fixed HTTPS port, <code>9060</code>, which is closed until enabled — a
          request against it will simply time out rather than return an error until this step is done.
        </p>
      </>
    ),
  },
  {
    title: 'Create an ERS administrator in Cisco ISE',
    content: (
      <p>
        Create (or reuse) an ISE administrator whose admin group includes <strong>ERS-Admin</strong>{' '}
        (read/write — required to deploy) or <strong>ERS-Operator</strong> (read-only — sufficient for
        drift detection only).
      </p>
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
            <strong>Endpoint</strong> — the PAN/admin node's hostname and ERS port, e.g.{' '}
            <code>ise-pan.example.com:9060</code>
          </li>
          <li>
            <strong>ERS username</strong> — the ISE administrator username
          </li>
          <li>
            <strong>Password</strong> — that administrator's password
          </li>
        </ul>
        <p>
          ERS authenticates with plain HTTP Basic on every request — there is no separate API token.
          Saving the connection also creates the <code>cisco-ise</code> deploy target used by the
          pipeline.
        </p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Check the Verify TLS certificate setting',
    content: (
      <p>
        ISE ships a <strong>self-signed certificate</strong> on the ERS port by default — TLS
        verification is off unless you turn on the app's{' '}
        <strong>&quot;Verify TLS certificate&quot;</strong> setting (do so once a CA-signed certificate
        is installed).
      </p>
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

/** Cisco ISE — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return (
    <SetupGuide steps={STEPS}>
      <section>
        <h2>ERS and OpenAPI</h2>
        <p>
          ISE also has a newer <strong>OpenAPI</strong> surface (<code>/api/v1/...</code>) for a few
          domains (network-access policy sets, some administrative actions). This app manages{' '}
          <em>everything</em> over ERS instead — every config type this app manages turned out to have a
          stable ERS resource, and OpenAPI's own policy-set/authorization-rule domain is an ordered,
          hierarchical structure this app's flat item-list model doesn't fit. See the README&apos;s{' '}
          <strong>Coverage</strong> section for the full picture.
        </p>
      </section>
    </SetupGuide>
  )
}
