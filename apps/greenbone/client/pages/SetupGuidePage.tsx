import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Choose a GMP account in Greenbone',
    content: (
      <p>
        In Greenbone, use (or create) a user with permission to manage targets. Greenbone speaks the
        <strong> Greenbone Management Protocol (GMP)</strong> — XML over a TLS socket — and authenticates
        with that user's <strong>username and password</strong> (the same credentials as the web UI).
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
            <strong>Endpoint</strong> — your gvmd host (e.g. <code>gvmd.example.com</code>). GMP is spoken
            over TLS on port <strong>9390</strong> by default (configurable in this app's settings).
          </li>
          <li>
            <strong>Username</strong> — the GMP username
          </li>
          <li>
            <strong>Password</strong> — that user's password
          </li>
        </ul>
        <p>
          Use <strong>Test</strong> to open the socket, authenticate, and read the GMP version. Saving the
          connection also registers the Greenbone manager as a deploy target.
        </p>
        <p>
          Note: gvmd commonly ships a self-signed certificate, so TLS verification is off by default. Newer
          Greenbone OS releases prefer an SSH-tunnelled socket over the plain TLS listener — verify the
          transport your appliance exposes.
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
        Open the <strong>Configuration Canvas</strong>, pick the Greenbone <strong>Scan Targets</strong>{' '}
        configuration type, author your targets (name, hosts, optional excludes, port list), and deploy
        through the pipeline. Targets upsert by name; drift detection and rollback are handled per type.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Greenbone — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
