import React, { useMemo, useState } from 'react'
import { Button, DataTable, Section, StatusLine, type DataTableColumn } from '@veltrixsecops/app-sdk/ui'
import { columnLabel, reportCell, rowLabel } from '../../lib/reportFormat'
import { ReportRecordDetail } from './ReportRecordDetail'

const PAGE_SIZE = 25

export interface ReportData {
  items: Record<string, unknown>[]
  columns: string[]
  truncated: boolean
}

interface ReportRow {
  key: string
  label: string
  values: Record<string, unknown>
}

interface Props {
  reportName: string
  /** The report's declared columns, shown while the first page of data is loading. */
  columns: string[]
  data: ReportData | null
  isLoading: boolean
}

const recordCount = (count: number): string => `${count} record${count === 1 ? '' : 's'}`

export function ReportResults({ reportName, columns: declaredColumns, data, isLoading }: Props) {
  const [page, setPage] = useState(1)
  const [opened, setOpened] = useState<ReportRow | null>(null)
  const columnKeys = data?.columns ?? declaredColumns

  const rows = useMemo<ReportRow[]>(
    () => (data?.items ?? []).map((values, index) => ({ key: String(index), label: rowLabel(values, index + 1), values })),
    [data],
  )
  const columns = useMemo<DataTableColumn<ReportRow>[]>(
    () => columnKeys.map((column) => ({ key: column, header: columnLabel(column), render: (row) => reportCell(row.values[column]).text })),
    [columnKeys],
  )
  const visible = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  return (
    <Section title={reportName}>
      {data && !isLoading ? (
        <StatusLine tone={data.truncated ? 'warning' : 'info'}>
          {recordCount(rows.length)}
          {data.truncated ? '. More records exist; narrow the filters or use a scoped report.' : '.'}
        </StatusLine>
      ) : null}
      <DataTable
        columns={columns}
        data={visible}
        rowKey={(row) => row.key}
        isLoading={isLoading}
        emptyState={{ title: 'No records', description: 'Nothing matched this report. Check the identifiers or widen the time range.' }}
        pagination={rows.length > PAGE_SIZE ? { page, pageSize: PAGE_SIZE, total: rows.length } : undefined}
        onPageChange={setPage}
        onRowClick={setOpened}
        rowActions={(row) => (
          <Button size="sm" variant="ghost" onClick={() => setOpened(row)} aria-label={`View details for ${row.label}`}>
            Details
          </Button>
        )}
      />
      {opened ? <ReportRecordDetail reportName={reportName} label={opened.label} columns={columnKeys} values={opened.values} onClose={() => setOpened(null)} /> : null}
    </Section>
  )
}
