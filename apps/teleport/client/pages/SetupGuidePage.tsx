import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an automation user in Teleport',
    content: (
      <>
        <p>
          Create a dedicated local Teleport user for this app (e.g. <code>veltrix-automation</code>)
          with a role granting the resources this app manages.
        </p>
        <p>
          Enroll a <strong>TOTP</strong> device for this user (WebAuthn cannot be satisfied
          headlessly) - <code>tctl users add</code> followed by a TOTP enrollment via <code>tsh</code>,
          or through the Web UI. Note the base32 TOTP seed at enrollment time; some flows only show
          it once.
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
            <strong>Endpoint</strong> - your Teleport Proxy address (e.g.{' '}
            <code>teleport.example.com:443</code>)
          </li>
          <li>
            <strong>Teleport Username</strong> - the automation user's Teleport username
          </li>
          <li>
            <strong>Password + TOTP Secret (JSON)</strong> - a JSON bundle pairing the password with
            the TOTP seed: <code>{'{"password": "...", "totpSecret": "<base32 seed>"}'}</code>
          </li>
        </ul>
        <p>
          On every request the app logs in via <code>POST /v1/webapi/sessions/web</code> (the same
          call the Teleport Web UI's own login form makes), computing the current TOTP code from the
          seed locally. Saving the connection also registers the Teleport cluster as a deploy target
          (type <code>teleport-cluster</code>).
        </p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Leaf clusters only: set the Cluster Name',
    content: (
      <p>
        For cluster-scoped configuration types (Machine ID Bots, Databases, Discovery Config), the app
        auto-detects the root cluster's name via <code>GET /v1/webapi/sites</code> - set the{' '}
        <strong>Cluster Name</strong> app setting only to target a specific leaf cluster.
      </p>
    ),
  },
  {
    title: 'Create and deploy a configuration',
    content: (
      <p>
        Author a configuration in the Configuration Canvas and deploy it through the pipeline. Note:
        editing a built-in preset role (<code>access</code>, <code>editor</code>,{' '}
        <code>auditor</code>) updates it in place.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Teleport - Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
