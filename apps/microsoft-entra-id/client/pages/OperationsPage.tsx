import React, { useState } from 'react'
import { runOperation } from '@veltrixsecops/app-sdk/client'
import { Alert, Button, Can, Card, CardBody, DescriptionList, Input, PageHeader, Select, useConfirmDialog } from '@veltrixsecops/app-sdk/ui'
import { ENTRA_OPERATIONS } from '../../lib/operationDefinitions'
import { operationAction, operationConfirmation, retypedTargetField, targetRetyped } from '../../lib/operationConfirmation'
import { columnLabel } from '../../lib/reportFormat'
import { useEntraConnections } from '../hooks/useEntraConnections'
import { DefinitionFields, DefinitionSearch } from '../components/DefinitionSearch'
import { ConnectionSelect } from '../components/ConnectionSelect'
import { OperationFieldInput } from '../components/OperationFieldInput'
import { PAGE_STACK } from '../components/layout'

const APP_ID = 'microsoft-entra-id'
const OPERATION_OPTIONS = ENTRA_OPERATIONS.map((operation) => ({ value: operation.id, label: operation.name }))

interface OperationOutcome {
  ok: boolean
  message: string
  data?: Record<string, unknown>
}

export default function OperationsPage() {
  const source = useEntraConnections()
  const { confirm } = useConfirmDialog()
  const [operationId, setOperationId] = useState(ENTRA_OPERATIONS[0].id)
  const [credentialId, setCredentialId] = useState('')
  const [params, setParams] = useState<Record<string, unknown>>({})
  const [retyped, setRetyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [outcome, setOutcome] = useState<OperationOutcome | null>(null)

  const definition = ENTRA_OPERATIONS.find((operation) => operation.id === operationId) ?? ENTRA_OPERATIONS[0]
  const action = operationAction(definition)
  const retypeField = retypedTargetField(definition)
  const ready = !busy && credentialId !== '' && targetRetyped(definition, params, retyped)

  const chooseOperation = (id: string) => {
    setOperationId(id)
    setParams({})
    setRetyped('')
    setOutcome(null)
  }

  const run = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!ready) return
    const connectionName = source.connections.find((connection) => connection.id === credentialId)?.name ?? credentialId
    if (!(await confirm(operationConfirmation(definition, connectionName, params)))) return
    setBusy(true)
    setOutcome(null)
    try {
      setOutcome(await runOperation(APP_ID, operationId, { credentialId, params: { ...params, confirmation: operationId } }))
    } catch (error) {
      setOutcome({ ok: false, message: error instanceof Error ? error.message : 'The operation failed.' })
    } finally {
      setBusy(false)
      setRetyped('')
    }
  }

  const resultItems = Object.entries(outcome?.data ?? {}).map(([key, value]) => ({ label: columnLabel(key), value: String(value) }))

  return (
    <div style={PAGE_STACK}>
      <PageHeader
        title="Operations"
        description="Run one administrative action in a tenant through a saved connection. Changes take effect in that tenant; some requests need approval there or finish later. Use Reports to check the result."
      />
      <Card>
        <CardBody>
          <DefinitionSearch label="operations" definitions={ENTRA_OPERATIONS} disabled={busy} onChoose={chooseOperation} />
          <form aria-busy={busy} onSubmit={run} aria-label="Operation">
            <DefinitionFields busy={busy}>
              <ConnectionSelect id="operation-connection" accessibleName="Operation connection" source={source} value={credentialId} onChange={(id) => { setCredentialId(id); setParams({}); setOutcome(null); setRetyped('') }} />
              <Select
                label="Operation"
                id="operation-kind"
                aria-label="Operation"
                value={operationId}
                onChange={chooseOperation}
                options={OPERATION_OPTIONS}
                helperText={`${definition.description} Needs the Microsoft Graph application permission ${definition.permission}.`}
              />
              {definition.fields.map((field) => (
                <OperationFieldInput key={field.key} field={field} value={params[field.key]} onChange={(value) => setParams((previous) => ({ ...previous, [field.key]: value }))} />
              ))}
              <Can
                resource={definition.resource}
                action={action}
                fallback={
                  <Alert variant="info" title="Read-only access">
                    Your role cannot run this operation. It needs the {action} permission on {definition.resource}.
                  </Alert>
                }
              >
                {retypeField ? (
                  <Input
                    id="operation-retype-target"
                    label={`Type the ${retypeField.label} again to confirm`}
                    helperText="This operation cannot be undone or restored, so it asks for the target twice."
                    required
                    autoComplete="off"
                    value={retyped}
                    onChange={(event) => setRetyped(event.target.value)}
                  />
                ) : null}
                <div>
                  <Button type="submit" variant={action === 'delete' ? 'danger' : 'primary'} isLoading={busy} loadingText="Submitting…" disabled={!ready}>
                    Run operation
                  </Button>
                </div>
              </Can>
            </DefinitionFields>
          </form>
        </CardBody>
      </Card>
      {outcome ? (
        <Alert variant={outcome.ok ? 'success' : 'danger'} title={outcome.ok ? 'Request accepted' : 'The operation failed'}>
          <p>{outcome.message}</p>
          {resultItems.length ? <DescriptionList items={resultItems} /> : null}
        </Alert>
      ) : null}
    </div>
  )
}
