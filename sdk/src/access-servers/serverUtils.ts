import type { InventoryItem, InventoryItemInput } from '../client'
import type { AccessServerFormState, AccessServersConfig, AccessServersManagerProps } from './types'

export const EMPTY_VALUE = '—'

export function commaList(values?: string[]): string {
  return values && values.length > 0 ? values.join(', ') : EMPTY_VALUE
}

export function splitCsv(value: string): string[] {
  return value
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
}

export function errorMessage(caught: unknown): string {
  return caught instanceof Error ? caught.message : String(caught)
}

/** Applies every default so the internal modules never repeat them. */
export function resolveConfig(props: AccessServersManagerProps): AccessServersConfig {
  const productName = props.productName ?? props.appName
  const { webUi, installHome, copy = {} } = props
  return {
    appId: props.appId,
    appName: props.appName,
    productName,
    serverTypes: props.serverTypes,
    defaultType: props.defaultType ?? props.serverTypes[0]?.value ?? '',
    defaultPort: props.defaultPort,
    defaultSshUser: props.defaultSshUser ?? 'root',
    hostnamePlaceholder: props.hostnamePlaceholder ?? 'e.g. server1.example.com',
    webUi: webUi
      ? {
          defaultPort: webUi.defaultPort,
          label: webUi.label ?? 'Web UI',
          scheme: webUi.scheme ?? 'https',
          note: webUi.note,
        }
      : null,
    installHome: installHome
      ? {
          default: installHome.default,
          label: installHome.label ?? 'Install directory',
          placeholder: installHome.placeholder ?? installHome.default,
          helperText: installHome.helperText,
        }
      : null,
    formDialogSize: props.formDialogSize ?? (installHome ? 'lg' : 'md'),
    copy: {
      title: copy.title ?? 'Access Servers',
      description: copy.description,
      emptyDescription:
        copy.emptyDescription ??
        `Add a ${productName} server, assign its environment, then pick the Connection and ZTNA used to reach it.`,
      formDescription:
        copy.formDescription ??
        `A ${productName} deployment target — its addressing and environment, plus the Connection and ZTNA used to reach it.`,
      typeHelper: copy.typeHelper ?? 'A server can serve more than one role.',
    },
  }
}

/** An untyped server is listed by every app; a typed one only by an app that deploys to that type. */
export function isAppServer(item: InventoryItem, typeValues: ReadonlySet<string>): boolean {
  if (!item.type || item.type.length === 0) return true
  return item.type.some((type) => typeValues.has(type))
}

export function blankForm(config: AccessServersConfig): AccessServerFormState {
  return {
    hostname: '',
    port: config.defaultPort,
    webPort: config.webUi?.defaultPort ?? '',
    sshUser: config.defaultSshUser,
    installHome: config.installHome?.default ?? '',
    type: config.defaultType ? [config.defaultType] : [],
    environmentId: '',
    domains: '',
    ipRanges: '',
    credentialId: '',
    connectivityProviderId: '',
  }
}

export function formFromServer(server: InventoryItem, config: AccessServersConfig): AccessServerFormState {
  const blank = blankForm(config)
  return {
    hostname: server.hostname ?? '',
    port: server.port ?? blank.port,
    webPort: server.webPort ?? blank.webPort,
    sshUser: server.sshUser ?? blank.sshUser,
    installHome: server.splunkHome ?? blank.installHome,
    type: server.type && server.type.length > 0 ? server.type : blank.type,
    environmentId: server.tags?.[0]?.id ?? '',
    domains: (server.domains ?? []).join(', '),
    ipRanges: (server.ipRanges ?? []).join(', '),
    credentialId: server.credentialId ?? '',
    connectivityProviderId: server.connectivityProviderId ?? '',
  }
}

/** The first problem that stops the form being saved, or null. */
export function validateForm(form: AccessServerFormState): string | null {
  if (!form.hostname.trim()) return 'Hostname is required'
  if (!form.environmentId) return 'Environment is required'
  if (form.type.length === 0) return 'Select at least one server type'
  return null
}

export function toInventoryInput(form: AccessServerFormState, config: AccessServersConfig): InventoryItemInput {
  return {
    hostname: form.hostname.trim(),
    port: form.port.trim() || config.defaultPort,
    ...(config.webUi ? { webPort: form.webPort.trim() || null } : {}),
    sshUser: form.sshUser.trim() || null,
    ...(config.installHome ? { splunkHome: form.installHome.trim() || null } : {}),
    type: form.type,
    domains: splitCsv(form.domains),
    ipRanges: splitCsv(form.ipRanges),
    tagIds: [form.environmentId],
    credentialId: form.credentialId || null,
    connectivityProviderId: form.connectivityProviderId || null,
  }
}
