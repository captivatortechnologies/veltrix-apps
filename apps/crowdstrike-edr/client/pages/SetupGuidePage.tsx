import React from 'react'
import { Badge, SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const SCOPES = ['Host groups', 'Prevention policies', 'IOC Management']
const REGIONS = ['us-1', 'us-2', 'eu-1', 'us-gov-1', 'us-gov-2']

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an API client in CrowdStrike Falcon',
    content: (
      <>
        <p>
          In the Falcon console (requires the <em>Falcon Administrator</em> role), go to{' '}
          <strong>Support and resources &gt; Resources and tools &gt; API clients and keys</strong>{' '}
          and create an API client with these scopes (Read &amp; Write):
        </p>
        <div>
          {SCOPES.map((scope) => (
            <Badge key={scope} variant="primary" size="sm">
              {scope}
            </Badge>
          ))}
        </div>
        <p>Copy the client secret immediately — it is shown only once.</p>
      </>
    ),
    action: { label: 'Open Falcon API clients', href: 'https://falcon.crowdstrike.com/api-clients-and-keys' },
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
            <strong>Endpoint</strong> — your Falcon cloud region — or the API hostname (e.g.{' '}
            <code>api.us-2.crowdstrike.com</code>). Commercial clouds are auto-discovered if unsure;
            GovCloud tenants must set the region explicitly.
          </li>
          <li>
            <strong>Client ID</strong> — the API client ID
          </li>
          <li>
            <strong>Client secret</strong> — the API client secret
          </li>
        </ul>
        <div>
          {REGIONS.map((region) => (
            <Badge key={region} variant="secondary" size="sm">
              {region}
            </Badge>
          ))}
        </div>
        <p>
          Saving the connection also registers the tenant as a <code>falcon-tenant</code> deploy target.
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
        Create a configuration in the Configuration Canvas (host groups, prevention policies, or
        custom IOCs) and run it through the pipeline. Validation, health checks, drift detection, and
        rollback are handled per configuration type.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** CrowdStrike Falcon — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
