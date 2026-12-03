import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Generate an API key in JumpCloud',
    content: (
      <>
        <p>
          In the JumpCloud Admin Portal, click your account name and select <strong>My API Key</strong>,
          then generate a key if you have not already. The key inherits the permissions of the admin who
          owns it, so use an admin scoped to what this app manages (User Groups).
        </p>
        <p>Copy the key value — JumpCloud shows it once.</p>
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
            <strong>Endpoint</strong> — JumpCloud uses the fixed endpoint{' '}
            <code>https://console.jumpcloud.com/api</code>
          </li>
          <li>
            <strong>API key</strong> — the JumpCloud API key
          </li>
          <li>
            <strong>Org ID</strong> (optional, entered in the <strong>Username</strong> field) — only for
            multi-tenant (MTP) admins managing several organizations; sent as the <code>x-org-id</code>{' '}
            header. Single-tenant admins leave it blank.
          </li>
        </ul>
        <p>
          The app authenticates every request with <code>x-api-key: &lt;key&gt;</code>. Saving a
          connection registers a <strong>jumpcloud-org</strong> deploy target automatically.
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
        Author a <strong>User Groups</strong> configuration in the Configuration Canvas and deploy it
        through the pipeline. A group's <strong>name</strong> is its identity — renaming a group in the
        canvas updates the same JumpCloud group in place rather than creating a duplicate.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** JumpCloud — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
