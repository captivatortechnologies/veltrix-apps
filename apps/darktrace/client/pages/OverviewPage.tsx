import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Darktrace — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages a Darktrace NDR deployment's <strong>intel feed</strong> as code. Author watched
        domains, IPs and hostnames in the Configuration Canvas and deploy them through the pipeline —
        validate, deploy, health check, drift detection and rollback are handled per configuration type.
        Entries are applied over the Darktrace REST API (HTTPS 443, DSA-signed, self-signed tolerated).
      </p>
      <p>
        Darktrace's API is <strong>read-heavy</strong> — most endpoints report on models, breaches and
        devices. The intel feed (<code>/intelfeed</code>) is its primary writable surface, so this app
        manages exactly that: the watched-domain list that feeds Darktrace's detections.
      </p>
    </AppOverview>
  )
}
