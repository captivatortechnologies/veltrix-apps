import { referenceOperations } from './vendor-reference-pages.mjs'
import { vendorOperations } from './vendor-operations.mjs'
// Only public documentation is fetched. Application requests run in check-lifecycle.mjs with an offline transport.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import yaml from 'js-yaml'

const root = fileURLToPath(new URL('../apps/', import.meta.url))
const sources = JSON.parse(readFileSync(new URL('vendor-specifications.json', import.meta.url)))
const cache = resolve(process.env.API_SPEC_DIR || join(tmpdir(), 'veltrix-api-specs'))
mkdirSync(cache, { recursive: true })
const trace = join(cache, 'trace.json')
execFileSync(process.execPath, [fileURLToPath(new URL('check-lifecycle.mjs', import.meta.url))], {
  stdio: 'inherit',
  env: { ...process.env, ENDPOINT_REPORT: trace, LIFECYCLE_RESULTS: '', LIFECYCLE_HTTP_STATUS: '503' },
})
const records = JSON.parse(readFileSync(trace))
const appIds = [...new Set(records.map((r) => r.id.split('/')[0]))]
const methods = new Set(['get', 'head', 'put', 'post', 'delete', 'patch'])
const catalogs = new Map()
function parseSpec(id, text) {
  const paths = []
  function add(method, path, deprecated = false, internal = false) {
    if (!methods.has(method.toLowerCase())) return
    const parts = path.split('/').slice(1)
    paths.push({ method: method.toUpperCase(), path, parts, deprecated, internal })
  }
  if (referenceOperations(id, text, add) || vendorOperations(id, text, add)) {
    assert.ok(paths.length, 'Unrecognized reference ' + id)
    return paths
  }
  if (['ibm-qradar', 'qradar-20', 'zscaler', 'graylog'].includes(id)) {
    const pattern =
      id === 'graylog' ? '*/src/main/java/*Resource.java' : id === 'zscaler' ? '*/zscaler/*.py' : '*/*.html'
    const data = execFileSync(
      'tar',
      ['-xOf', '-', ...(process.platform === 'linux' ? ['--wildcards'] : []), pattern],
      { input: text, maxBuffer: 64 * 1024 * 1024, encoding: 'utf8', windowsHide: true },
    )
    if (id === 'graylog') {
      for (const block of data.split(/^package /m)) {
        const base = block.split(/public (?:final )?class /)[0].match(/@Path\("([^"]+)"\)/)?.[1]
        if (!base) continue
        for (const [, annotations] of block.matchAll(
          /(^\s*@(GET|POST|PUT|DELETE|PATCH)\b(?:(?!^\s*(?:public|private|protected|@GET|@POST|@PUT|@DELETE|@PATCH)\b)[\s\S]){0,2400})^\s*public [^(\n]*\(/gm,
        )) {
          const verb = annotations.match(/@(GET|POST|PUT|DELETE|PATCH)\b/)?.[1]
          if (!verb) continue
          const sub = annotations.match(/@Path\("([^"]+)"\)/)?.[1] || ''
          add(
            verb,
            ('/api/' + base + '/' + sub).replace(/\/+/g, '/').replace(/\/$/, ''),
            annotations.includes('@Deprecated'),
          )
        }
      }
    } else if (id === 'zscaler') {
      if (data.includes('.zslogin.net/oauth2/v1/token') && data.includes('client_credentials'))
        add('POST', '/oauth2/v1/token')
      for (const part of data.split(/^class /m)) {
        const prefix = part.match(/_zia_base_endpoint\s*=\s*"([^"]+)"/)?.[1]
        if (!prefix) continue
        for (const [, verb, path] of part.matchAll(
          /http_method\s*=\s*"(\w+)".{0,16}\s+api_url\s*=\s*format_url\(f"\{self\._zia_base_endpoint\}([^"]+)"/g,
        ))
          add(verb, prefix + path)
        for (const [, verb, url] of part.matchAll(
          /http_method\s*=\s*"(\w+)".{0,16}\s+api_url\s*=\s*format_url\(f"""([\s\S]*?)"""/g,
        )) {
          const path = url.replace(/\s/g, '').replace('{self._zia_base_endpoint}', prefix)
          if (path.startsWith('/')) add(verb, path)
        }
      }
    } else {
      for (const [, verb, path, rest] of data.matchAll(
        /<title>(GET|POST|PUT|PATCH|DELETE) (\/[^<\s]+)([^<]*)<\/title>/g,
      ))
        add(verb, '/api' + path, rest.includes('DEPRECATED'))
    }
  } else if (id === 'zscaler-roles') {
    if (
      text.includes('adminRolesEndpoint = "/zia/api/v1/adminRoles"') &&
      text.includes('Read(ctx, adminRolesEndpoint,')
    )
      add('GET', '/zia/api/v1/adminRoles')
  } else if (id === 'palo-alto-panorama') {
    if (text.includes('curl -X GET'))
      for (const [, path] of text.matchAll(/(\/restapi\/v[\d.]+\/Objects\/\w+)</g)) add('GET', path)
  } else if (id === 'crowdstrike-edr') {
    // Read the SDK declarations only. Never unpack or run the downloaded SDK.
    const contents = execFileSync(
      'tar',
      [
        '-xOf',
        '-',
        ...(process.platform === 'linux' ? ['--wildcards'] : []),
        'falconpy-main/src/falconpy/_endpoint/*.py',
      ],
      { input: text, maxBuffer: 32 * 1024 * 1024, encoding: 'utf8', windowsHide: true },
    )
    for (const [, method, path, desc] of contents.matchAll(
      /"(GET|POST|DELETE|PUT|PATCH)",\s*"(\/[^"]+)",\s*"([^"]*)"/g,
    ))
      add(method, path, /^deprecated/i.test(desc))
  } else if (id.startsWith('ping-') && id !== 'ping-identity') {
    const resource = id.slice(5)
    if (text.includes('GET {{apiPath}}/v1/environments/{{envID}}/' + resource + '<'))
      add('GET', '/v1/environments/{envID}/' + resource)
  } else if (id === 'duo-admin') {
    for (const [, method, path] of text.matchAll(
      /class="http-method">(GET|POST|DELETE|PUT|PATCH)<\/span> (\/admin\/[^<\s?]+)/g,
    ))
      add(method, path)
  } else if (id === 'ms-auth') {
    if (text.includes('POST /{tenant}/oauth2/v2.0/token')) add('POST', '/{tenant}/oauth2/v2.0/token')
  } else if (id === 'keycloak-auth') {
    if (text.includes('/realms/{realm-name}/protocol/openid-connect/token'))
      add('POST', '/realms/{realm-name}/protocol/openid-connect/token')
  } else if (id.startsWith('misp-')) {
    const controller = id.slice(5)
    for (const [, admin, action] of text.matchAll(/public function (admin_)?(add|index)\(/g))
      add(action === 'add' ? 'POST' : 'GET', (admin ? '/admin' : '') + '/' + controller + '/' + action)
  } else if (id === 'cisco-duo') {
    for (const [, verb, path] of text.matchAll(
      /json_api_call\(\s*['"](GET|POST|DELETE|PUT)['"],\s*['"](\/[^'"]+)['"]/g,
    ))
      add(verb, path)
  } else if (id === 'fleet') {
    for (const [, verb, path] of text.matchAll(
      /^`(GET|PATCH|PUT|POST|DELETE) (\/api\/[^?`\s]+)(?:\?[^`]*)?`/gm,
    ))
      add(verb, path)
  } else if (id === 'teleport') {
    for (const [, verb, path] of text.matchAll(/^\s*h\.(GET|POST|PUT|DELETE|PATCH)\("(\/[^"]+)"/gm))
      add(verb, path.startsWith('/webapi/') ? '/v1' + path : path)
  } else if (id.startsWith('opnsense')) {
    for (const [, method, module, controller, command] of text.matchAll(
      /"``(GET|POST|GET,POST)``","(\w+)","(\w+)","(\w+)"/g,
    ))
      for (const verb of method.split(',')) add(verb, '/api/' + module + '/' + controller + '/' + command)
  } else if (text.trimStart().startsWith('{')) {
    for (const [path, item] of Object.entries(JSON.parse(text).paths || {}))
      for (const [verb, op] of Object.entries(item))
        add(verb, path, op?.deprecated === true, op?.internal === true)
  } else {
    // Large generated OpenAPI YAML files can exceed 70 MB. Read only the paths block.
    let section = false,
      path,
      op
    for (const line of text.split('\n')) {
      if (/^paths:\s*$/.test(line)) {
        section = true
        continue
      }
      if (!section) continue
      if (/^\S/.test(line)) break
      const entry = /^  ['"]?(\/.*?)['"]?:\s*$/.exec(line)
      if (entry) {
        path = entry[1]
        op = undefined
        continue
      }
      const method = /^    (get|post|patch|put|delete|head):/.exec(line)
      if (method && path) {
        add(method[1], path)
        op = paths.at(-1)
      }
      if (op && /^      deprecated: true/.test(line)) op.deprecated = true
    }
  }
  assert.ok(paths.length, 'Unrecognized reference ' + id)
  return paths
}

for (const [id, url] of Object.entries(sources)) {
  const file = join(cache, id)
  const binary = url.startsWith('https://codeload.github.com/')
  try {
    if (!process.argv.includes('--cached')) {
      const response = await fetch(url, { signal: AbortSignal.timeout(90000), redirect: 'error' })
      assert.equal(response.status, 200)
      const body = binary ? Buffer.from(await response.arrayBuffer()) : await response.text()
      catalogs.set(id, parseSpec(id, body))
      writeFileSync(file, body)
    } else catalogs.set(id, parseSpec(id, readFileSync(file, binary ? undefined : 'utf8')))
  } catch (e) {
    console.warn(id, 'reference unavailable', e.message.slice(0, 90))
  }
}

// Optional method list from a disposable local SonarQube Community instance.
if (process.env.SONARQUBE_ENDPOINTS) {
  const body = readFileSync(process.env.SONARQUBE_ENDPOINTS, 'utf8')
  const { version } = JSON.parse(body)
  catalogs.set('sonarqube', parseSpec('sonarqube', body))
  sources.sonarqube = 'https://docs.sonarsource.com/sonarqube-community-build/extension-guide/web-api'
  console.log('SonarQube local API catalog', version)
}
if (process.env.CRIBL_ENDPOINTS) {
  const body = readFileSync(process.env.CRIBL_ENDPOINTS, 'utf8')
  catalogs.set('cribl', parseSpec('cribl', body))
  sources.cribl = 'https://docs.cribl.io/stream/api-reference/'
}
const prefixes = {
  auth0: '/api/v2',
  runzero: '/api/v1.0',
  jumpcloud: '/api/v2',
  'github-advanced-security': '/api/v3',
  'cisco-meraki': '/api/v1',
  cloudflare: '/client/v4',
  authentik: '/api/v3',
  'hashicorp-vault': '/v1',
  'sumo-logic': '/api',
  snyk: '/rest',
}
function reference(app, path, method) {
  if (app === 'jfrog-xray' && path.startsWith('/xray/api/v1/webhooks')) return ['jf-web', '']
  if (app === 'cybereason' && path === '/rest/classification/download') return ['cybereason-secops', '']
  if (app === 'cybereason' && ['/login.html','/rest/sensors/query','/rest/classification/update'].includes(path)) return ['cybereason-pack', '']
  if (app === 'darktrace' && method === 'POST' && path === '/intelfeed') return ['darktrace-admin', '']
  if (app === 'tanium' && path.startsWith('/api/v2/')) return ['tanium-xsoar', '']
  if (app === 'splunk-cloud' && path === '/2.0/rest/login/splunk') return ['inspect-login', '']
  if (app === 'palo-alto-panorama' && path === '/restapi/v11.0/Policies/SecurityPreRules') return ['pan-pre', '']
  if (app === 'cyberark') {
    if (path === '/PasswordVault/API/Users') return ['pvwa-users','/PasswordVault/API']
    if (path === '/PasswordVault/API/Platforms/Targets' ||
        /^\/PasswordVault\/API\/Platforms\/Targets\/[1-9]\d*\/PrivilegedSessionManagement$/.test(path))
      return ['pvwa-platforms','/PasswordVault/API']
    if (path === '/PasswordVault/API/UserGroups' || path.startsWith('/PasswordVault/API/UserGroups/')) return ['pvwa-ug','']
    if (path.startsWith('/PasswordVault/API/Auth/') || path.startsWith('/PasswordVault/WebServices/'))
      return ['pvwa-script', '/PasswordVault']
    if (path === '/PasswordVault/API/AccountGroups') return ['pvwa-groups', '/PasswordVault/API']
    if (path === '/PasswordVault/API/AutomaticOnboardingRules') return ['pvwa-onboard', '/PasswordVault/API']
    if (['/PasswordVault/API/Accounts', '/PasswordVault/API/Safes'].includes(path)) return ['pvwa-sdk', '']
  }
  if (app === 'trend-micro-vision-one' && path.startsWith('/beta/cloudPosture/customRules'))
    return ['tm-rules', '']
  if (app === 'cortex-xsoar' && path.startsWith('/xsoar/public/v1/')) {
    const ref = {
      jobs: 'xo8-jobs',
      lists: 'xo8-lists',
      incidentfields: 'xo8-incident-fields',
      settings: 'xo8-integrations',
    }[path.split('/')[4]]
    if (ref) return [ref, '']
  }
  if (app === 'rapid7' && path === '/idr/v1/rules') return ['idr-bifrost', '']
  if (app === 'wiz' && path === '/graphql' && catalogs.has('wiz-yaml')) return ['wiz-script', '']
  if (app === 'splunk-soar' && path.startsWith('/rest/decided_list/')) return ['splunk-lists', '']
  if (app === 'splunk-soar' && path === '/rest/asset') return ['sp-search', '']
  if (app === 'proofpoint' && !/\/(domains|features)$/.test(path)) return ['pf-api', '']
  if (app === 'exabeam') return [path === '/auth/v1/token' ? 'exa-token' : 'exa-rules', '']
  if (app === 'jfrog-xray' && path.startsWith('/xray/api/v2/events/')) return ['jf-get', '']
  if (app === 'jfrog-xray' && path === '/xray/api/v1/events') return ['jf-event', '']
  if (app === 'cortex-xsoar') {
    if (path === '/settings/integration/search') return ['dem-xsoar', '']
    if (catalogs.get('dem-down')?.some((r) => r.path === path)) return ['dem-down', '']
  }
  if (
    app === 'trend-micro-vision-one' &&
    catalogs.get('tm-mcp')?.some((r) => r.path === path && r.method === method)
  )
    return ['tm-mcp', '']
  if (app === 'bitdefender-gravityzone') {
    if (
      path === '/api/v1.1/jsonrpc/policies' &&
      catalogs.get('gzc-svc')?.some((r) => r.path === '/api/v1.0/jsonrpc/policies')
    )
      return ['gz-detail', '']
    if (['/api/v1.0/jsonrpc/push', '/api/v1.0/jsonrpc/integrations'].includes(path)) return ['gzc-svc', '']
  }
  if (app === 'security-onion') {
    if (path === '/connect/info/') return ['so-conn8', '']
    if (path === '/login' && catalogs.has('so-login')) return ['so-nginx', '']
  }
  if (app === 'wiz' && path === '/oauth/token' && catalogs.has('wiz-read8')) return ['wiz-auth8', '']

  if (app === 'imperva' && ['/api/prov/v1/sites/incapRules/list', '/api/prov/v1/sites/dataCenters/list'].includes(path))
    return ['imperva-cli', '']
  if (app === 'imperva' && ['/api/prov/v1/account', '/api/prov/v1/sites/status'].includes(path))
    return ['imperva-go', '']
  if (app === 'trend-micro-vision-one' && path === '/v3.0/iam/accounts' && method === 'GET')
    return ['tm-accounts', '']
  if (app === 'recorded-future') {
    if (path.startsWith('/fusion/v3/files/')) return [method === 'HEAD' ? 'record-stat' : 'record1', '']
    if (path.startsWith('/list/')) return ['record-' + path.split('/').at(-1), '']
  }
  if (app === 'splunk-soar') {
    const page = {
      '/rest/cef': 'sps2',
      '/rest/version': 'sps3',
      '/rest/container_status': 'sps4',
      '/rest/severity': 'sps5',
      '/rest/system_settings/labels': 'sps6',
    }[path]
    if (page) return [page, '']
  }
  if (
    app === 'onepassword' &&
    path.startsWith('/scim/') &&
    catalogs.get('scim-rfc')?.some((op) => op.method === method && op.path === path.slice(5))
  )
    return ['one1', '']
  if (app === 'cisco-umbrella') return [path === '/auth/v2/token' ? 'umb-token' : 'umb-scopes', '']
  if (app === 'sentinelone') return ['s1-index', '']
  if (app === 'mimecast' && path === '/oauth/token') return ['mime-start', '']
  if (app === 'delinea-secret-server' && path === '/oauth2/token') return ['delin', '']
  if (app === 'cato-networks' && path === '/api/v1/graphql2') return ['cato-url', '']
  if (app === 'splunk-soar' && path === '/rest/ph_user') return ['splsoar1', '']
  if (app === 'bitdefender-gravityzone' && path.endsWith('/jsonrpc/companies')) return ['gravityco', '']
  const single = {
    axonius: 'ax-py',
    illumio: 'illumio-go2',
    'barracuda-waf': 'barr-schema',
    'cisco-secure-firewall': 'cisco1',
    checkpoint: 'check1',
    fortimanager: 'forti1',
    rubrik: 'rubrik1',
    opencti: 'opencti1',
    beyondtrust: 'beyond1',
    kandji: 'iru',
    semgrep: 'semgrep-v1',
  }
  if (single[app]) return [single[app], '']
  if (app === 'snyk' && path.startsWith('/v1/')) return ['snyk-spec', '/v1']
  if (app === 'tines' && path.endsWith('/members')) return ['tines1', '']
  if (app === 'proofpoint' && /\/(domains|features)$/.test(path)) return ['proof1', '']
  if (app === 'splunk-enterprise' && path === '/services/data/indexes') return ['splidx', '']
  if (app === 'sailpoint') {
    const source = {
      '/transforms/v1': 'sail-gt',
      '/workgroups/v1': 'sail-gg',
      '/segments/v1': 'sail-gs',
      '/oauth/token': 'sail-auth',
    }[path]
    if (source) return [source, '']
  }
  if (app === 'mimecast') {
    if (path.startsWith('/api/directory/')) return ['mime-userandgroupmanagement', '']
    if (
      path.startsWith('/api/policy/') ||
      path.startsWith('/policy-management/') ||
      path.startsWith('/api/ttp/')
    )
      return ['mime-policymanagement', '']
  }
  if (app === 'carbon-black') {
    if (path.includes('/reputations/')) return ['cb6', '']
    const ref = [
      '/policyservice/',
      '/appservices/v6/',
      '/asset_groups/',
      '/data_forwarder/',
      '/threathunter/feedmgr/',
      '/appservices/',
      '/device_control/',
      '/threathunter/watchlistmgr/',
    ].findIndex((prefix) => path.startsWith(prefix))
    if (ref >= 0) return ['cb' + (ref + 1), '']
  }
  if (app === 'jfrog-xray') {
    if (path.includes('/ignore_rules'))
      return [method === 'POST' ? 'xray1' : path.endsWith('/ignore_rules') ? 'xray2' : 'xray3', '']
    const ref = {
      '/xray/api/v1/curation/policies': 'xray0',
      '/xray/api/v2/policies': 'xray4',
      '/xray/api/v2/watches': 'xray5',
    }[path]
    if (ref) return [ref, '']
  }
  if (app === 'qualys') {
    const page = [
      'asset/group/',
      'search_list/dynamic/',
      'user_list.php',
      'am/tag',
      'network/',
      'auth/unix/',
      'schedule/scan/',
      'report_template_list.php',
      'option_profile/',
      'search_list/static/',
    ].findIndex((suffix) => path.endsWith('/' + suffix))
    if (page >= 0) return ['qualys' + (page + 1), '']
  }

  if (app === 'pfsense') return ['pfsense', '']
  if (app === 'defender-endpoint') {
    if (path.startsWith('/beta/')) return ['microsoft-intune', '/beta']
    const page =
      {
        '/api/DeviceAuthenticatedScanDefinitions': 'm1',
        '/api/libraryfiles': 'm2',
        '/api/machines': 'm4',
        '/api/indicators': 'm5',
      }[path] ?? (path.startsWith('/api/machines/') ? 'm3' : null)
    if (page) return ['page-' + page, '']
  }
  if (app === 'onelogin') {
    const page =
      {
        '/api/1/privileges': 'op',
        '/api/2/roles': 'or',
        '/api/2/branding/brands': 'ob',
        '/api/2/mappings': 'om',
        '/api/2/apps': 'one',
        '/auth/oauth2/v2/token': 'otok',
      }[path] ?? (path.endsWith('/rules') ? 'oar' : null)
    if (page) return ['page-' + page, '']
  }
  if (app === 'tines') {
    const page = {
      user_credentials: 'credentials',
      global_resources: 'resources',
      stories: 'doc',
      tags: 'tags',
      teams: 'teams',
      folders: 'folders',
    }[path.split('/').at(-1)]
    if (page) return ['tines-' + page, '']
  }
  if (app === 'bitdefender-gravityzone' && catalogs.get('gravity-public')?.some((r) => r.path === path))
    return ['gravity-public', '']
  if (app === 'auth0' && path === '/oauth/token') return ['auth0-token', '']
  if (app === 'prisma-cloud' && path === '/login') return ['page-prisma', '']
  if (app === 'google-secops' && path === '/token') return ['google-auth', '']
  if (app === 'akamai' && path === '/client-list/v1/lists') return ['akamai-lists', '']
  if (app === 'ping-identity' && path.endsWith('/as/token')) return ['page-ping', '']
  if (app === 'hackerone' && path.startsWith('/v1/me/')) return ['page-hacker', '']
  if (app === 'twingate' && path === '/api/graphql/') return ['twingate-api', '']
  if (app === 'sophos-central' && ['/whoami/v1', '/api/v2/oauth2/token'].includes(path))
    return ['sophos-intro', '']
  if (['splunk-cloud', 'splunk-enterprise'].includes(app)) {
    if (path.startsWith('/services/search/')) return ['splsearch', '']
    if (path === '/services/server/info') return ['splsys', '']
    if (path.startsWith('/services/apps/local/')) return ['splapp', '']
    if (path.startsWith('/services/licenser/pools/')) return ['spllic', '']
    if (path.startsWith('/servicesNS/admin/splunk_httpinput/data/inputs/http/')) return ['splinp', '']
    if (/^\/services\/(authentication|authorization)\//.test(path)) return ['spl-access', '']
  }
  if (app === 'servicenow') return ['snow', '']
  if (app === 'tenable-vm') {
    if (path.startsWith('/scanners/'))
      return [path.includes('agent-groups') ? 'ten-agent-groups' : 'ten-agent-exclusions', '']
    return [catalogs.get('ten-vm')?.some((r) => r.path === path) ? 'ten-vm' : 'ten-settings', '']
  }
  if (app === 'f5-distributed-cloud') return ['f5-' + path.split('/')[5]?.replace(/s$/, ''), '']
  if (app === 'cortex-xdr') {
    if (path.startsWith('/platform/notifications/')) return ['xdr-platform-notifications', '']
    if (path.startsWith('/platform/integration/')) return ['xdr-platform-external-application', '']
    return ['xdr-cortex-platform', '']
  }
  if (app === 'splunk-cloud' && path.includes('/adminconfig/v2/')) return ['splunk-acs', '']
  if (app === 'rapid7' && path.startsWith('/api/3/')) return ['rapid7v3', '']
  if (app === 'thehive') return ['hive-v1', '']
  if (app === 'cribl')
    return ['cribl', path.startsWith('/api/v1/m/default/') ? '/api/v1/m/default' : '/api/v1']
  if (app === 'automox') return ['automox', '/api']
  if (app === 'jamf')
    return path.startsWith('/JSSResource/') ? ['jamf-classic', '/JSSResource'] : ['jamf-pro', '/api']
  const sdks = {
    'cisco-ise': 'ise-sdk',
    'sysdig-secure': 'sysdig-sdk',
    'orca-security': 'orca-sdk',
    'aqua-security': 'aqua-sdk',
    'vectra-ai': 'vectra-sdk',
    netskope: 'netskope-sdk',
  }
  if (sdks[app]) return [sdks[app], '']

  if (app === 'zscaler' && path === '/zia/api/v1/adminRoles') return ['zscaler-roles', '']
  if (app === 'palo-alto-panorama' && path.includes('/Policies/')) return []
  if (app === 'jumpcloud' && !path.startsWith('/api/v2/')) return ['jumpcloud-1', '/api']
  if (app === 'cisco-duo') return ['duo-admin', '']
  if (app === 'akamai') {
    const match = [
      ['cloudlets', '/cloudlets/v3'],
      ['dns', '/config-dns/v2'],
      ['edge', '/edgeworkers/v1'],
      ['net', '/network-list/v2'],
    ].find(([, prefix]) => path.startsWith(prefix + '/'))
    if (match) return ['akamai-' + match[0], match[1]]
  }
  if (app === 'misp' && /^\/(admin\/)?(galaxies|roles|tags|users)\/(index|add)$/.test(path))
    return ['misp-' + path.split('/').at(-2), '']
  if (app === 'ping-identity' && sources['ping-' + path.split('/').at(-1)])
    return ['ping-' + path.split('/').at(-1), '']
  if (app === 'ping-identity') return ['ping-identity', '/v1']
  if (app === 'keycloak' && path.startsWith('/realms/')) return ['keycloak-auth', '']
  if (
    ['microsoft-entra-id', 'microsoft-intune', 'microsoft-sentinel', 'defender-endpoint'].includes(app) &&
    path.endsWith('/oauth2/v2.0/token')
  )
    return ['ms-auth', '']
  if (app === 'security-onion' && path === '/login') return []
  if (app === 'github-advanced-security' && path.includes('/custom-repository-roles'))
    return ['github-enterprise', '/api/v3']
  if (app === 'sailpoint' && path.startsWith('/v2026/')) return ['sailpoint-2026', '/v2026']
  if (app === 'opnsense' && !path.startsWith('/api/unbound/')) return ['opnsense-' + path.split('/')[2], '']
  if (app === 'elastic-security' || app === 'security-onion') {
    if (path.startsWith('/_')) return ['elastic-spec', '']
    if (path.startsWith('/api/timeline')) return ['elastic-timeline', '']
    if (!path.startsWith('/api/detection_engine')) return ['elastic-kibana', '']
  }
  if (app === 'microsoft-sentinel' && path.includes('Microsoft.Insights/workbooks'))
    return ['ms-workbooks', '']
  if (app === 'microsoft-sentinel' && path.includes('/savedSearches')) return ['ms-operational', '']
  if (
    app === 'microsoft-sentinel' &&
    !path.includes('/Microsoft.SecurityInsights/') &&
    path.includes('/workspaces/')
  )
    return ['ms-workspace', '']
  if (app === 'datadog' && path.startsWith('/api/v1/')) return ['datadog-v1', '']
  if (app === 'microsoft-sentinel' && path.endsWith('api-version=2025-10-01-preview'))
    return ['sentinel-preview', '']
  if (['microsoft-entra-id', 'microsoft-intune'].includes(app)) {
    if (path.startsWith('/beta/')) return ['microsoft-intune', '/beta']
    if (path.startsWith('/v1.0/')) return ['microsoft-entra-id', '/v1.0']
    return []
  }
  if (app === 'sailpoint')
    return path.startsWith('/beta/') ? ['sailpoint-beta', '/beta'] : ['sailpoint', '/v3']
  if (app === 'security-onion' && path.startsWith('/api/detection_engine/')) return ['elastic-security', '']
  return [app, prefixes[app] || '']
}
function check(app, route) {
  const [method, raw] = route.split(' ')
  assert.ok(
    raw?.startsWith('/') && !/\/(undefined|null|NaN)(?:[/?]|$)/.test(raw),
    'Invalid route: ' + app + ' ' + route,
  )
  const [id, base] = reference(app, raw, method)
  const catalog = catalogs.get(id)
  if (!catalog || !raw.startsWith(base + '/')) return { route, state: 'unverified' }
  let normalized = raw.split('?')[0].slice(base.length)
  if (id === 'splinp') normalized = normalized.replace('/servicesNS/admin/splunk_httpinput/', '/services/')
  if (app === 'cortex-xdr') normalized = normalized.replace(/\/$/, '')
  const parts = normalized.split('/').slice(1)
  if (app === 'opnsense') parts[3] = parts[3]?.replace(/[A-Z]/g, (m) => '_' + m.toLowerCase())
  if (app === 'hashicorp-vault' && normalized === '/identity/entity-alias/id') parts.push('')
  const matches = catalog.filter(
    (row) =>
      row.method === method &&
      row.parts.length === parts.length &&
      row.parts.every(
        (part, i) =>
          part === parts[i] ||
          (app === 'microsoft-sentinel' && part.toLowerCase() === parts[i]?.toLowerCase()) ||
          (parts[i] && /^(?:\{[^{}]+\}|:[\w-]+)$/.test(part)),
      ),
  )
  if (
    app === 'ibm-qradar' &&
    !catalogs
      .get('qradar-20')
      ?.some((row) => matches.some((m) => m.path === row.path && row.method === method))
  )
    return { route, state: 'review', source: 'qradar-20' }
  const hit = matches.find((row) => row.path === raw.split('?')[0].slice(base.length)) ?? matches[0]
  if (!hit) return { route, state: 'review', source: id }
  return {
    route,
    state: hit.deprecated ? 'deprecated' : hit.internal ? 'internal' : 'matched',
    source: id,
    template: hit.path,
  }
}
const apps = appIds.map((id) => {
  const rows = records.filter((r) => r.id.startsWith(id + '/'))
  const methods = [...new Set(rows.flatMap((r) => r.endpoints))].sort()
  const routes = methods.map((route) => ({
    ...check(id, route),
    configs: rows.filter((r) => r.endpoints.includes(route)).map((r) => r.id.slice(id.length + 1)),
  }))
  const manifest = yaml.load(readFileSync(join(root, id, 'manifest.yaml'), 'utf8'))
  assert.equal(rows.length, manifest.pipeline.configurationTypes.length)
  return {
    id,
    name: manifest.name,
    configs: rows.length,
    traced: rows.filter((r) => r.endpoints.length).length,
    routes,
    nonHttp: rows
      .filter((r) => r.nonHttp)
      .map((r) => ({ configTypeId: r.id.slice(id.length + 1), ...r.nonHttp })),
  }
})
function link(url) {
  const match =
    /^https:\/\/codeload\.github\.com\/([^/]+\/[^/]+)\/tar\.gz\/(?:refs\/(?:tags|heads)\/)?(.+)$/.exec(url)
  return match ? 'https://github.com/' + match[1] + (match[2] === 'HEAD' ? '' : '/tree/' + match[2]) : url
}
const report = {
  recorded: new Date().toISOString(),
  sources: Object.fromEntries([...catalogs.keys()].map((k) => [k, link(sources[k])])),
  apps,
}
const totals = apps
  .flatMap((a) => a.routes)
  .reduce((sum, r) => ({ ...sum, [r.state]: (sum[r.state] || 0) + 1 }), {})
console.log(apps.length, 'apps', records.length, 'configurations', catalogs.size, 'references', totals)
writeFileSync(
  resolve(process.argv.slice(2).find((arg) => !arg.startsWith('--')) || 'api-review.json'),
  JSON.stringify(report, null, 2) + '\n',
)
if (catalogs.size !== Object.keys(sources).length || totals.deprecated || totals.review) process.exitCode = 1
