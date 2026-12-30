import React, { useMemo, useState } from 'react'
import { AppLink, Button, Can, Card, CardBody, CardHeader, DataTable, DescriptionList, EmptyState, PageHeader, SearchBox, StatsCard, StatusLine, type DataTableColumn } from '@veltrixsecops/app-sdk/ui'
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
        if (!run) return <span>Never run</span>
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

  const [compact, setCompact] = useState(false)
  React.useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const media = window.matchMedia('(max-width: 900px)')
    const update = () => setCompact(media.matches)
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  const [refreshing, setRefreshing] = useState(false)
  async function refresh() {
    setRefreshing(true)
    try {
      await Promise.all([overview.reload(), accounts.reload()])
    } finally {
      setRefreshing(false)
    }
  }
  const [query, setQuery] = useState('')
  const [uncompiled, setUncompiled] = useState(false)
  const term = query.trim().toLowerCase()
  const visible = policies.filter(p => (!uncompiled || !p.compiledYaml) &&
    [p.name, p.model.resource, p.enforcement, p.actionClass].join(' ').toLowerCase().includes(term))

  const noPolicies = !overview.loading && !overview.error && policies.length === 0
  const accountCount = accounts.data?.length ?? 0
  const noAccounts = !accounts.loading && !accounts.error && accountCount === 0

  return (
    <div style={PAGE}>
      <PageHeader title="Governance overview" actions={
        <>
          <AppLink page="/config/policies">Open policies</AppLink>
          <AppLink page="/runs">Run history</AppLink>
          <Button variant="secondary" disabled={refreshing || overview.loading || accounts.loading}
            onClick={() => void refresh()}>
            {refreshing || overview.loading || accounts.loading ? 'Refreshing…' : 'Refresh'}
          </Button>
        </>
      } />

      <div style={QUAD_GRID}>
        <StatsCard label="Policies compiled" value={overview.error ? 'Unavailable' : `${compiled} of ${policies.length}`} isLoading={overview.loading} variant="primary" />
        <StatsCard label="Accounts connected" value={accounts.error ? 'Unavailable' : accountCount} isLoading={accounts.loading} variant={accounts.error || noAccounts ? 'warning' : 'success'} />
        <StatsCard label="Runs in last 7 days" value={overview.error ? 'Unavailable' : summary.recentRuns} isLoading={overview.loading} />
        <StatsCard label="Latest preview matches" value={overview.error ? 'Unavailable' : summary.matchedInLatestPreviews} isLoading={overview.loading} variant={summary.matchedInLatestPreviews ? 'warning' : 'default'} />
      </div>

      <details>
        <summary>How policy runs work</summary>
        <LoopPanel />
      </details>

      {overview.error && (
        <EmptyState title="Could not load policies" description={overview.error} action={<Button variant="secondary" onClick={() => void overview.reload()}>Retry</Button>} />
      )}

      {accounts.error && (
        <EmptyState title="Could not load connected accounts" description={accounts.error}
          action={<Button variant="secondary" onClick={() => void accounts.reload()}>Retry accounts</Button>} />
      )}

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
            <div style={ROW}>
              <SearchBox value={query} onChange={setQuery} placeholder="Find a policy or resource" aria-label="Search policies" />
              <Button variant={uncompiled ? 'primary' : 'secondary'} aria-pressed={uncompiled} onClick={() => setUncompiled(!uncompiled)}>
                Needs compilation ({policies.length - compiled})
              </Button>
              {(query || uncompiled) && visible.length > 0 && (
                <Button variant="secondary" onClick={() => { setQuery(''); setUncompiled(false) }}>Reset filters</Button>
              )}
              <span role="status">{visible.length} of {policies.length} policies</span>
            </div>
            {!overview.loading && !visible.length ? (
              <EmptyState title="No matching policies" action={<Button variant="secondary" onClick={() => { setQuery(''); setUncompiled(false) }}>Reset filters</Button>} />
            ) : compact && !overview.loading ? (
              visible.map(policy => (
                <Card key={policy.id} variant="bordered">
                  <CardBody>
                    <h3>{policy.name}</h3>
                    <DescriptionList columns={1} items={columns.filter(column => column.key !== 'name' && column.key !== 'actions').map(column => ({
                      label: column.header, value: column.render?.(policy),
                    }))} />
                    {columns.find(column => column.key === 'actions')?.render?.(policy)}
                  </CardBody>
                </Card>
              ))
            ) : <DataTable columns={columns} data={visible} rowKey={(p) => p.id} isLoading={overview.loading} emptyState={{ title: 'No policies' }} />}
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
