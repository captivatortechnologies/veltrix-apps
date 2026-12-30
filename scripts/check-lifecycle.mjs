// Offline lifecycle probes. Bundle the same entry points the app manifests declare.
// No credentials or network. These cases cover handler contracts and missing
// prerequisites. Use provider-specific fixtures for successful mutations.
import { generateKeyPairSync } from 'node:crypto'
import { EventEmitter } from 'node:events'
import { build } from 'esbuild'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { createRequire } from 'node:module'
import { runInNewContext } from 'node:vm'
import { isIP, isIPv4, isIPv6 } from 'node:net'
import { fileURLToPath } from 'node:url'
import yaml from 'js-yaml'

const root = fileURLToPath(new URL('../apps/', import.meta.url))
const read = file => yaml.load(readFileSync(file, 'utf8'))
const kinds = ['deploy', 'rollback', 'healthCheck', 'driftDetect', 'getStatus']
const native = createRequire(import.meta.url)
// The default report uses service outages. A separate run can check permission denial.
const httpStatus = Number(process.env.LIFECYCLE_HTTP_STATUS || '503')
if (![403,429,503].includes(httpStatus)) throw Error('Expected a 403, 429 or 503 failure scenario')
const records = []
const failures = []
const targets = process.argv.slice(2)
// These handlers explicitly report that no drift read is supported.
// Exercise their health path separately. Never count it as a drift request.
const unsupported = new Set([
  'cortex-xdr/hash-exceptions', 'microsoft-entra-id/terms-of-use-agreements',
  ...['firewall-access','soc-users','suricata-rules','zeek-config'].map(t=>'security-onion/'+t),
])
const folders = readdirSync(root).filter(f => !f.startsWith('.') && (!targets.length || targets.includes(f)))
if (!folders.length) throw Error('No apps selected')

// Some reads need more than an identity field. Retry only handlers that
// returned before reaching transport, with an isolated deployment fixture.
let signingKey
function completeFixture(ctx, template, latest, offline) {
  const fields = ctx.canvas.items[0].fields
  for (const group of template.item?.groups ?? template.sections) {
    for (const f of group.fields) {
      const key = f.key
      if (fields[key] !== '' && !Array.isArray(fields[key])) continue
      const opt = f.options?.[0]
      if (Array.isArray(fields[key])) fields[key] = [opt?.value ?? 'example']
      else if (f.fieldType === 'number') fields[key] = 1
      else if (opt) fields[key] = opt.value ?? opt
      else if (/json|payload|metadata|document|properties/i.test(key)) fields[key] = '{"name":"example"}'
      else if (/repository|^repo$/i.test(key)) fields[key] = 'example/project'
      else if (/host|domain/i.test(key)) fields[key] = 'vendor.invalid'
      else if (/url|uri/i.test(key)) fields[key] = 'https://vendor.invalid'
      else if (/email/i.test(key)) fields[key] = 'user@example.invalid'
      else if (/^ip(Address)?$/i.test(key)) fields[key] = '192.0.2.1'
      else fields[key] = 'example'
    }
  }
  if (ctx.appId === 'google-secops') {
    // Ephemeral test-only signer for the service account client. Never stored.
    signingKey ??= generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({ format: 'pem', type: 'pkcs8' })
    ctx.credential.password = JSON.stringify({ client_email:'local@example.invalid', private_key:signingKey, token_uri:'https://vendor.invalid/token' })
  }
  if (ctx.appId === 'cloudflare') {
    ctx.settings.account_id = 'a'.repeat(32)
    ctx.credential.username = ctx.settings.account_id
  }
  if (ctx.appId === 'pfsense' || ctx.appId === 'cribl') ctx.credential.apiToken = ''
  if (ctx.appId === 'wazuh' && ['custom-rules', 'custom-decoders'].includes(ctx.configTypeId)) {
    fields.filename = 'example.xml'
    if (ctx.configTypeId === 'custom-rules') fields.rulesXml = '<group name="example,"></group>'
    else fields.decodersXml = '<decoder name="example"></decoder>'
  }
  const overrides = {
    'cloud-governance': () => {
      ctx.db = { $queryRawUnsafe: offline }
      ctx.component.type = ['aws-account']
      ctx.component.hostname = '123456789012'
      ctx.canvas.items[0].fields = {
        policies:{ name:'stopped-ec2', resource:'ec2', enforcement:'ask', filters:'[{"type":"value","key":"State.Name","value":"stopped"}]', actions:'[{"type":"mark-for-op","op":"stop","days":7}]' },
        exceptions:{ policy:'stopped-ec2',resourceId:'i-0abc',reason:'sample',approver:'test@example.invalid',expiresAt:'2999-01-01' },
        'policy-packs':{ name:'example',policies:['stopped-ec2'] },
        schedules:{ policy:'stopped-ec2',cron:'0 6 * * 1',enabled:true,enforcement:'ask' },
      }[ctx.configTypeId]
    },
    velociraptor: () => { ctx.credential.certificate = 'offline'; fields.metadata = { team:'qa' } },
    automox: () => { ctx.credential.username = '12345' },
    axonius: () => { fields.overrides = '{"enabled":true}' },
    'cisco-meraki': () => { fields.rules = '[{"policy":"deny","protocol":"any","type":"host","value":"vendor.invalid"}]' },
    'crowdstrike-edr': () => { fields.cloudProvider = 'aws' },
    fleet: () => { fields.teamId = '1' },
    'github-advanced-security': () => Object.assign(fields,{repository:'example/project',rules:'[{"type":"deletion"}]',conditions:'{}',bypass_actors:'[]'}),
    'google-secops': () => { fields.processors = '[{"name":"sample"}]' },
    illumio: () => { fields.labelsJson = '[]' },
    imperva: () => Object.assign(fields,{aclId:'api.acl.blacklisted_ips',ruleId:'api.threats.sql_injection'}),
    'microsoft-entra-id': () => Object.assign(fields,{method:'fido2',licenses:'[{"skuId":"00000000-0000-0000-0000-000000000001"}]'}),
    'okta-identity': () => {
      // Valid synthetic references let the link handlers reach the offline transport.
      if (ctx.configTypeId === 'group-push')
        return Object.assign(fields,{appId:'0oaExample',sourceGroupId:'00gExample',targetGroupId:'downstream'})
      if (ctx.configTypeId === 'app-user-assignments')
        return Object.assign(fields,{appId:'0oaExample',userId:'00uExample'})
      if (ctx.configTypeId === 'app-scope-grants')
        return Object.assign(fields,{appId:'0oaExample',scopeId:'okta.orgs.read'})
      Object.assign(fields,{schemaType:'user',attributesJson:'{"example":{"type":"string"}}'})
    },
    'orca-security': () => {
      if (ctx.configTypeId === 'business-units') Object.assign(fields,{filterType:'cloud_providers',filterValues:['aws']})
    },
    onelogin: () => { fields.appId = '123' },
    'prisma-cloud': () => { fields.defaultPoliciesEnabled = '{}' },
    rapid7: () => { fields.rule_id = '123' },
    sailpoint: () => {
      if(ctx.configTypeId==='mfa-configs') fields.method='duo-web'
      if(ctx.configTypeId==='correlation-configs') Object.assign(fields,{sourceId:'source-1',attributes:'[{"property":"email","value":"workEmail"}]'})
      fields.setting = 'access-request-config'; fields.config = '{}' },
    semgrep: () => Object.assign(ctx.settings,{deployment_slug:'example'}),
    'splunk-soar': () => { ctx.connectivity = {hostname:'vendor.invalid',port:'443'} },
    tanium: () => { fields.questionId = '' },
    wiz: () => Object.assign(fields,{categories:'[]',query:'{}',scope_query:'{}'}),
  }
  overrides[ctx.appId]?.()
  latest.rollbackData = {
    previous:[{ itemId:'sample', name:'example', serverId:'123', ruleId:'123', id:'123' }],
    entries:[{ itemId:'sample', reportId:'123', ruleId:'123' }],
    externalIds:{sample:{externalId:'123'}},
  }
  if(ctx.appId==='trend-micro-vision-one' && ctx.configTypeId==='custom-compliance-rules'){
    Object.assign(fields,{ruleId:'example',name:'example',description:'example',provider:'aws',categories:['security'],riskLevel:'HIGH',service:'S3',resourceType:'bucket',attributes:'[{"name":"example","path":"$.example"}]',eventRules:'[{"description":"example","conditions":{"all":[]}}]'})
    latest.rollbackData.previous=[{itemId:ctx.canvas.items[0].id,name:'example',createdId:'example',prior:null}]
  }
  if(ctx.appId==='mimecast' && ctx.configTypeId==='web-security-policy'){
    fields.urls='block domain vendor.invalid'
    fields.policyId='example'
    latest.rollbackData.entries=[{itemId:ctx.canvas.items[0].id,id:'example',name:fields.description}]
  }
  return { ...ctx, platform: { listComponents:async()=>[ctx.component], getLatestDeployment:async()=>latest } }
}

async function probe(folder) {
  const dir = join(root, folder)
  const manifest = read(join(dir, 'manifest.yaml'))
  const types = manifest.pipeline.configurationTypes
  const imports = types.flatMap((type,i) => kinds.map(kind =>
    'export {default as ' + kind + i + '} from ' + JSON.stringify('./'+type.handlers[kind])))
  const bundle = await build({
    stdin: { contents: imports.join('\n'), resolveDir: dir },
    // Keep the real Velociraptor adapter up to the gRPC boundary.
    external:['@grpc/grpc-js','@grpc/proto-loader'], supported:{'dynamic-import':false},
    bundle: true, write: false, platform: 'node', format: 'cjs', logLevel: 'silent',
  })
  const mod = { exports: {} }
  const traceMod = { exports: {} }
  let httpRequests = 0
  let requests = 0
  // Optional endpoint inventory. All requests remain inside the offline transport.
  // Strip hosts, query values and credentials. Never inspect bodies or headers.
  let observed = new Set()
  let trace = false
  let traceType = ''
  // Record only operation names. No SQL, XML payloads, VQL or credentials leave the fixture.
  const commands = new Set()
  function traceGmp(_options, connected) {
    if (!trace || folder !== 'greenbone') return offline()
    const socket = new EventEmitter()
    socket.end = socket.destroy = () => {}
    socket.write = xml => {
      const command = /^<([a-z_]+)\b/.exec(xml)?.[1]
      if (!command) throw Error('Invalid GMP request')
      if (command !== 'authenticate') commands.add(command)
      // Allow authentication only. Never invent a successful data read or mutation.
      const status = command === 'authenticate' ? 200 : 503
      queueMicrotask(() => socket.emit('data', Buffer.from(
        '<' + command + '_response status="' + status + '" status_text="fixture"/>'
      )))
    }
    queueMicrotask(connected)
    return socket
  }
  // Simulate authentication and specific inventories solely in the isolated trace.
  // Do not count these synthetic replies toward lifecycle or vendor evidence.
  const traceReply = (input, init) => {
    if (!trace) return
    const url = new URL(input?.url || input,'https://vendor.invalid')
    if (folder === 'jfrog-xray' && init?.method === 'GET') {
      const missing = {webhooks:'/xray/api/v1/webhooks/example','custom-issues':'/xray/api/v2/events/example','ignore-rules':'/xray/api/v1/ignore_rules/123'}
      if (missing[traceType] === url.pathname) return Response.json({message:'Fixture resource not found'}, {status:404})
    }
    if (folder === 'cyberark' && init?.method === 'GET') {
      if (traceType === 'cyberark-platform-session-policy' && url.pathname === '/PasswordVault/API/Platforms/Targets')
        return Response.json({Platforms:[{PlatformID:'example',ID:81}],Total:1})
      if (traceType === 'cyberark-vault-groups' && url.pathname === '/PasswordVault/API/UserGroups')
        return Response.json({UserGroups:[{groupName:'example',id:7}],Total:1})
    }
    if (!/\/(?:oauth2?(?:\/v2\.0|\/v1)?\/token|as\/token|token|auth|api_login|auth\/login|login|sessions\/web|auth\/v[12]\/token|auth\/jwt|login\.html|auth\/CyberArk\/Logon)\/?$/i.test(url.pathname)) return
    if (folder === 'cyberark' && url.pathname === '/PasswordVault/API/Auth/CyberArk/Logon') return Response.json('offline')
    const payload = { access_token:'offline', token_type:'Bearer', expires_in:3600, token:'offline', jwt:'offline', sid:'offline', session:'offline', data:{token:'offline'} }
    if (folder === 'barracuda-waf') payload.key = 'offline'
    return new Response(JSON.stringify(payload), {status:200, headers:{'Content-Type':'application/json','Set-Cookie':'__Host-session=offline; Secure; Path=/'}})
  }
  function observe(input, options = {}) {
    if (!process.env.ENDPOINT_REPORT) return
    try {
      const url = typeof input === 'string' || input instanceof URL ? new URL(input, 'https://vendor.invalid') :
        new URL(input?.url || input?.path || '/', 'https://vendor.invalid')
      const method = (options?.method ?? input?.method ?? 'GET').toUpperCase()
      if (!['GET','HEAD','POST','PATCH','PUT','DELETE'].includes(method)) return
      const version = url.searchParams.get('api-version')
      observed.add(method+' '+url.pathname+(version && /^[0-9.-]+(?:-preview)?$/.test(version)?'?api-version='+version:''))
    } catch {}
  }
  const network = (input, options) => {
    observe(input, options)
    // Exercise create paths with explicit empty inventories, never a failed read.
    if (trace && input.method === 'GET' && typeof options === 'function') {
      const path = input.path?.split('?')[0]
      const empty = folder === 'tanium' && traceType === 'computer-groups' && path === '/api/v2/groups' ? { data: [] }
        : folder === 'darktrace' && ['tags','intelfeed'].includes(traceType) && path === '/' + traceType ? [] : null
      if (empty) {
        const req = new EventEmitter()
        req.end = () => queueMicrotask(() => {
          const res = Object.assign(new EventEmitter(), {statusCode:200,headers:{}})
          options(res)
          res.emit('data', Buffer.from(JSON.stringify(empty)))
          res.emit('end')
        })
        return req
      }
    }
    if (trace && folder === 'cybereason' && input.method === 'POST' && input.path === '/login.html' && typeof options === 'function') {
      const req = new EventEmitter()
      req.write = () => true
      req.end = () => queueMicrotask(() => {
        const res = Object.assign(new EventEmitter(), {
          statusCode: 302, headers: { location: '/', 'set-cookie': ['JSESSIONID=offline; Secure; Path=/'] },
        })
        options(res)
        res.emit('end')
      })
      return req
    }
    return offline()
  }
  const offline = () => { requests++; throw Error('Offline test') }
  const silent = () => {}
  const local = name => {
    const key = name.replace(/^node:/,'')
    if (key === '@grpc/proto-loader') return { loadSync: () => ({}), fromJSON: () => ({}) }
    if (key === '@grpc/grpc-js') return {
      credentials: { createSsl: () => ({}) },
      loadPackageDefinition: () => ({ proto: { API: class {
        Query() { if (trace) commands.add('/proto.API/Query'); offline() }
        close() {}
      } } }),
    }
    if (key === 'process') return { env: {}, platform: process.platform, versions: process.versions }
    if (key === 'net') return { isIP, isIPv4, isIPv6, connect: offline, createConnection: offline }
    if (['crypto','buffer','util','path','url','zlib','assert','events','stream','querystring','string_decoder'].includes(key)) return native(name)
    if (key === 'tls' && folder === 'greenbone') return { connect: traceGmp }
    if (['http','https','tls'].includes(key)) return { request: network, get: network, connect: offline, Agent: class {} }
    throw Error('Unsupported offline module '+name)
  }
  const instantiate = mod => runInNewContext(bundle.outputFiles[0].text, {
    __dirname: dir, module: mod, exports: mod.exports, require: local,
    console: { log: silent, warn: silent, error: silent, debug: silent, info: silent },
    URL, URLSearchParams, Buffer, TextEncoder, TextDecoder, crypto: globalThis.crypto,
    // No network in this harness. Preserve the retry sequence without sleeping
    // through vendor backoff intervals in the HTTP 429 contract test.
    setTimeout: httpStatus===429 ? (callback,ms,...args)=>setTimeout(callback,Math.min(ms,10),...args) : setTimeout,
    clearTimeout, AbortController, AbortSignal, Headers, Response, Request, btoa, atob,
    fetch: async (url, init) => { observe(url, init); if(trace){const reply=traceReply(url,init); if(reply) return reply}; httpRequests++; requests++; return new Response(JSON.stringify({error:httpStatus===403?'forbidden':httpStatus===429?'rate limited':'unavailable'}), {status:httpStatus}) },
  })
  instantiate(mod)
  if (process.env.ENDPOINT_REPORT) instantiate(traceMod)
  for (const [i,type] of types.entries()) {
    const id = folder+'/'+type.id
    const template = read(join(dir,type.canvasTemplate))
    const fields = Object.fromEntries((template.item?.groups ?? template.sections).flatMap(group =>
      group.fields.map(f => [f.key,f.defaultValue ?? (['tags','multiselect','remote-multiselect','keyvalue','files'].includes(f.fieldType) ? [] : '')])))
    if (template.item?.identityField) fields[template.item.identityField] = 'example'
    const item = { id:'sample', name:'Sample', fields }
    const canvas = { id:'history', canvasId:'sample', version:1, name:'Sample', toolType:folder, entityType:type.id, items:[item], sections:[item], snapshot:{} }
    const component = { id:'offline', hostname:'vendor.invalid', type:type.targets?.componentTypes ?? [folder], toolId:folder, port:'443' }
    const context = { appId:folder, configTypeId:type.id, customerId:'local', settings:{},
      user:{id:'user',email:'test@example.invalid',name:'Tester'}, environment:{id:'stage',name:'Staging'},
      component, credential:null, canvas, deployedConfig:canvas, targetVersion:canvas, previousConfig:null,
      connectivity:null, connectivityProvider:null, strategy:'DIRECT', rollbackData:null }
    const entry = { id }
    observed = new Set()
    commands.clear()
    for (const kind of [...kinds,'recovery','outage']) {
      httpRequests = 0
      requests = 0
      const recovered = kind === 'recovery'
      const latest = { id:'run', status:'SUCCEEDED', healthScore:100, completedAt:'2026-01-01T12:00:00Z', startedAt:'2026-01-01T11:59:00Z', artifacts:{} }
      const platform = { listComponents:async()=>[component], getLatestDeployment:async()=>recovered?latest:null }
      try {
        const outage = kind === 'outage'
        const handler = recovered ? 'getStatus' : outage ? 'driftDetect' : kind
        const fixture = structuredClone(context)
        if (outage) {
          fixture.settings = {
            api_host:'vendor.invalid', org_key:'example', elasticsearch_url:'https://vendor.invalid',
            subscription_id:'example', resource_group:'sample', workspace_name:'sample',
            api_endpoint:'https://vendor.invalid', scope_id:'example', zpa_customer_id:'12345',
            org_domain:'vendor.invalid', stack_host:'vendor.invalid',
            host:'vendor.invalid', console_host:'vendor.invalid', api_url:'https://vendor.invalid',
            tenant:'example', tenant_id:'example', project_id:'example', instance_id:'example',
            account_id:'example', organization_id:'example', org_id:'example', base_url:'https://vendor.invalid',
          }
          fixture.credential = { id:'local', name:'Offline', username:'example', password:'example', apiToken:'example' }
        }
        let result = await mod.exports[handler+i]({ ...fixture, platform })
        if (outage && !requests) {
          entry.expandedFixture = true
          result = await mod.exports[handler+i](completeFixture(fixture, template, latest, offline))
        }
        if (kind === 'healthCheck') {
          if (typeof result.healthy !== 'boolean' || !Array.isArray(result.checks) || !Number.isFinite(result.score) || result.score<0 || result.score>100) throw Error('Invalid health response')
          entry[kind] = result.healthy ? 'healthy' : 'unhealthy'
        } else if (handler === 'driftDetect') {
          if (typeof result.hasDrift !== 'boolean' || !Array.isArray(result.diffs)) throw Error('Invalid drift response')
          const failedRead = result.diffs.some(diff =>
            /^(reachable|readable|accessible|available)$/i.test(String(diff.expected)) ||
            /^(unreachable|unreadable|list failed|read failed|connection failed|request failed|error:)/i.test(String(diff.actual)))
          entry[kind] = result.checked === false || failedRead ? 'unverified' : result.hasDrift ? 'differences' : 'empty'
        } else if (kind === 'getStatus' || recovered) {
          if (typeof result.deployed !== 'boolean' || !Array.isArray(result.componentStatuses)) throw Error('Invalid status response')
          entry[kind] = result.deployed ? 'deployed' : 'absent'
        } else {
          if (typeof result.success !== 'boolean' || typeof result.message !== 'string') throw Error('Invalid operation response')
          entry[kind] = result.success ? 'success' : 'refused'
        }
        if (outage && !requests) {
          if (!unsupported.has(id) || result.checked !== false || result.hasDrift || result.diffs.length) {
            throw Error('No outage request or explicit unsupported result')
          }
          entry.outage = 'unsupported'
          const health = await mod.exports['healthCheck'+i]({...fixture,platform})
          if (health.healthy !== false) throw Error('Unavailable target reported healthy')
          if (!requests && !health.checks.some(c=>c.name==='unsupported-authentication' && !c.passed)) {
            throw Error('Health path did not exercise the outage')
          }
          entry.fallback = requests ? 'health check failed' : 'unsupported authentication'
          entry.healthOutageRequests = requests
          continue
        }
        if (outage && httpRequests) entry.driftHttpRequests = httpRequests
        if (requests) entry[kind+'Requests'] = requests
        if (kind === 'rollback' && result.success && requests) throw Error('Unexpected requests during empty rollback')
        if (kind === 'deploy' && result.success) throw Error('Reported success with no usable target')
        if (kind === 'healthCheck' && result.healthy) throw Error('Reported healthy with no usable target')
        if (kind === 'driftDetect' && result.checked !== false) throw Error('Drift reported as verified without a usable target')
        if (kind === 'outage' && requests && entry[kind] !== 'unverified') throw Error('Vendor outage treated as ' + entry[kind])
        if ((recovered || kind === 'getStatus') && result.deployed !== recovered) throw Error('Deployment state disagrees with history')
      } catch (error) {
        if (kind === 'outage' && entry.outage !== 'unsupported' && requests && (/Offline test/i.test(error.message) ||
            new RegExp('HTTP '+httpStatus+'|(?:authentication|login) failed.*('+httpStatus+'|'+(httpStatus===403?'forbidden':httpStatus===429?'rate limited':'unavailable')+')','i').test(error.message))) {
          if (httpRequests) entry.driftHttpRequests = httpRequests
          entry.outageRequests = requests
          entry[kind] = 'read failed'
          continue
        }
        failures.push([id,kind,String(error.message).slice(0,100)])
        entry[kind]='error'
      }
    }
    if (process.env.ENDPOINT_REPORT) {
      const fixture = structuredClone(context)
      fixture.credential = { id:'local', name:'Offline', username:'example', password:'example', apiToken:'example' }
      fixture.settings = { tenant:'example', tenant_id:'example', org_key:'example', subscription_id:'example', resource_group:'sample', workspace_name:'sample', account_id:'example', organization_id:'example', api_host:'vendor.invalid', org_domain:'vendor.invalid', cluster_name:'example' }
      const latest = {id:'sample',status:'SUCCEEDED'}
      trace = true
      traceType = type.id
      try {
        const sample = completeFixture(fixture,template,latest,offline)
        if (id === 'cyberark/cyberark-platform-session-policy') {
          Object.assign(sample.canvas.items[0].fields,{platform_id:'example',psm_server_id:'example',psm_connectors:{}})
        }
        if (id === 'cyberark/cyberark-vault-groups') {
          Object.assign(sample.canvas.items[0].fields,{group_name:'example',members:'[]'})
        }
        if (folder === 'cloud-governance') {
          sample.db.$queryRawUnsafe = async statement => {
            const table = /^\s*SELECT\s+.*?\bFROM\s+(cgov_[a-z_]+)\b/is.exec(statement)?.[1]
            if (table) commands.add('SELECT ' + table)
            return offline()
          }
        }
        if (id === 'microsoft-entra-id/terms-of-use-agreements') {
          const health = await traceMod.exports['healthCheck'+i](sample)
          const deploy = await traceMod.exports['deploy'+i](sample)
          if (health.healthy === false && !deploy.success &&
              health.checks.some(c => !c.passed && c.name === 'unsupported-authentication') &&
              /delegated authentication/i.test(deploy.message)) {
            entry.nonHttp = { transport: 'blocked', operation: 'Delegated authentication required',
              detail: 'App-only credentials cannot manage agreements. Manage them in Entra and reference existing IDs in Conditional Access.' }
          } else throw Error('Review Entra delegated access support')
        }
        for(const kind of ['driftDetect','healthCheck','deploy']) {
          try { await traceMod.exports[kind+i](sample) } catch {}
        }
        // Keep the legacy server traces and also exercise the versioned XSOAR 8 gateway.
        if (folder === 'cortex-xsoar' && ['xsoar-lists','xsoar-jobs','xsoar-incident-fields','xsoar-indicator-fields','xsoar-integration-instances'].includes(type.id)) {
          await traceMod.exports['healthCheck'+i]({ ...sample, settings: { ...sample.settings, auth_id:'23' } })
        }
        if (folder === 'security-onion' && unsupported.has(id)) {
          await traceMod.exports['healthCheck'+i]({ ...sample, settings: { ...sample.settings, soc_connect_api: true } })
        }
        // Exercise both first creation and reconciliation by saved ID. Only the offline trace
        // transport receives these requests. Never treat a simulated response as a live write.
        if (id === 'trend-micro-vision-one/custom-compliance-rules' || id === 'orca-security/business-units' || id === 'mimecast/web-security-policy') {
          const canvas = structuredClone(sample.canvas)
          if (id === 'trend-micro-vision-one/custom-compliance-rules') {
            delete canvas.items[0].fields.ruleId
            canvas.items[0].fields.createNew=true
          }
          if (id === 'mimecast/web-security-policy') delete canvas.items[0].fields.policyId
          const platform = { ...sample.platform, getLatestDeployment: async () => null }
          await traceMod.exports['deploy'+i]({ ...sample, canvas, platform })
          if (id === 'trend-micro-vision-one/custom-compliance-rules') {
            // Trace both rollback paths independently. The offline transport rejects each request.
            for (const snapshot of [{prior:{id:'example', name:'example'}}, {createdId:'example'}]) {
              await traceMod.exports['rollback'+i]({ ...sample,
                rollbackData:{previous:[{name:'example', ...snapshot}]},
              })
            }
          }
        }
      } finally { trace = false }
      entry.endpoints = [...observed].sort()
      const operation = [...commands].sort().join(', ')
      if (operation && folder === 'greenbone') {
        if ([...commands].some(name => !name.startsWith('get_'))) {
          failures.push([id, 'trace', 'Mutation attempted after a rejected GMP read'])
        }
        entry.nonHttp = { transport: 'gmp', operation, detail: 'Greenbone Management Protocol uses XML over TLS. The offline trace captured command names after a simulated sign-in.' }
      } else if (operation && folder === 'velociraptor') {
        entry.nonHttp = { transport: 'grpc', operation, detail: 'The adapter sends VQL through the gRPC Query method. The offline trace stops at the RPC boundary.' }
      } else if (operation && folder === 'cloud-governance') {
        entry.nonHttp = { transport: 'database', operation, detail: 'The handler reads tenant policy data in the Veltrix database. This trace stops before the query executes.' }
      }
      if (!entry.endpoints.length && !entry.nonHttp) failures.push([id,'trace','No transport or explicit unsupported result'])
    }
    records.push(entry)
  }
}
const queue = [...folders]
async function worker() {
  while (queue.length) {
    const folder = queue.shift()
    try { await probe(folder) } catch (err) { failures.push([folder,'bundle',err.message.slice(0,200)]) }
  }
}
await Promise.all(Array.from({length:4},worker))
records.sort((a,b)=>a.id.localeCompare(b.id))
const summary = {}
for (const key of [...kinds,'recovery','outage']) {
  const counts = summary[key] = {}
  for(const row of records) counts[row[key]] = (counts[row[key]]??0)+1
}
console.log({ apps:folders.length, configurations:records.length, summary, failures:failures.length })
if (failures.length) {console.error(failures.slice(0,10));process.exitCode=1}
if (process.env.LIFECYCLE_RESULTS) writeFileSync(resolve(process.env.LIFECYCLE_RESULTS),JSON.stringify({recorded:new Date().toISOString(),httpStatus,records,failures,summary},null,2))

if (process.env.ENDPOINT_REPORT) writeFileSync(resolve(process.env.ENDPOINT_REPORT),JSON.stringify(records.map(({id,endpoints,nonHttp})=>({id,endpoints,nonHttp})),null,2))
