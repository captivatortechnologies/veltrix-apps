import React from 'react'
import { Button, CodeBlock, DescriptionList, Modal, Section } from '@veltrixsecops/app-sdk/ui'
import { columnLabel, describeValue, isEmptyValue, isNestedValue, prettyJson } from '../../lib/reportFormat'

interface Props {
  reportName: string
  label: string
  columns: string[]
  values: Record<string, unknown>
  onClose: () => void
}

/** One report record in full: plain fields as a property list, nested values as formatted JSON. */
export function ReportRecordDetail({ reportName, label, columns, values, onClose }: Props) {
  const nested = columns.filter((column) => isNestedValue(values[column]) && !isEmptyValue(values[column]))
  const plain = columns.filter((column) => !nested.includes(column))
  return (
    <Modal isOpen onClose={onClose} size="xl" title={label} subtitle={reportName} footer={<Button variant="secondary" onClick={onClose}>Close</Button>}>
      <DescriptionList items={plain.map((column) => ({ label: columnLabel(column), value: describeValue(values[column]) }))} />
      {nested.map((column) => (
        <Section key={column} title={columnLabel(column)} description={describeValue(values[column])}>
          <CodeBlock label={`${columnLabel(column)} of ${label}`} code={prettyJson(values[column])} />
        </Section>
      ))}
    </Modal>
  )
}
