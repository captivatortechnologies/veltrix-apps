import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Generate an api-client config on the Velociraptor server',
    content: (
      <>
        <p>
          Velociraptor's programmatic API is <strong>gRPC over mutual TLS</strong>. Generate an api-client
          config on the Velociraptor server:
        </p>
        <pre>
          <code>velociraptor --config server.config.yaml config api_client --name veltrix veltrix.api.yaml</code>
        </pre>
        <p>
          This emits a YAML bundle containing <code>ca_certificate</code>, <code>client_cert</code>,{' '}
          <code>client_private_key</code> and <code>api_connection_string</code>. Make sure the client
          name is added to the server's API allow-list.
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
            <strong>Endpoint</strong> — the Velociraptor API server address (the{' '}
            <code>api_connection_string</code>, e.g. <code>velociraptor.example.com:8001</code>)
          </li>
          <li>
            <strong>API client config</strong> — the whole api-client YAML, pasted in
          </li>
        </ul>
        <p>
          Use <strong>Test</strong> to verify the server is reachable and the client cert authenticates
          (runs <code>SELECT * FROM info()</code>). Saving the connection also registers the Velociraptor
          server as a deploy target.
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
        Open the <strong>Configuration Canvas</strong>, pick the Velociraptor{' '}
        <strong>Custom Artifacts</strong> configuration type, author your artifacts (name, type and the
        artifact YAML/VQL), and deploy through the pipeline. Deploy upserts each artifact with{' '}
        <code>artifact_set()</code>; drift detection and rollback are handled per type.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Velociraptor — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
