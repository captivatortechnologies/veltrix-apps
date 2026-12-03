import React from 'react'
import { Badge, SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const ACTION_CATEGORIES = ['General', 'Network', 'Policy', 'Packages', 'Companies', 'Accounts', 'Push notifications', 'Integrations']

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an API key in GravityZone',
    content: (
      <>
        <p>
          Sign in to the <strong>GravityZone Control Center</strong>, open the user menu, go to{' '}
          <strong>My Account &gt; API keys</strong>, and add a new key. Grant it every action category
          this app calls:
        </p>
        <div>
          {ACTION_CATEGORIES.map((c) => (
            <Badge key={c} variant="primary" size="sm">
              {c}
            </Badge>
          ))}
        </div>
        <p>
          GravityZone shows the key's value only once — copy it immediately. See Bitdefender's own{' '}
          <a href="https://www.bitdefender.com/business/support/en/77212-125277-public-api.html" target="_blank" rel="noreferrer">
            Public API
          </a>{' '}
          documentation for the exact steps.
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
            <strong>Endpoint</strong> — your Control Center API host:{' '}
            <code>cloud.gravityzone.bitdefender.com</code> for the default Cloud console, or your
            on-premises/regional Control Center's hostname
          </li>
          <li>
            <strong>API key</strong> — the GravityZone API key. There is no separate username.
          </li>
        </ul>
        <p>
          The app calls <code>https://&lt;host&gt;/api/v1.0/jsonrpc/&lt;service&gt;</code> (JSON-RPC 2.0,
          one endpoint per service). Every request authenticates with{' '}
          <code>Authorization: Basic base64(&quot;&lt;apiKey&gt;:&quot;)</code> — the key as the HTTP
          Basic username, with an empty password. There is no session or token exchange.
        </p>
        <p>
          Saving the connection also registers the Control Center as a <code>gravityzone-tenant</code>{' '}
          deploy target.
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
        Author a configuration in the Configuration Canvas, get it approved, and deploy it to an
        environment from the pipeline.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Bitdefender GravityZone — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return (
    <SetupGuide steps={STEPS}>
      <section>
        <h2>Per-type notes</h2>
        <p>
          <strong>Policy Module States</strong> only enables/disables an EXISTING policy's protection
          modules — GravityZone's Policies service has no create/update for a policy's full definition.
          Author the policy itself in the Control Center console first, then reference its Policy ID
          here.
        </p>
        <p>
          <strong>Network Groups</strong> reconcile by (groupName, parentId) — GravityZone has no rename
          API, so changing a group's name creates a new group rather than renaming the old one.
        </p>
        <p>
          <strong>Policy Assignments</strong> target endpoint ids you already know (from the GravityZone
          console or Network Inventory) — this app does not browse or discover endpoints itself.
        </p>
        <p>
          <strong>Push Event Settings</strong> is a singleton — declare it at most once per canvas.
        </p>
      </section>
    </SetupGuide>
  )
}
