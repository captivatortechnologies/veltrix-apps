// Extract operation declarations from vendor SDKs. Never run vendor code.
import { execFileSync } from 'node:child_process'

const sdkFiles = {
  'netskope-sdk': '*/internal/sdk/*.go',
  'sysdig-sdk': '*/sysdig/internal/client/v2/*.go',
  'orca-sdk': '*/orcasecurity/api_client/*.go',
  'aqua-sdk': '*/client/*.go',
  'ise-sdk': '*/ciscoisesdk/api/v3_5_0/*.py',
  'vectra-sdk': '*/modules/vectra.py',
}
export function vendorOperations(id, input, add) {
  if (id === 'snow') {
    if (
      input.includes('"{url}/api/now/table/{table}"') &&
      /def list\([\s\S]{1,260}self\._target\(record\.table\)\s+req = requests.Request\('GET', target_url/.test(
        input,
      )
    )
      add('GET', '/api/now/table/{table}')
    return true
  }
  if (id.startsWith('ten-agent-')) {
    for (const [, path] of input.matchAll(
      /return self\._api\.get\(\s*'scanners\/\{\}\/(agent-groups|agents\/exclusions)'\.format/g,
    ))
      add('GET', '/scanners/{scannerId}/' + path)
    return true
  }
  if (id === 'splunk-acs') {
    const doc = input.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ')
    for (const [, path, summary] of doc.matchAll(
      /https:\/\/admin\.splunk\.com\/(\{stack\}\/adminconfig\/v2\/[\w/{}_-]+) ((?:(?!https:).){0,420}?)\bGET\b/g,
    )) {
      if (!/\b(?:PUT|DELETE|PATCH|POST)\b/.test(summary)) add('GET', '/' + path)
    }
    return true
  }
  if (id === 'akamai-lists') {
    if (
      /url.Parse\("\/client-list\/v1\/lists"\)[\s\S]{1,1600}http.NewRequestWithContext\(ctx, http.MethodGet, uri.String\(\)/.test(
        input,
      )
    )
      add('GET', '/client-list/v1/lists')
    return true
  }
  if (
    /^(page-|tines-|spl-access$|splsys$|splsearch$|spllic$|splapp$|splinp$|gravity-public$|sophos-intro$|google-auth$|twingate-api$|auth0-token$)/.test(
      id,
    )
  ) {
    const doc = input
      .replace(/<script[^>]*>[\s\S]*?<\/script>|<style[^>]*>[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]*>/g, ' ')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&nbsp;/g, ' ')
      .replace(/\s+/g, ' ')
    if (id.startsWith('page-m')) {
      const m = doc.match(/HTTP request GET (?:https:\/\/api.security.microsoft.com)?(\/api\/\S+)/)
      if (m) add('GET', m[1])
    }
    if (id.startsWith('page-o')) {
      const m = doc.match(
        /Resource URL (?:GET )?https:\/\/<subdomain>.onelogin.com(\/\S+).{0,4000}?-X (GET|POST)/,
      )
      if (m) add(m[2], m[1])
    }
    if (id.startsWith('tines-')) {
      const m = doc.match(/GET .{0,75}?(\/api\/v1\/\w+)/)
      if (m) add('GET', m[1])
    }
    if (id === 'gravity-public' && doc.includes('HTTP POST method MUST be used for each API call')) {
      for (const [, path] of doc.matchAll(/YOUR-HOSTNAME(\/api\/v[\d.]+\/jsonrpc\/\w+)/g)) add('POST', path)
    }
    if (id === 'page-hacker')
      for (const [, path] of doc.matchAll(/curl "https:\/\/api.hackerone.com(\/v1\/me\/\w+)" \\ -X GET/g))
        add('GET', path)
    if (id === 'page-ping' && doc.includes('POST {{authPath}}/{{adminEnvID}}/as/token'))
      add('POST', '/{env}/as/token')
    if (id === 'page-prisma' && doc.includes('POST /login ')) add('POST', '/login')
    if (
      id === 'auth0-token' &&
      doc.includes('POST to the token URL') &&
      doc.includes('https://{yourDomain}/oauth/token')
    )
      add('POST', '/oauth/token')
    if (id === 'sophos-intro') {
      if (/curl -XPOST .{0,450}https:\/\/id.sophos.com\/api\/v2\/oauth2\/token/.test(doc))
        add('POST', '/api/v2/oauth2/token')
      if (/curl -XGET .{0,120}https:\/\/api.central.sophos.com\/whoami\/v1/.test(doc))
        add('GET', '/whoami/v1')
    }
    if (id === 'google-auth' && doc.includes('POST /token HTTP/1.1 Host: oauth2.googleapis.com'))
      add('POST', '/token')
    if (id === 'twingate-api' && doc.includes('twingate.com/api/graphql/ Method POST'))
      add('POST', '/api/graphql/')
    if (id === 'splsearch') {
      if (doc.includes('search/jobs/export (deprecated and disabled)'))
        add('POST', '/services/search/jobs/export', true)
      if (
        doc.includes(
          '/services/search/v2/jobs/export Stream search results as they become available. The POST operation',
        )
      )
        add('POST', '/services/search/v2/jobs/export')
    }
    if (id === 'spl-access' && doc.includes('authorization/roles/{name} DELETE GET POST'))
      add('GET', '/services/authorization/roles/{name}')
    if (id === 'splsys' && doc.includes('server/info GET')) add('GET', '/services/server/info')
    // Match each operation only within its own endpoint section.
    for (const [path, summary] of Object.entries({
      'authorization/roles': 'List all roles',
      'authorization/tokens': 'List information on tokens',
      'authentication/providers/SAML': 'Access SAML configurations',
      'authentication/providers/SAML/{stanza_name}': 'Access a SAML configuration',
      'authentication/users': 'List current users',
      'authentication/users/{name}': 'Return information for the specified user',
      'apps/local/{name}': 'List information about the {name} app',
      'licenser/pools/{name}': 'Lists details of the pool',
      'data/inputs/http/{name}': 'Get token configuration details',
    })) {
      const p = doc.indexOf('/services/' + path + ' ')
      if (p >= 0 && doc.slice(p, p + 10000).includes(' GET ' + summary)) add('GET', '/services/' + path)
    }
    return true
  }
  if (!Object.hasOwn(sdkFiles, id)) return false
  const contents = execFileSync(
    'tar',
    ['-xOf', '-', ...(process.platform === 'linux' ? ['--wildcards'] : []), sdkFiles[id]],
    { input, encoding: 'utf8', windowsHide: true, maxBuffer: 48 * 1024 * 1024 },
  )
  if (id === 'netskope-sdk') {
    for (const fn of contents.split(/^func /m)) {
      const path = fn.match(/url.JoinPath\(baseURL, "(\/[^"]+)"\)/)?.[1]
      const verb = fn.match(/http.NewRequestWithContext\(ctx, "([A-Z]+)", opURL/)?.[1]
      if (path && verb) add(verb, '/api/v2' + path)
    }
  }
  if (id === 'ise-sdk') {
    for (const fn of contents.split(/^    def /m)) {
      const path = fn.match(/e_url\s*=\s*\(?'(\/ers\/config\/\w+)\/?'/)?.[1]
      const verb = fn.match(/self\._session\.(get|post|put|delete)\(endpoint_full_url/)?.[1]
      if (path && verb) add(verb, path)
    }
  }
  if (id === 'sysdig-sdk') {
    const names = new Map(
      Array.from(contents.matchAll(/(\w+)\s*=\s*"%s(\/[^"]+)"/g), (m) => [
        m[1],
        m[2].split('?')[0].replace(/%[sdv]/g, '{id}'),
      ]),
    )
    for (const fn of contents.split(/^func /m)) {
      const request = fn.match(/\.Request\(ctx,\s*http\.Method(\w+),\s*([^;\n]+)/)
      if (!request) continue
      for (const [name, path] of names) {
        const indirect = name.replace(/Path$/, '') + 'URL'
        if (
          name === 'platformZonesPath' &&
          (request[2].includes('.getZonesURL(') ||
            (request[2].startsWith('zonesURL,') && fn.includes('zonesURL := c.getZonesURL()'))) &&
          contents.includes('fmt.Sprintf(platformZonesPath,')
        )
          add(request[1], path)
        if (
          request[2].includes(name) ||
          (request[2].includes('.' + indirect + '(') && contents.includes(' ' + indirect + '('))
        )
          add(request[1], path)
      }
    }
  }
  if (id === 'orca-sdk') {
    const values = new Map(
      Array.from(contents.matchAll(/(\w+)\s*=\s*"(\/api\/[^"]+)"/g), (m) => [m[1], m[2]]),
    )
    for (const [, verb, key] of contents.matchAll(/client\.(Get|PostCreate)\((\w+)[,)]/g)) {
      if (values.has(key)) add(verb === 'Get' ? 'GET' : 'POST', values.get(key))
    }
    if (
      values.has('customTagRulesAPIPath') &&
      contents.includes('customTagRuleAPIPathTemplate = customTagRulesAPIPath + "/%s"') &&
      contents.includes('client.Get(fmt.Sprintf(customTagRuleAPIPathTemplate, id))')
    )
      add('GET', values.get('customTagRulesAPIPath') + '/{id}')
    if (
      values.has('externalServiceConfigPath') &&
      contents.includes('client.Get(configListURL(') &&
      contents.includes('", externalServiceConfigPath, serviceName,')
    )
      add('GET', values.get('externalServiceConfigPath'))
    if (
      values.has('customComplianceFrameworkBasePath') &&
      contents.includes('client.Get(fmt.Sprintf("%s/%s", customComplianceFrameworkBasePath, id))')
    )
      add('GET', values.get('customComplianceFrameworkBasePath') + '/{id}')
    if (
      contents.includes('func paginateOffset') &&
      contents.includes('"/api/automations", filters, pageLimit')
    )
      add('GET', '/api/automations')
    for (const [, verb, path] of contents.matchAll(
      /client\.(Get|PostCreate|Post|Delete|Put)\((?:fmt\.Sprintf\()?"(\/api\/[^"]+)"/g,
    ))
      add(verb.replace('PostCreate', 'Post'), path.split('?')[0].replace(/%[sdv]/g, '{id}'))
  }
  if (id === 'aqua-sdk') {
    for (const fn of contents.split(/^func /m)) {
      const path = fn.match(/apiPath := (?:fmt.Sprintf\()?"(\/api\/[^"]+)"/)?.[1]
      const verb = fn.match(/\.(Get|Post|Delete|Put)\(cli\.url \+ apiPath\)/)?.[1]
      if (verb && path)
        add(
          verb,
          path.replace(/%[sdv]/g, '{id}') + (fn.includes(' + atype + "/" + name') ? '{type}/{name}' : ''),
        )
      if (fn.includes('.Post(cli.url + "/api/v1/login")')) add('POST', '/api/v1/login')
    }
  }
  if (id === 'vectra-sdk') {
    for (const [, verb, path] of contents.matchAll(
      /return requests\.(get|post)\(\s*"\{url\}(\/vectra-match\/[^"?]+)/g,
    ))
      add(verb, '/api/v2.5' + path)
    for (const fn of contents.split(/^    def /m)) {
      const path = fn.match(/(?:self\.url\}|self\.url\s*\+\s*["'])(\/[\w/-]+(?:\{\w+\})?)["']/)?.[1]
      const verb = fn.match(/method\s*=\s*["'](get|post|patch|put|delete)["']/i)?.[1]
      if (path && verb) add(verb, '/api/v2.5' + path)
    }
  }
  return true
}
