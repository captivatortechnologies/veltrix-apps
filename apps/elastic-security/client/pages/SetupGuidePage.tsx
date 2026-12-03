import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an API key in Kibana',
    content: (
      <>
        <p>
          In Kibana, go to <strong>Stack Management &gt; API keys</strong> and create a key. The key
          inherits privileges, so scope it to what this app manages.
        </p>
        <p>
          Copy the <strong>Base64</strong> (encoded <code>id:api_key</code>) value — that is what the
          app sends as <code>Authorization: ApiKey …</code>.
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
            <strong>Endpoint</strong> — the <strong>Kibana</strong> base URL (e.g.{' '}
            <code>https://my-deployment.kb.us-central1.gcp.cloud.es.io:9243</code>)
          </li>
          <li>
            <strong>API key</strong> — the Base64 <code>id:api_key</code> value. No username is needed.
          </li>
        </ul>
        <p>
          A username + password may be used instead for Basic auth. Saving the connection also
          registers the deployment as an <code>elastic-deployment</code> deploy target.
        </p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Set the Elasticsearch URL and Kibana space',
    content: (
      <p>
        Elastic Security config spans two endpoints: detection rules, exception lists and spaces go
        through Kibana (the connection's endpoint), while ILM policies and role mappings go through{' '}
        <strong>Elasticsearch</strong> — set the <strong>Elasticsearch URL</strong> app setting for
        those. Optionally set a Kibana <strong>space</strong> to scope space-aware config.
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

/** Elastic Security — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
