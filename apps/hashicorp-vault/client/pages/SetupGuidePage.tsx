import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create a token in Vault',
    content: (
      <>
        <p>
          Create a Vault token with a policy that grants <code>sudo</code> on the <code>sys/</code> paths
          this app manages.
        </p>
        <p>
          Concretely, the token's policy needs <code>create</code>/<code>update</code>/
          <code>delete</code> plus <code>sudo</code> on <code>sys/policies/acl/*</code>,{' '}
          <code>sys/auth/*</code>, <code>sys/mounts/*</code> and <code>sys/audit/*</code>. Prefer a
          periodic or renewable token scoped to exactly these paths — not a root token.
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
            <strong>Endpoint</strong> — the Vault URL (e.g. <code>https://vault.example.com:8200</code>)
          </li>
          <li>
            <strong>Token</strong> — the Vault token. No username is needed.
          </li>
        </ul>
        <p>
          Every request is sent with <code>X-Vault-Token</code>. Saving the connection also registers the{' '}
          <strong>vault-cluster</strong> deploy target.
        </p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Vault Enterprise or HCP only: set the namespace',
    content: (
      <p>
        For Vault Enterprise or HCP, set the namespace in the app settings (sent as{' '}
        <code>X-Vault-Namespace</code>).
      </p>
    ),
  },
  {
    title: 'Create and deploy a configuration',
    content: (
      <p>
        Author a configuration in the Configuration Canvas and deploy it through the pipeline. Two
        cautions Vault imposes: disabling a secret engine or auth method{' '}
        <strong>destroys its data/leases</strong>, and an audit device pointed at an unreachable target
        can <strong>block Vault</strong> — so rollbacks that delete a mount, and audit changes, ask for
        confirmation.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** HashiCorp Vault — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
