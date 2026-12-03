import React from 'react'
import { Checkbox, Input, Select, Textarea } from '@veltrixsecops/app-sdk/ui'
import type { OperationField } from '../../lib/operationDefinitions'

interface Props {
  field: OperationField
  value: unknown
  onChange: (value: unknown) => void
}

const HELP: Partial<Record<OperationField['kind'], string>> = {
  id: 'An object ID (GUID).',
  ids: 'A JSON array of 1 to 100 object IDs, for example ["11111111-1111-1111-1111-111111111111"].',
  json: 'A JSON object.',
  domain: 'A DNS name, for example contoso.com.',
}

/** The control for one operation parameter, chosen by the kind of value it takes. */
export function OperationFieldInput({ field, value, onChange }: Props) {
  const id = `operation-${field.key}`
  const text = typeof value === 'string' ? value : ''
  if (field.kind === 'boolean') {
    return <Checkbox id={id} label={field.label} checked={value === true} onChange={(event) => onChange(event.target.checked)} />
  }
  if (field.kind === 'enum') {
    return <Select id={id} label={field.label} value={text} onChange={onChange} options={(field.choices ?? []).map((choice) => ({ value: choice, label: choice }))} />
  }
  if (field.kind === 'json' || field.kind === 'ids') {
    return <Textarea id={id} label={field.label} required={field.required} rows={4} helperText={HELP[field.kind]} value={text} onChange={(event) => onChange(event.target.value)} />
  }
  return <Input id={id} label={field.label} required={field.required} helperText={HELP[field.kind]} value={text} onChange={(event) => onChange(event.target.value)} />
}
