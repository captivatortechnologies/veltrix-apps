import React, { useState } from 'react'
import {
  Alert, Badge, Button, Can, DataTable, DescriptionList, EmptyState, Modal, Section, Spinner, StatsCard, useConfirmDialog,
  type DataTableColumn,
} from '@veltrixsecops/app-sdk/ui'
import { api, cancelRun, useLoad, type RunDetail, type RunActionDto, type RunMatchDto } from './api'
import { EvaluationIndicator, RunStatusPill } from './RunBadges'
import { OUTCOME_VARIANT, cancelRunConfirmation, formatTime, isActive } from './labels'
import { MONO, MONO_MUTED, MUTED, QUAD_GRID, ROW, STACK } from './styles'

const matchColumns: DataTableColumn<RunMatchDto>[] = [
  { key: 'resourceType', header: 'Type' },
  { key: 'resourceId', header: 'Resource', render: (m) => <span><strong>{m.name || m.resourceId}</strong>{m.name ? <div style={MONO_MUTED}>{m.resourceId}</div> : null}</span> },
  { key: 'region', header: 'Region' },
  { key: 'owner', header: 'Owner', render: (m) => m.owner ?? '—' },
  {
    key: 'tags',
    header: 'Tags',
    render: (m) => {
      const tags = Object.entries(m.tags)
      return tags.length ? <div style={ROW}>{tags.slice(0, 4).map(([k, v]) => <Badge key={k} size="sm" variant="secondary">{`${k}=${v}`}</Badge>)}{tags.length > 4 ? <span style={MUTED}>+{tags.length - 4}</span> : null}</div> : '—'
    },
  },
]

const actionColumns: DataTableColumn<RunActionDto>[] = [
  { key: 'resourceId', header: 'Resource', render: (a) => <span style={MONO}>{a.resourceId}</span> },
  { key: 'action', header: 'Action' },
  { key: 'outcome', header: 'Outcome', render: (a) => <Badge size="sm" variant={OUTCOME_VARIANT[a.outcome] ?? 'default'}>{a.outcome}</Badge> },
  { key: 'message', header: 'Message', render: (a) => a.message ?? '—' },
  { key: 'at', header: 'When', render: (a) => formatTime(a.at) },
]

interface Props {
  runId: string
  dispatchPending?: boolean
  onClose: () => void
  onChanged: () => void
}

export function RunDetailPanel({ runId, dispatchPending, onClose, onChanged }: Props) {
  const detail = useLoad(() => api<RunDetail>(`/runs/${encodeURIComponent(runId)}`), [runId], (d) => (d && isActive(d.run) ? 10000 : null))
  const { confirm } = useConfirmDialog()
  const [cancelling, setCancelling] = useState(false)
  const [cancelError, setCancelError] = useState<string | null>(null)
  const run = detail.data?.run
  const policyName = detail.data?.policy?.name

  const cancel = async () => {
    if (!run || !(await confirm(cancelRunConfirmation(run, policyName)))) return
    setCancelling(true)
    setCancelError(null)
    try {
      await cancelRun(runId)
      await detail.reload()
      onChanged()
    } catch (e) {
      setCancelError((e as Error).message)
    } finally {
      setCancelling(false)
    }
  }

  return (
    <Modal
      isOpen
      onClose={onClose}
      size="xl"
      title={run ? `${run.kind === 'preview' ? 'Preview' : 'Enforce'} run` : 'Run'}
      subtitle={policyName}
      footer={
        <>
          {run && isActive(run) && (
            <Can resource="runs" action="write">
              <Button variant="danger" isLoading={cancelling} onClick={cancel}>Cancel run</Button>
            </Can>
          )}
          <Button variant="secondary" onClick={onClose}>Close</Button>
        </>
      }
    >
      {detail.loading && !detail.data ? <Spinner label="Loading run…" /> : null}
      {detail.error && <EmptyState title="Could not load the run" description={detail.error} />}
      {detail.data && run && (
        <div style={STACK}>
          {dispatchPending && run.status === 'queued' && (
            <Alert variant="info">This run is queued and waiting for the platform runner to pick it up. It will start automatically.</Alert>
          )}
          {cancelError && <Alert variant="danger" title="The run was not cancelled">{cancelError}</Alert>}
          <div style={ROW}>
            <RunStatusPill status={run.status} />
            <EvaluationIndicator run={run} />
            {run.message && <span style={MUTED}>{run.message}</span>}
          </div>
          <div style={QUAD_GRID}>
            <StatsCard label="Matched" value={run.counts.matched ?? 0} />
            <StatsCard label="Acted" value={run.counts.acted ?? 0} variant="success" />
            <StatsCard label="Failed" value={run.counts.failed ?? 0} variant={run.counts.failed ? 'danger' : 'default'} />
            <StatsCard label="Skipped" value={run.counts.skipped ?? 0} />
          </div>
          <DescriptionList
            columns={3}
            items={[
              { label: 'Created', value: formatTime(run.createdAt) },
              { label: 'Started', value: formatTime(run.startedAt) },
              { label: 'Finished', value: formatTime(run.finishedAt) },
            ]}
          />
          <Section title="Matched resources">
            <DataTable columns={matchColumns} data={detail.data.matches} rowKey={(m) => m.id} emptyState={{ title: 'No matching resources' }} />
          </Section>
          <Section title="Actions">
            <DataTable columns={actionColumns} data={detail.data.actions} rowKey={(a) => a.id} emptyState={{ title: 'No actions taken', description: run.kind === 'preview' ? 'Previews never change resources.' : undefined }} />
          </Section>
        </div>
      )}
    </Modal>
  )
}
