import React from 'react'
import { Card, CardBody, Section } from '@veltrixsecops/app-sdk/ui'
import { QUAD_GRID, TILE, TILE_BODY } from './styles'

const STEPS = [
  { title: 'Preview', body: 'Evaluate the policy and list what it would touch. Nothing changes.' },
  { title: 'Approve', body: 'A person reviews the matches. Policies set to ask wait for this.' },
  { title: 'Act', body: 'Enforce runs apply the policy actions, with snapshots where required.' },
  { title: 'Verify', body: 'A follow-up run confirms the resources now comply.' },
]

export function LoopPanel() {
  return (
    <Section title="Governance loop" description="Every policy moves through the same four steps.">
      <ol style={QUAD_GRID}>
        {STEPS.map((step, i) => (
          <li key={step.title} style={TILE}>
            <Card variant="bordered" style={TILE_BODY}>
              <CardBody>
                <strong>{i + 1}. {step.title}</strong>
                <p>{step.body}</p>
              </CardBody>
            </Card>
          </li>
        ))}
      </ol>
    </Section>
  )
}
