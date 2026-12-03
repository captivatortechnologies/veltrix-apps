import React from 'react'
import { Badge, SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const REQUIRED_SCOPES = ['idn:transform:manage', 'idn:transform:read']

const STEPS: SetupGuideStep[] = [
  {
    title: 'Find your SailPoint ISC org name',
    content: (
      <p>
        Find your ISC <strong>org name</strong> — the subdomain of your tenant. The API is reached at{' '}
        <code>https://&#123;org&#125;.api.identitynow.com</code>. If your admin console is{' '}
        <code>acme.identitynow.com</code>, your org name is <strong>acme</strong>.
      </p>
    ),
  },
  {
    title: 'Create a Personal Access Token in SailPoint ISC',
    content: (
      <>
        <p>
          Signed in as an <strong>ORG_ADMIN</strong> user, go to{' '}
          <strong>Preferences &gt; Personal Access Tokens</strong> and create a new token with these
          scopes:
        </p>
        <div>
          {REQUIRED_SCOPES.map((scope) => (
            <Badge key={scope} variant="primary" size="sm">
              {scope}
            </Badge>
          ))}
        </div>
        <p>
          ISC shows the <strong>Client ID</strong> and <strong>Client Secret</strong> once — copy both.
          (A standalone API-management OAuth client with the same scopes works too.)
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
            <strong>Endpoint</strong> — informational only: the ISC API host (e.g.{' '}
            <code>https://acme.api.identitynow.com</code>); the tenant the app calls is set in the
            app's <strong>Tenant</strong> setting
          </li>
          <li>
            <strong>Client ID</strong> — the Client ID
          </li>
          <li>
            <strong>Client secret</strong> — the Client Secret
          </li>
        </ul>
        <p>
          The app exchanges these for a bearer token via OAuth2 client credentials
          (<code>POST /oauth/token</code>) and caches it until just before expiry. Saving the
          connection also registers the <code>sailpoint-tenant</code> deploy target.
        </p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Set the tenant',
    content: (
      <p>
        Set your org name as the app's <strong>Tenant</strong> setting (or provide a full{' '}
        <strong>API URL</strong> override for non-standard hosts). Then use <strong>Test</strong> on
        the connection to verify the token exchange and ISC access.
      </p>
    ),
  },
  {
    title: 'Create and deploy a configuration',
    content: (
      <p>
        Author a configuration in the Configuration Canvas and deploy it through the pipeline.
        Transform <strong>names</strong> and <strong>types</strong> are immutable in ISC, so the app
        matches transforms by name and protects built-in (internal) transforms — a same-name transform
        with a different type is never silently replaced.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** SailPoint — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
