import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Security Onion — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Security Onion (open-source NSM / SIEM) configuration as code. Author a configuration in
        the Configuration Canvas and deploy it through the pipeline — validate, deploy, health check,
        drift detection and rollback are handled per configuration type. Suricata rules, firewall/analyst
        access, SOC users and Zeek are applied on the manager via Salt over managed ZTNA; Elastic
        detections and index lifecycle go over the SOC / Elasticsearch REST APIs.
      </p>
    </AppOverview>
  )
}
