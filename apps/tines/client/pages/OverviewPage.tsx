import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Tines — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Tines security-automation configuration as code through the Tines REST API
        (<code>/api/v1</code>). Create a configuration in the Configuration Canvas and deploy it
        through the pipeline — validate, deploy, health check, drift detection and rollback are all
        handled per configuration type. Auth is a Tines API key (<code>Authorization: Bearer</code>);
        the base URL is your tenant's own domain.
      </p>
      <p>
        <strong>The Story graph (agents/links) is out of scope</strong> — it is versioned automation
        code, exported/imported as JSON from the Tines Story editor, not flat declarative config. This
        app manages everything ABOUT a Story (settings, team, tags) except the graph itself. See the
        app README for the full reasoning.
      </p>
    </AppOverview>
  )
}
