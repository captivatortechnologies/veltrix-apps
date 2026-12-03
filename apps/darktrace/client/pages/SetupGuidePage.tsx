import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Generate a DSA token pair in Darktrace',
    content: (
      <p>
        In Darktrace, go to <strong>Admin → System Config → API Tokens</strong> and generate a token
        pair. Darktrace's DSA auth uses <strong>two</strong> tokens: a <strong>public token</strong>{' '}
        (sent in the clear) and a <strong>private token</strong> (the HMAC secret — shown once, at
        creation).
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
            <strong>Endpoint</strong> — your Darktrace master (its HTTPS address on 443)
          </li>
          <li>
            <strong>Public token</strong> — the public token of the pair
          </li>
          <li>
            <strong>Private token</strong> — the private token of the pair
          </li>
        </ul>
        <p>
          Every request is signed <code>HMAC-SHA1</code> over the request path — no token is ever sent
          unsigned. Use <strong>Test</strong> to verify Darktrace is reachable and the pair signs
          correctly (GET <code>/intelfeed?sources=true</code>). Saving the connection also registers the
          Darktrace instance as a deploy target.
        </p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Create and deploy a configuration',
    content: (
      <p>
        Open the <strong>Configuration Canvas</strong>, pick the Darktrace{' '}
        <strong>Watched Domains</strong> configuration type, author your entries (domain / IP /
        hostname, source list, description, expiry, hostname &amp; Antigena flags), and deploy through
        the pipeline. Deploy adds new entries idempotently; rollback removes exactly what it added;
        drift detection flags entries removed out-of-band.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Darktrace — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
