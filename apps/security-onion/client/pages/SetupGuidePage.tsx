import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create a SOC user in Security Onion',
    content: (
      <p>
        In the Security Onion Console (SOC), create (or reuse) an admin-capable user for Veltrix.
      </p>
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
            <strong>Endpoint</strong> — your <strong>manager's HTTPS host</strong> (the SOC console on
            443)
          </li>
          <li>
            <strong>SOC username</strong> — the SOC user's username
          </li>
          <li>
            <strong>Password</strong> — the SOC user's password
          </li>
        </ul>
        <p>
          Use <strong>Test</strong> to verify the SOC console is reachable and the username and
          password authenticate. Saving the connection also registers the manager as a deploy target.
        </p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Attach the manager over managed connectivity',
    content: (
      <p>
        Suricata rules, firewall access, SOC users and Zeek are applied on the manager via Salt / the
        <code> so-*</code> CLI, which the platform runs over <strong>managed ZTNA</strong> (Tailscale
        SSH) using the app's allow-listed remote commands. Attach the manager over managed connectivity
        so these operations can run. Detections and Elasticsearch ILM go over the SOC / Elasticsearch
        REST APIs and need only the connection from the previous step.
      </p>
    ),
  },
  {
    title: 'Create and deploy a configuration',
    content: (
      <p>
        Open the <strong>Configuration Canvas</strong>, pick a Security Onion configuration type,
        author your items, and deploy through the pipeline. Drift detection and rollback are handled
        per type.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Security Onion — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
