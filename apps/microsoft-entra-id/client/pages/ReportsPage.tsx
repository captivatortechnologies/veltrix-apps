import React, { useState } from 'react'
import { runOperation } from '@veltrixsecops/app-sdk/client'
import { Alert, Button, Card, CardBody, Input, PageHeader, Select } from '@veltrixsecops/app-sdk/ui'
import { ENTRA_REPORTS } from '../../lib/reportDefinitions'
import { useEntraConnections } from '../hooks/useEntraConnections'
import { DefinitionFields, DefinitionSearch } from '../components/DefinitionSearch'
import { ConnectionSelect } from '../components/ConnectionSelect'
import { ReportResults, type ReportData } from '../components/ReportResults'
import { PAGE_STACK } from '../components/layout'

const APP_ID = 'microsoft-entra-id'
const TIME_RANGE_KEYS = ['from', 'to']
const REPORT_OPTIONS = ENTRA_REPORTS.map((report) => ({ value: report.id, label: report.name }))

type LoadState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'failed'; message: string }
  | { status: 'loaded'; data: ReportData; loadedAt: number }

const isReportData = (data: unknown): data is ReportData => {
  const candidate = data as Partial<ReportData> | undefined
  return Array.isArray(candidate?.items) && Array.isArray(candidate?.columns)
}

/** Drops blank parameters and sends the local time range as ISO instants. */
function requestParams(params: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(params)
      .filter(([, value]) => value !== '')
      .map(([key, value]) => [key, TIME_RANGE_KEYS.includes(key) ? new Date(value).toISOString() : value]),
  )
}

export default function ReportsPage() {
  const connections = useEntraConnections()
  const [reportId, setReportId] = useState(ENTRA_REPORTS[0].id)
  const [credentialId, setCredentialId] = useState('')
  const [params, setParams] = useState<Record<string, string>>({})
  const [load, setLoad] = useState<LoadState>({ status: 'idle' })
  const definition = ENTRA_REPORTS.find((report) => report.id === reportId) ?? ENTRA_REPORTS[0]
  const isLoading = load.status === 'loading'

  const setParam = (key: string, value: string) => setParams((previous) => ({ ...previous, [key]: value }))

  const chooseReport = (id: string) => {
    setReportId(id)
    setParams({})
    setLoad({ status: 'idle' })
  }

  const loadReport = async (event: React.FormEvent) => {
    event.preventDefault()
    if (isLoading || !credentialId) return
    setLoad({ status: 'loading' })
    try {
      const result = await runOperation(APP_ID, `report-${reportId}`, { credentialId, params: requestParams(params) })
      if (!result.ok) setLoad({ status: 'failed', message: result.message })
      else if (isReportData(result.data)) setLoad({ status: 'loaded', data: result.data, loadedAt: Date.now() })
      else setLoad({ status: 'failed', message: 'The report response was incomplete.' })
    } catch (error) {
      setLoad({ status: 'failed', message: error instanceof Error ? error.message : 'The report failed to load.' })
    }
  }

  return (
    <div style={PAGE_STACK}>
      <PageHeader
        title="Reports"
        description="Inspect directory objects, licenses, audit activity, identity risks, governance requests and provisioning status. Reports are read-only and return up to 200 records at a time."
      />
      <Card>
        <CardBody>
          <DefinitionSearch label="reports" definitions={ENTRA_REPORTS} disabled={isLoading} onChoose={chooseReport} />
          <form aria-busy={isLoading} onSubmit={loadReport} aria-label="Report options">
            <DefinitionFields busy={isLoading}>
              <ConnectionSelect id="report-connection" accessibleName="Report connection" source={connections} value={credentialId} onChange={(id) => { setCredentialId(id); setParams({}); setLoad({ status: 'idle' }) }} />
              <Select
                label="Report"
                id="report-kind"
                aria-label="Report"
                value={reportId}
                onChange={chooseReport}
                options={REPORT_OPTIONS}
                helperText={`Needs the Microsoft Graph application permission ${definition.permission}.`}
              />
              {(definition.parameters ?? []).map((field) => (
                <Input key={field.key} id={`report-${field.key}`} label={field.label} required value={params[field.key] ?? ''} onChange={(event) => setParam(field.key, event.target.value)} />
              ))}
              {definition.timeField ? (
                <>
                  <Input id="report-from" type="datetime-local" label="From" helperText="Your local time. Defaults to 24 hours ago." value={params.from ?? ''} onChange={(event) => setParam('from', event.target.value)} />
                  <Input id="report-to" type="datetime-local" label="To" helperText="Your local time. Defaults to now. The range can span at most 90 days." value={params.to ?? ''} onChange={(event) => setParam('to', event.target.value)} />
                </>
              ) : null}
              <div>
                <Button type="submit" isLoading={isLoading} loadingText="Loading report…" disabled={isLoading || !credentialId}>
                  Load report
                </Button>
              </div>
            </DefinitionFields>
          </form>
        </CardBody>
      </Card>
      {load.status === 'failed' ? <Alert variant="danger" title="The report could not be loaded">{load.message}</Alert> : null}
      {load.status === 'loading' || load.status === 'loaded' ? (
        <ReportResults
          key={load.status === 'loaded' ? load.loadedAt : 'loading'}
          reportName={definition.name}
          columns={definition.columns}
          data={load.status === 'loaded' ? load.data : null}
          isLoading={isLoading}
        />
      ) : null}
    </div>
  )
}
