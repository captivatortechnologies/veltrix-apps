import React from 'react'
import { Badge, SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const ROLES = ['Microsoft Sentinel Contributor']

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an app registration in Microsoft Entra ID',
    content: (
      <>
        <p>
          In Microsoft Entra ID, create an <strong>app registration</strong>. Then, in the Azure
          subscription that holds the workspace, grant its <strong>service principal</strong> this Azure
          role (scoped to the workspace <strong>resource group</strong>):
        </p>
        <div>
          {ROLES.map((r) => (
            <Badge key={r} variant="primary" size="sm">
              {r}
            </Badge>
          ))}
        </div>
        <p>
          Copy the app's <strong>Client ID</strong> and create a <strong>Client Secret</strong>. Sentinel
          is managed through <strong>Azure Resource Manager</strong> (not Microsoft Graph), so the token
          audience is <code>https://management.azure.com/.default</code>.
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
            <strong>Endpoint</strong> — the Azure Resource Manager host (e.g.{' '}
            <code>management.azure.com</code>)
          </li>
          <li>
            <strong>Client ID</strong> — the app registration's <strong>Client ID</strong>
          </li>
          <li>
            <strong>Client secret</strong> — a <strong>Client Secret</strong> of the app registration
          </li>
        </ul>
        <p>
          The app exchanges these for an ARM bearer token at{' '}
          <code>login.microsoftonline.com/&lt;tenant&gt;/oauth2/v2.0/token</code>. Saving the connection
          also registers the <strong>sentinel-workspace</strong> deploy target.
        </p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Set the workspace app settings',
    content: (
      <>
        <p>
          Set the app settings that address the workspace: <strong>Tenant ID</strong>,{' '}
          <strong>Subscription ID</strong>, <strong>Resource Group</strong>,{' '}
          <strong>Workspace Name</strong>, and <strong>Azure Cloud</strong>.
        </p>
        <p>
          US Gov High / DoD workspaces use the <code>management.usgovcloudapi.net</code> ARM endpoint and
          the <code>login.microsoftonline.us</code> authority automatically based on the Azure Cloud
          setting.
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

/** Microsoft Sentinel — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
