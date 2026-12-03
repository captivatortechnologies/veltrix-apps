import React from 'react'
import { Badge, SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const PERMISSIONS = [
  'security_monitoring_rules_read',
  'security_monitoring_rules_write',
  'security_monitoring_suppressions_read',
  'security_monitoring_suppressions_write',
  'security_monitoring_filters_write',
  'monitors_write',
  'logs_write_pipelines',
  'logs_modify_indexes',
  'data_scanner_write',
  'user_access_read',
]

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an API key and an Application key in Datadog',
    content: (
      <>
        <p>
          In Datadog, go to <strong>Organization Settings &gt; API Keys</strong> and create (or reuse) an{' '}
          <strong>API key</strong>. Then go to <strong>Organization Settings &gt; Application Keys</strong>{' '}
          and create an <strong>Application key</strong> owned by a user with these permissions:
        </p>
        <div>
          {PERMISSIONS.map((perm) => (
            <Badge key={perm} variant="primary" size="sm">
              {perm}
            </Badge>
          ))}
        </div>
        <p>
          Both the API key and the Application key are required for every operation, including reads, on
          Security Monitoring Rules/Suppressions/Filters. The permissions above are the ones this app's
          research directly confirmed against Datadog's docs — also grant standard read/write access for
          Log Archives, Log-Based Metrics, SLOs and Roles, or simply use the built-in Datadog Admin role.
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
            <strong>Endpoint</strong> — your organization's <strong>Datadog site</strong> — not a URL
          </li>
          <li>
            <strong>API Key</strong> — the Datadog API key
          </li>
          <li>
            <strong>Application Key</strong> — the Datadog Application key
          </li>
        </ul>
        <p>Find your site from the Datadog app's user menu ("Region: ..."), or use one of:</p>
        <ul>
          <li>
            <code>datadoghq.com</code> — US1 (default)
          </li>
          <li>
            <code>us3.datadoghq.com</code> — US3
          </li>
          <li>
            <code>us5.datadoghq.com</code> — US5
          </li>
          <li>
            <code>datadoghq.eu</code> — EU1
          </li>
          <li>
            <code>ap1.datadoghq.com</code> — AP1
          </li>
          <li>
            <code>ap2.datadoghq.com</code> — AP2
          </li>
          <li>
            <code>ddog-gov.com</code> — US1-FED
          </li>
        </ul>
        <p>
          Saving the connection also registers the organization as a <code>datadog-org</code> deploy
          target (hostname = the site), so Deploy is enabled.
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

/** Datadog — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
