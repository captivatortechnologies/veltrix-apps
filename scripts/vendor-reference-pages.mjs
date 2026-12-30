// Public SDK declarations and method tables from vendor documentation.
// Only read files from SDK archives. No published code is executed.
import { execFileSync } from 'node:child_process'
const archives = {
  'splunk-lists': ['*/src/helper.py', '*/src/actions/find_listitem.py'],
  'pvwa-sdk': ['*/pkg/services/pamsh/pamshaccounts/idsec_pamsh_accounts_service.go', '*/pkg/services/pamsh/pamshsafes/idsec_pamsh_safes_service.go'],
  'tm-mcp': ['*/internal/v1client/*.go'],
  'imperva-cli': ['*/cwafcli/Utils/executeRest.py', '*/cwafcli/Sites/dataCenters.py', '*/cwafcli/Rules/rules.py'],
  'imperva-go': ['*/incapsula/provider.go', '*/incapsula/client_account.go', '*/incapsula/client_site.go'],
  'ax-py': ['*/axonius_api_client/api/api_endpoints.py'],
  'illumio-go2': ['*/client/client.go', '*/illumio-core/data_source_illumio_*.go'],
}
function archive(id, body) {
  return execFileSync(
    'tar',
    ['-xOf', '-', ...(process.platform === 'linux' ? ['--wildcards'] : []), ...archives[id]],
    { input: body, encoding: 'utf8', windowsHide: true, maxBuffer: 48 * 1024 * 1024 },
  )
}
export function referenceOperations(id, body, add) {
  if (['pf-api', 'exa-token', 'exa-rules', 'jf-event', 'jf-get'].includes(id)) {
    const schema = JSON.parse(id === 'pf-api' ? body : body.split('```json')[1].split('```')[0])
    const prefix = new URL(schema.servers[0].url).pathname.replace(/\/$/, '')
    for (const [path, methods] of Object.entries(schema.paths)) {
      for (const [verb, op] of Object.entries(methods)) add(verb, prefix + path, op.deprecated === true)
    }
    return true
  }
  if (id === 'dem-down') {
    // XSOAR maps content types to methods and paths in separate dictionaries.
    const definitions = new Map(
      Array.from(body.matchAll(/ContentItemType\.(\w+): "(\/[^"]+)"/g), (m) => [m[1], m[2]]),
    )
    for (const [, key, method] of body.matchAll(/ContentItemType\.(\w+): "(GET|POST)"/g))
      if (definitions.has(key)) add(method, definitions.get(key))
    return true
  }
  if (id === 'dem-xsoar') {
    for (const [, method, path] of body.matchAll(/method="(POST|GET)",\s*path="(\/[^"]+)"/g))
      add(method, path)
    return true
  }
  if (id === 'inspect-login') {
    for (const [, verb, path] of body.matchAll(/>(GET|POST) (\/2\.0\/rest\/login\/splunk)</g))
      if (body.includes('https://api.splunk.com' + path)) add(verb, path)
    return true
  }
  if (id === 'tm-rules') {
    const path = body.match(/customRulesPath\s*=\s*"([^"]+)"/)?.[1]
    if (!path) return true
    for (const [, method, format, arg] of body.matchAll(/http\.NewRequest\("(GET|POST|PATCH|DELETE)", fmt\.Sprintf\("(%s%s(?:\/%s)?)", c\.HostURL, customRulesPath(, customRuleID)?\)/g)) {
      if (format === '%s%s' && !arg) add(method, path)
      if (format === '%s%s/%s' && arg) add(method, path + '/{id}')
    }
    return true
  }
  if (id === 'pvwa-users') {
    if (body.includes('$URL_Users = $URL_PVWAAPI+"/Users"') &&
        body.includes('Invoke-Rest -Command Get -Uri $URL_Users ')) add('GET', '/Users')
    return true
  }
  if (id === 'pvwa-platforms') {
    if (body.includes('$URL_Platforms = $URL_PVWAAPI+"/Platforms"') &&
        body.includes('$URL_TargetPlatforms = $URL_Platforms+"/Targets"')) {
      if (body.includes('$urlActivePlatforms = $URL_TargetPlatforms') &&
          body.includes('Invoke-Rest -Command Get -Uri $urlActivePlatforms ')) add('GET','/Platforms/Targets')
      if (body.includes('$URL_TargetPlatformPSMConnectors = $URL_TargetPlatforms+"/{0}/PrivilegedSessionManagement"') &&
          body.includes('Invoke-REST -Command Get -Uri ($URL_TargetPlatformPSMConnectors -f $platform.id)'))
        add('GET','/Platforms/Targets/{id}/PrivilegedSessionManagement')
    }
    return true
  }
  if (id === 'pvwa-ug') {
    if (/userGroupsURL\s*= "\/PasswordVault\/API\/UserGroups"/.test(body) &&
        body.includes('pagination.HTTPGetFetch(s.ISPClient(), userGroupsURL, initialQuery)'))
      add('GET', '/PasswordVault/API/UserGroups')
    // The SDK warns that GET by ID is version dependent. Do not infer support from PUT/DELETE.
    return true
  }
  if (id === 'pan-pre') {
    const guide = body.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ')
    // The GET instruction is in the Security Pre Rule editing section. The adjacent curl
    // command shows PUT, so never infer any of the other policy endpoints from it.
    const path = '/restapi/v11.0/Policies/SecurityPreRules'
    const index = guide.indexOf(path)
    if (index >= 0 && guide.slice(index,index+1500).includes('Use a GET request to fetch the configuration of the Security policy pre rule'))
      add('GET', path)
    return true
  }
  if (id === 'pvwa-sdk') {
    const go = archive(id, body)
    for (const [, key, path] of go.matchAll(/(accountsURL|safesURL)\s*=\s*"(\/PasswordVault\/API\/[^"]+)"/g))
      if (go.includes('pagination.HTTPGetFetch(s.PVWAClient(), ' + key + ', query)')) add('GET', path)
    return true
  }
  if (id === 'pvwa-script') {
    for (const [, key, path] of body.matchAll(/\$(authUrl|getAppsUrl|logoffUrl) = "\$PVWAUrl([^"]+)"/g)) {
      for (const [, variable, method] of body.matchAll(/Invoke-RestMethod -Uri \$(\w+) -Method (Get|Post)/g))
        if (variable === key) add(method, path.replace('$AuthenticationType', '{method}').replace('$queryString', ''))
    }
    return true
  }
  // Both PowerShell scripts build relative paths under the configured PVWA API root.
  if (id === 'pvwa-groups') {
    if (body.includes('$URL_AccountGroups = $URL_PVWAAPI+"/AccountGroups"')) {
      if (body.includes('$urlSafeAccountGroups = $URL_AccountGroups + "?safe=$safeName"') &&
          body.includes('Invoke-Rest -Command GET -Uri $urlSafeAccountGroups')) add('GET', '/AccountGroups')
      if (body.includes('Invoke-Rest -Command Post -URI $URL_AccountGroups ')) add('POST', '/AccountGroups')
    }
    return true
  }
  if (id === 'pvwa-onboard') {
    if (body.includes('$URL_OnboardRules = $URL_PVWAAPI+"/AutomaticOnboardingRules"'))
      for (const [, method] of body.matchAll(/Invoke-RestMethod -Method (Get|Post) -Uri \$URL_OnboardRules /g))
        add(method, '/AutomaticOnboardingRules')
    return true
  }
  if (id === 'tm-mcp') {
    const go = archive(id, body)
    if (
      /genericJSONPost\(path string,[^}]*?\)\s*\{[\s\S]{0,470}?c\.newRequest\(\s*http.MethodPost,\s*path,/.test(
        go,
      )
    )
      for (const [, path] of go.matchAll(/c\.genericJSONPost\("(v3\.0\/[^"]+)"/g)) add('POST', '/' + path)
    if (
      go.includes('return c.searchAndFilterWithOptions(path, filter, queryParams)') &&
      /func .* searchAndFilterWithOptions\([\s\S]{0,470}?c\.newRequest\(\s*http.MethodGet,\s*path,/.test(go)
    )
      for (const [, path] of go.matchAll(/c\.searchAndFilter\("(v3\.0\/[^"]+)"/g)) add('GET', '/' + path)
    for (const [, method, path] of go.matchAll(/c\.do\(http.Method(Get|Post), "(v3\.0\/[^"]+)"/g))
      add(method, '/' + path)
    return true
  }
  if (id === 'gzc-svc') {
    if (body.includes('HTTP POST method MUST be used'))
      for (const [, path] of body.matchAll(/CONTROL_CENTER_APIs_ACCESS_URL(\/v1\.\d\/jsonrpc\/\w+)/g))
        add('POST', '/api' + path)
    return true
  }
  if (id === 'gz-detail') {
    // The method-specific version supersedes the default Policies service version.
    if (
      body.includes('"method": "getPolicyDetails"') &&
      body.includes('This method has been updated to version 1.1.')
    )
      add('POST', '/api/v1.1/jsonrpc/policies')
    return true
  }
  if (id === 'so-nginx') {
    if (/location ~\* \(\^\/login\|[^\n]+\{\s+proxy_pass/.test(body)) add('GET', '/login')
    return true
  }
  if (id === 'so-login') {
    if (body.includes('<title>Security Onion</title>') && body.includes('login-title')) add('GET', '/login')
    return true
  }
  if (id === 'so-conn8') {
    if (/"\/connect\/info\/":\s*\{"get":/.test(body)) add('GET', '/connect/info/')
    return true
  }
  if (id === 'wiz-read8' || id === 'wiz-auth8') {
    if (
      id === 'wiz-read8'
        ? body.includes('https://auth.app.wiz.io/oauth/token') && body.includes('WIZ_AUTH_URL')
        : /fetch\(authUrl,\s*\{\s*method: 'POST'/.test(body) && body.includes("AUTH_URL: 'wiz.authUrl'")
    )
      add('POST', '/oauth/token')
    return true
  }
  if (id === 'sp-search') {
    const guide = body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
    if (
      guide.includes('using a HTTP GET request') &&
      guide.includes('Querying for only a type will return a paginated array of objects.')
    ) {
      const types = guide.match(/Supported types are: (.*?) Querying for only a type/)?.[1].split(' ') ?? []
      for (const name of types) if (/^[a-z_]+$/.test(name)) add('GET', '/rest/' + name)
    }
    return true
  }
  if (id === 'idr-bifrost') {
    if (
      body.includes('https://{region}.api.insight.rapid7.com/idr/v1') &&
      /^  \/rules:\s*\n    get:/m.test(body)
    )
      add('GET', '/idr/v1/rules')
    return true
  }
  if (id === 'wiz-yaml' || id === 'wiz-script') {
    if (
      id === 'wiz-yaml'
        ? /name: api_endpoint\s+required: true\s+type: 0\s+defaultvalue: https:\/\/api\.us1\.app\.wiz\.io\/graphql/.test(
            body,
          )
        : body.includes('set_api_endpoint(params.get("api_endpoint"') &&
          body.includes('URL = api_endpoint') &&
          body.includes('requests.post(url=URL, json=data')
    )
      add('POST', '/graphql')
    return true
  }
  if (id.startsWith('xo8-')) {
    for (const block of body.split('```json').slice(1)) {
      const spec = JSON.parse(block.split('```')[0])
      for (const [path, methods] of Object.entries(spec.paths))
        for (const [verb, op] of Object.entries(methods)) add(verb, path, op.deprecated === true)
    }
    return true
  }

  if (id === 's1-index') {
    for (const item of JSON.parse(body))
      if (item.path?.startsWith('/web/api/')) add(item.method, item.path, item.deprecated === true)
    return true
  }
  if (id === 'mime-start') {
    if (JSON.parse(body).data.html.includes("POST 'https://api.services.mimecast.com/oauth/token'"))
      add('POST', '/oauth/token')
    return true
  }
  if (id.startsWith('mime-')) {
    const spec = JSON.parse(JSON.parse(body).data)
    for (const [path, ops] of Object.entries(spec.paths))
      for (const [verb, op] of Object.entries(ops)) add(verb, path, op.deprecated === true)
    return true
  }
  if (id === 'splunk-lists') {
    const source = archive(id, body)
    const path = source.match(/endpoint = f"(\/rest\/decided_list\/)\{quote\(params\.list, safe=''\)\}"/)?.[1]
    if (path && /def make_rest_call\([\s\S]{0,200}method="get"/.test(source) &&
        source.includes('resp_data = client.make_rest_call(endpoint)')) add('GET', path + '{name}')
    return true
  }
  if (id === 'jf-web') {
    const paths = new Map(Array.from(body.matchAll(/(Webhooks?Endpoint)\s*=\s*"(xray\/api\/v1\/webhooks[^"]*)"/g), m => [m[1], m[2]]))
    for (const [, method, key] of body.matchAll(/\b(Post|Put|Get|Delete)\((Webhooks?Endpoint)\)/g))
      if (paths.has(key)) add(method, '/' + paths.get(key))
    return true
  }
  if (id === 'cybereason-secops') {
    // Google SecOps uses a named URL table. Require both the mapping and the GET call.
    const endpoints = body.match(/^API_ENDPOINTS\s*=\s*\{([\s\S]*?)^\}/m)?.[1]
    const path = endpoints?.match(/"download_classification":\s*"(rest\/classification\/download)"/)?.[1]
    if (path && body.includes('urljoin(self.api_root, API_ENDPOINTS[url_id].format(**kwargs))') &&
        /self\.session\.get\(\s*self\._get_full_url\("download_classification"\)\s*\)\.text/.test(body))
      add('GET', '/' + path)
    return true
  }
  if (id === 'cybereason-pack') {
    // Cybereason's partner-maintained integration declares these as literal calls.
    for (const [, method, path] of body.matchAll(/client\.cybereason_api_call\("(POST|GET)", "(\/(?:login\.html|rest\/[^"]+))"/g))
      add(method, path)
    return true
  }
  if (id === 'darktrace-admin') {
    const intel = body.match(/^INTEL_FEED_ENDPOINT = "(\/intelfeed)"/m)?.[1]
    if (intel && body.includes('return self.post(INTEL_FEED_ENDPOINT, json=json)') &&
        body.includes('self._darktrace_api_call(query_uri, method="POST"')) add('POST', intel)
    return true
  }
  if (id === 'tanium-xsoar') {
    // Cortex XSOAR client implementation, not a Tanium server specification.
    const prefix = body.match(/base_url = server \+ "(\/api\/v2\/)"/)?.[1]
    if (!prefix) return true
    for (const [, method, path] of body.matchAll(/client\.do_request\("(GET|POST)", "(system_status|groups|computer_groups)"/g))
      add(method, prefix + path)
    for (const fn of body.split(/^def /m)) {
      const lookup = fn.match(/endpoint_url = "((?:packages|saved_questions|sensors)\/by-name\/)" \+ name/)
      if (lookup && fn.includes('client.do_request("GET", endpoint_url)')) add('GET', prefix + lookup[1] + '{name}')
    }
    return true
  }
  if (id === 'imperva-cli') {
    const cli = archive(id, body)
    if (/def execute\(resturl, param, method=None, body=None\)/.test(cli) &&
        /if method is None:[\s\S]{0,1200}response = session\.post\(url=endpoint, data=param/.test(cli)) {
      for (const [, path] of cli.matchAll(/execute\("https:\/\/my\.imperva\.com(\/api\/prov\/v1\/sites\/(?:dataCenters|incapRules)\/list)"(?:\.format\(\*\*param\))?,\s*param, body=param\)/g))
        add('POST', path)
    }
    return true
  }
  if (id === 'imperva-go') {
    const contents = archive(id, body)
    if (contents.includes('/api/prov/v1"')) {
      for (const [, name, path] of contents.matchAll(/const (endpoint(?:Site|Account)Status) = "([^"]+)"/g)) {
        if (
          contents.includes('c.config.BaseURL, ' + name + ')\n\tresp, err := c.PostFormWithHeaders(reqURL,')
        )
          add('POST', '/api/prov/v1/' + path)
      }
    }
    return true
  }
  if (id === 'tm-accounts') {
    if (
      body.includes('r = self.get(path, **kwargs)') &&
      body.includes('requests.get(url,') &&
      body.includes("self.get_items('/v3.0/iam/accounts')")
    )
      add('GET', '/v3.0/iam/accounts')
    return true
  }
  if (id.startsWith('record')) {
    if (body.includes('"servers":[{"url":"https://api.recordedfuture.com"'))
      for (const [, path] of body.matchAll(/"paths":\{"(\/list\/(?:create|search))":\{"post":/g))
        add('POST', path)
    for (const [, prefix, path, verb] of body.matchAll(
      /"servers":\[\{"url":"https:\/\/api.recordedfuture.com(\/fusion\/v3)?"[^}]*\}\],"paths":\{"(\/[^"]+)":\{"(get|post|head)"/g,
    ))
      add(verb, (prefix || '') + path)
    return true
  }
  if (id === 'umb-token') {
    const { meta, spec } = JSON.parse(body)
    const base = meta.servers.find((server) => server.url === 'https://api.umbrella.com/{basePath}')
    if (base) add(spec.method, '/' + base.variables.basePath.default + spec.path)
    return true
  }
  if (id === 'umb-scopes') {
    for (const [, verb, path] of body.matchAll(/<td>(GET|POST|DELETE|PUT|PATCH) (\/[^< ]+)<\/td>/g))
      add(verb, path)
    return true
  }
  if (id === 'scim-rfc') {
    for (const [, type] of body.matchAll(/GET \/(?:v2\/)?(Users|Groups)\?/g)) add('GET', '/' + type)
    return true
  }
  if (id === 'one1') {
    if (body.includes('RFC 7644'))
      for (const [, path] of body.matchAll(/<code>(\/scim\/(?:Users|Groups))<\/code>/g)) add('GET', path)
    return true
  }
  if (/^sps\d+$/.test(id)) {
    const toc = body.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ')
    for (const [, path] of toc.matchAll(
      /(\/rest\/(?:version|severity|container_status|cef|system_settings\/labels)) GET /g,
    ))
      add('GET', path)
    return true
  }
  if (id === 'ax-py') {
    const source = archive(id, body)
    for (const [, verb, path] of source.matchAll(/method="(\w+)",\s*path="(api\/[^"]+)"/g))
      add(verb, '/' + path)
    return true
  }
  if (id === 'illumio-go2') {
    const source = archive(id, body)
    if (!source.includes('fmt.Sprintf("%s/api/v2", hostURL)')) return true
    for (const fn of source.split(/^func /m)) {
      const path = fn.match(/(?:illumioClient\.Get\(|href := )fmt.Sprintf\("(\/orgs\/%[dv]\/[^"]+)"/)?.[1]
      if (
        path &&
        (/illumioClient\.Get\(fmt.Sprintf\("\/orgs\//.test(fn) || fn.includes('illumioClient.Get(href,'))
      )
        add('GET', '/api/v2' + path.replace(/%[dv]/g, '{id}'))
    }
    return true
  }
  if (id === 'barr-schema') {
    const json = body.match(/var spec = (\{[^\r\n]+\});/)?.[1]
    if (json) {
      const spec = JSON.parse(json)
      const base = spec.servers[0].url.replace(/\/$/, '')
      for (const [path, ops] of Object.entries(spec.paths))
        for (const verb of Object.keys(ops)) add(verb, base + path)
    }
    return true
  }
  if (/^xray\d+$/.test(id)) {
    for (const [, path, method] of body.matchAll(/"(\/api\/v\d+\/[^"]+)":\s*\{\s*"(get|post|delete|put)":/g))
      add(method, '/xray' + path)
    return true
  }
  if (
    !/^(cb\d+|qualys\d+|sail-g[stg]|sail-auth|tines1|cisco1|check1|forti1|rubrik1|opencti1|splidx|proof1|beyond1|cato-url|gravityco|delin|splsoar1)$/.test(
      id,
    )
  )
    return false
  const doc = body
    .replace(/<script[^>]*>[\s\S]*?<\/script>|<style[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
  if (id.startsWith('cb')) {
    for (const [, verb, path] of doc.matchAll(/\b(GET|POST|DELETE|PUT) \{cbc-hostname\}(\/[^\s?]+)/g))
      add(verb, path)
  }
  if (id.startsWith('qualys')) {
    for (const [, verbs, path] of doc.matchAll(
      /\b(GET POST|GET|POST)\]? \/?((?:api\/\d+\.\d+|msp|qps)\/[\w/.]+)/g,
    )) {
      for (const verb of verbs.split(' ')) add(verb, '/' + path)
    }
    const list = doc.match(
      /\/\s?api\/2\.0\/fo\/qid\/search_list\/(dynamic|static)\/.{0,2000}action=list Required String Supported methods are GET, POST/,
    )
    if (list) add('POST', '/api/2.0/fo/qid/search_list/' + list[1] + '/')
  }
  if (id.startsWith('sail-g')) {
    const path = doc.match(/GET (\/(?:workgroups|segments|transforms)\/v1) /)?.[1]
    if (path) add('GET', path)
  }
  if (id === 'sail-auth' && doc.includes('POST https://[tenant].api.identitynow.com/oauth/token'))
    add('POST', '/oauth/token')
  if (id === 'tines1' && /GET .{0,60}\/api\/v1\/teams\/.{0,30}team_id.{1,12}\/members/.test(doc))
    add('GET', '/api/v1/teams/{team_id}/members')
  if (id === 'splidx' && doc.includes('data/indexes GET POST')) add('GET', '/services/data/indexes')
  if (id === 'check1' && /POST https:\/\/.{1,60}\/web_api\/login /.test(doc)) add('POST', '/web_api/login')
  if (
    id === 'cisco1' &&
    /POST command, URL: https:\/\/[^/]+\/api\/fmc_platform\/v1\/auth\/generatetoken/.test(doc)
  )
    add('POST', '/api/fmc_platform/v1/auth/generatetoken')
  if (id === 'forti1' && doc.includes('POST : https://{{host}}/jsonrpc')) add('POST', '/jsonrpc')
  if (
    id === 'rubrik1' &&
    /Post the .{1,150}to https:\/\/<cluster_node>\/api\/v1\/service_account\/session/.test(doc)
  )
    add('POST', '/api/v1/service_account/session')
  if (
    id === 'beyond1' &&
    doc.includes('post https://{example.com}/beyondtrust /api/public/v3/auth/signappin')
  )
    add('POST', '/beyondtrust/api/public/v3/auth/signappin')
  if (id === 'opencti1' && doc.includes('JSON body over POST') && doc.includes('$OPENCTI_URL/graphql'))
    add('POST', '/graphql')
  if (
    id === 'cato-url' &&
    doc.includes('API_URL = "https://api.catonetworks.com/api/v1/graphql2"') &&
    doc.includes('requests.post( API_URL,')
  )
    add('POST', '/api/v1/graphql2')
  if (id === 'delin' && doc.includes('Invoke-RestMethod "$application/oauth2/token" -Method Post'))
    add('POST', '/oauth2/token')
  if (id === 'gravityco' && doc.includes('api/v1.0/jsonrpc/companies", method: "POST"'))
    add('POST', '/api/v1.0/jsonrpc/companies')
  if (id === 'splsoar1' && doc.includes('/rest/ph_user POST GET ')) add('GET', '/rest/ph_user')
  if (id === 'proof1' && doc.includes('Versioned Endpoint GET POST PUT PATCH DEL')) {
    for (const [, path] of doc.matchAll(/(\/api\/v1\/orgs\/\{domain\}[^ ]*) Y [YN] [YN] [YN] [YN] /g))
      add('GET', path)
  }
  return true
}
