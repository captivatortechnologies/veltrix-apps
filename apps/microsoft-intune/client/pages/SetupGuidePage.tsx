import React from 'react'
import { Badge, SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const PERMISSIONS = ['DeviceManagementConfiguration.ReadWrite.All']

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an app registration in Microsoft Entra ID',
    content: (
      <>
        <p>
          In Microsoft Entra ID, create an <strong>app registration</strong> and add this Microsoft
          Graph <strong>application</strong> permission (with admin consent):
        </p>
        <div>
          {PERMISSIONS.map((p) => (
            <Badge key={p} variant="primary" size="sm">
              {p}
            </Badge>
          ))}
        </div>
        <p>
          Copy the app's <strong>Client ID</strong> and create a <strong>Client Secret</strong>. The
          tenant also needs an <strong>Intune license</strong>. Endpoint-security policies use the Graph{' '}
          <strong>beta</strong> API (<code>/deviceManagement/configurationPolicies</code>).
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
            <strong>Endpoint</strong> — the Microsoft Graph host (e.g. <code>graph.microsoft.com</code>)
          </li>
          <li>
            <strong>Client ID</strong> — the app registration's <strong>Client ID</strong>
          </li>
          <li>
            <strong>Client secret</strong> — a <strong>Client Secret</strong> of the app registration
          </li>
        </ul>
        <p>
          The app exchanges these for a Graph bearer token at{' '}
          <code>login.microsoftonline.com/&lt;tenant&gt;/oauth2/v2.0/token</code>. Saving the connection
          also registers the <strong>intune-tenant</strong> deploy target.
        </p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Set the Tenant ID and Azure Cloud',
    content: (
      <>
        <p>
          Set the <strong>Tenant ID</strong> app setting (your Entra directory GUID) and the{' '}
          <strong>Azure Cloud</strong> setting (commercial or a US Gov cloud).
        </p>
        <p>
          US Gov High / DoD tenants use the <code>graph.microsoft.us</code> endpoint automatically
          based on the Azure Cloud setting.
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

/** Microsoft Intune — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
