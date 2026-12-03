import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an API key in Tines',
    content: (
      <>
        <p>
          In Tines, open your name / avatar in the top right and go to the tenant's API keys (Team
          Settings, or your personal API key page depending on your Tines plan) and create an{' '}
          <strong>API key</strong>. The key inherits the permissions of the user or team it was
          created under, so use one scoped to what this app should manage.
        </p>
        <p>
          Note your <strong>tenant domain</strong> too — e.g. <code>acme.tines.com</code> (Cloud) or
          your self-hosted domain. Every API call is per-tenant:{' '}
          <code>https://&lt;tenant-domain&gt;/api/v1/...</code>.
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
            <strong>Endpoint</strong> — your tenant domain (e.g. <code>acme.tines.com</code>)
          </li>
          <li>
            <strong>API token</strong> — the Tines API key
          </li>
        </ul>
        <p>
          The app sends the key as <code>Authorization: Bearer &lt;key&gt;</code> to your tenant's{' '}
          <code>/api/v1</code> base. Saving the connection also registers the Tines tenant as a deploy
          target (type <code>tines-tenant</code>).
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
        Author any of <strong>Teams</strong>, <strong>Folders</strong>, <strong>Tags</strong>,{' '}
        <strong>Global Resources</strong>, <strong>Credentials</strong>,{' '}
        <strong>Story Settings</strong> or <strong>Team Members</strong> in the Configuration Canvas
        and deploy through the pipeline. Story Settings reconciles the settings of a story that
        already exists in Tines — author its graph in the Tines Story editor first.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Tines — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
