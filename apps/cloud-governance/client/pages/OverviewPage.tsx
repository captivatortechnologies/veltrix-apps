import React, { useMemo, useState } from 'react'
import { AppLink, Button, Can, Card, CardBody, CardHeader, DataTable, EmptyState, StatsCard, StatusLine, type DataTableColumn } from '@veltrixsecops/app-sdk/ui'
import { api, listGovernedAccounts, useLoad, type PolicyWithAccounts, type RunDto, type RunResult, type RunSummary } from '../lib/api'
import { ActionClassBadge, EnforcementBadge, RunStatusPill } from '../lib/RunBadges'
import { RunRequestDialog } from '../lib/RunRequestDialog'
import { RunDetailPanel } from '../lib/RunDetailPanel'
import { LoopPanel } from '../lib/LoopPanel'
import { PlayIcon } from '../lib/icons'
import { formatTime } from '../lib/labels'
import { MUTED, PAGE, QUAD_GRID, ROW } from '../lib/styles'

interface Overview {
  policies: PolicyWithAccounts[]
  summary: RunSummary
}

const EMPTY_SUMMARY: RunSummary = { since: '', recentRuns: 0, matchedInLatestPreviews: 0, latestByPolicy: [] }

const loadOverview = async (): Promise<Overview> => {
  const [policies, summary] = await Promise.all([api<PolicyWithAccounts[]>('/policies'), api<RunSummary>('/runs/summary')])
  return { policies, summary }
}

export default function OverviewPage() {
  const overview = useLoad(loadOverview, [])
  const accounts = useLoad(listGovernedAccounts, [])
  const [requesting, setRequesting] = useState<PolicyWithAccounts | null>(null)
  const [opened, setOpened] = useState<RunResult | null>(null)

  const policies = overview.data?.policies ?? []
  const summary = overview.data?.summary ?? EMPTY_SUMMARY

  const lastRunByPolicy = useMemo(() => new Map<string, RunDto>(summary.latestByPolicy.map((run) => [run.policyId, run])), [summary.latestByPolicy])
  const compiled = useMemo(() => policies.filter((p) => p.compiledYaml).length, [policies])

  const columns: DataTableColumn<PolicyWithAccounts>[] = [
    { key: 'name', header: 'Policy', render: (p) => <strong>{p.name}</strong> },
    { key: 'resource', header: 'Resource', render: (p) => p.model.resource },
    { key: 'enforcement', header: 'Enforcement', render: (p) => <EnforcementBadge value={p.enforcement} /> },
    { key: 'actionClass', header: 'Action class', render: (p) => <ActionClassBadge value={p.actionClass} /> },
    { key: 'accounts', header: 'Accounts', align: 'right', render: (p) => p.accounts.length },
    {
      key: 'lastRun',
      header: 'Last run',
      render: (p) => {
        const run = lastRunByPolicy.get(p.id)
        if (!run) return <span style={MUTED}>Never run</span>
        return (
          <span style={ROW}>
            <RunStatusPill status={run.status} />
            <span style={MUTED}>{formatTime(run.createdAt)}</span>
          </span>
        )
      },
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (p) => (
        <Can resource="runs" action="write">
          <Button size="sm" variant="secondary" leftIcon={<PlayIcon />} onClick={() => setRequesting(p)} aria-label={`Preview run for ${p.name}`}>
            Preview run
          </Button>
        </Can>
      ),
    },
  ]

  const noPolicies = !overview.loading && !overview.error && policies.length === 0
  const accountCount = accounts.data?.length ?? 0
  const noAccounts = !accounts.loading && !accounts.error && accountCount === 0

  return (
    <div style={PAGE}>
      <LoopPanel />

      <div style={QUAD_GRID}>
        <StatsCard label="Policies compiled" value={`${compiled} of ${policies.length}`} isLoading={overview.loading} variant="primary" />
        <StatsCard label="Accounts connected" value={accountCount} isLoading={accounts.loading} variant={noAccounts ? 'warning' : 'success'} />
        <StatsCard label="Runs in last 7 days" value={summary.recentRuns} isLoading={overview.loading} />
        <StatsCard label="Latest preview matches" value={summary.matchedInLatestPreviews} isLoading={overview.loading} variant={summary.matchedInLatestPreviews ? 'warning' : 'default'} />
      </div>

      {overview.error && (
        <EmptyState title="Could not load policies" description={overview.error} action={<Button variant="secondary" onClick={() => void overview.reload()}>Retry</Button>} />
      )}

      {accounts.error && <StatusLine tone="danger">Could not load connected accounts: {accounts.error}</StatusLine>}

      {noAccounts && (
        <EmptyState
          title="No accounts connected"
          description="Connect an AWS account or an Azure subscription so previews and enforcement runs have somewhere to execute."
          action={<AppLink page="/connections">Connect an account</AppLink>}
        />
      )}

      {noPolicies && (
        <EmptyState
          title="No policies yet"
          description="Author governance policies in the Policies configuration type, compile them, then preview them here."
          action={<AppLink page="/config/policies">Open Policies</AppLink>}
        />
      )}

      {!noPolicies && !overview.error && (
        <Card>
          <CardHeader>Policies</CardHeader>
          <CardBody>
            <Can resource="runs" action="write" fallback={<StatusLine tone="info">You have read-only access, so starting a run is not available.</StatusLine>}>
              {null}
            </Can>
            <DataTable columns={columns} data={policies} rowKey={(p) => p.id} isLoading={overview.loading} emptyState={{ title: 'No policies' }} />
          </CardBody>
        </Card>
      )}

      {requesting && (
        <RunRequestDialog
          policy={requesting}
          accounts={accounts.data ?? []}
          onClose={() => setRequesting(null)}
          onRequested={(result) => {
            setRequesting(null)
            setOpened(result)
            void overview.reload()
          }}
        />
      )}
      {opened && (
        <RunDetailPanel runId={opened.run.id} dispatchPending={opened.dispatchPending} onClose={() => setOpened(null)} onChanged={() => void overview.reload()} />
      )}
    </div>
  )
}
