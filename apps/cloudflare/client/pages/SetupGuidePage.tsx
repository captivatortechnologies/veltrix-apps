import React from 'react'
import { Badge, SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const SCOPES = [
  'DNS Edit',
  'Zone WAF Edit',
  'Single Redirect Edit',
  'Transform Rules Edit',
  'Access: Apps & Policies',
  'Zero Trust Edit',
  'Account Filter Lists',
]

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an API token in Cloudflare',
    content: (
      <>
        <p>
          In the Cloudflare dashboard, go to <strong>My Profile &gt; API Tokens</strong> and create a{' '}
          <strong>scoped API token</strong>. Grant it the permissions for what this app manages:
        </p>
        <div>
          {SCOPES.map((scope) => (
            <Badge key={scope} variant="primary" size="sm">
              {scope}
            </Badge>
          ))}
        </div>
        <p>
          Prefer a scoped token over the Global API Key — it can be limited to specific zones,
          accounts, permissions and IPs, and can be rotated.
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
            <strong>Endpoint</strong> — the zone (apex) <strong>domain</strong> (e.g.{' '}
            <code>example.com</code>). The app resolves the <strong>zone id</strong> and its owning{' '}
            <strong>account id</strong> automatically via <code>GET /zones?name=…</code>.
          </li>
          <li>
            <strong>API token</strong> — the Cloudflare API token
          </li>
          <li>
            <strong>Account ID</strong> — the Cloudflare account id; it scopes the account's zone list
            and account-scoped types
          </li>
        </ul>
        <p>
          The app sends the token as <code>Authorization: Bearer …</code> to{' '}
          <code>https://api.cloudflare.com/client/v4</code>. Saving the connection also registers the
          zone as a <code>cloudflare-zone</code> deploy target.
        </p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Account-scoped types only: set the Account ID',
    content: (
      <p>
        For account-scoped types (Access, Gateway, Lists) with no zone registered, set the{' '}
        <strong>Account ID</strong> app setting.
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

/** Cloudflare — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
