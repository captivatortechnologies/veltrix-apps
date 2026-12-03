import React from 'react'
import { Badge, SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const PERMISSIONS = [
  'Ti.ReadWrite.All (WindowsDefenderATP)',
  'Machine.ReadWrite.All (WindowsDefenderATP)',
  'Library.Manage (WindowsDefenderATP)',
  'CustomDetection.ReadWrite.All (Graph — preview)',
]

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an app registration in Microsoft Entra ID',
    content: (
      <>
        <p>
          In Microsoft Entra ID, create an <strong>app registration</strong> and add these{' '}
          <strong>application</strong> permissions (with admin consent):
        </p>
        <div>
          {PERMISSIONS.map((p) => (
            <Badge key={p} variant="primary" size="sm">
              {p}
            </Badge>
          ))}
        </div>
        <p>
          Add these under <strong>APIs my organization uses → WindowsDefenderATP</strong> (plus the
          Graph permission separately). Grant only what the config types you plan to use need:{' '}
          <code>Ti.ReadWrite.All</code> for indicators, <code>Machine.ReadWrite.All</code> for machine
          tags / device values / scan definitions, <code>Library.Manage</code> for the Live Response
          library, and the Graph permission only for the (preview) custom detection rules.
        </p>
        <p>
          Note the app's <strong>Client ID</strong> and create a <strong>Client Secret</strong>.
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
            <strong>Endpoint</strong> — your Defender API host — <code>api.security.microsoft.com</code>{' '}
            (commercial) or a geo/gov variant
          </li>
          <li>
            <strong>Client ID</strong> — the app's <strong>Client ID</strong>
          </li>
          <li>
            <strong>Client secret</strong> — a <strong>Client Secret</strong>
          </li>
        </ul>
        <p>
          The app exchanges these for a bearer token at{' '}
          <code>login.microsoftonline.com/&lt;tenant&gt;/oauth2/v2.0/token</code>. Saving the connection
          also registers the tenant as an <code>mde-tenant</code> deploy target.
        </p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Set the Tenant ID and Azure Cloud',
    content: (
      <p>
        Set the <strong>Tenant ID</strong> app setting (your Entra directory GUID) and the{' '}
        <strong>Azure Cloud</strong> setting. Custom detection rules (Graph) are available only in the
        commercial cloud.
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

/** Microsoft Defender for Endpoint — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
