// Development only. Six synthetic HTTPS endpoints per edition, no external requests.
import { randomBytes } from 'node:crypto'
import { createServer } from 'node:https'
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { execFileSync } from 'node:child_process'

if (!process.env.VX_LAB_DIR || process.env.NODE_ENV === 'production') throw new Error('Set VX_LAB_DIR for a development sandbox')
const root = resolve(process.env.VX_LAB_DIR)
mkdirSync(root, { recursive: true, mode: 0o700 })
const cert = join(root, 'lab.crt')
const key = join(root, 'lab.key')
if (!existsSync(cert)) {
  execFileSync(process.env.OPENSSL || 'openssl', [
    'req', '-newkey', 'rsa:2048', '-x509', '-sha256', '-days', '14', '-nodes',
    '-subj', '/CN=127.0.0.1', '-addext', 'subjectAltName=IP:127.0.0.1', '-addext', 'basicConstraints=critical,CA:FALSE',
    '-keyout', key, '-out', cert,
  ], { stdio: 'ignore', windowsHide: true })
}
const scenarios = {
  'security-onion/soc-users': { email: 'test@example.invalid', enabled: true },
  'security-onion/firewall-access': { group: 'lab', host: '192.0.2.5', included: true },
  'security-onion/suricata-rules': { sid: 1000001, enabled: true },
  'security-onion/zeek-config': { logType: 'dns', enabled: true },
  'cortex-xdr/hash-exceptions': { sha256: 'a'.repeat(64), allowlisted: false, blocklisted: true },
  'microsoft-entra-id/terms-of-use-agreements': {
    displayName: 'Lab agreement', isViewingBeforeAcceptanceRequired: true, isPerDeviceAcceptanceRequired: false,
  },
}
const profiles = new Map()
const server = createServer({ key: readFileSync(key), cert: readFileSync(cert) }, (req, res) => {
  const profile = profiles.get(req.url)
  if (req.method !== 'GET' || !profile || req.headers.authorization !== 'Bearer ' + profile.token) {
    res.writeHead(403).end()
    return
  }
  const { scope, sample, dir } = profile
  const changed = existsSync(join(dir, 'simulate-change')) && scope.configTypeId === 'soc-users'
  const item = changed ? { ...sample, enabled: false } : sample
  // Sample before delivery. On Windows two loopback processes can disagree by
  // a millisecond, so deliver asynchronously without backdating the observation.
  const observedAt = new Date().toISOString()
  setTimeout(() => {
    if (res.destroyed) return
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
    res.end(JSON.stringify({ ...scope, complete: true, observedAt, items: [item] }))
    console.log(observedAt, req.url, changed ? 'changed' : 'baseline')
  }, 20)
})

server.listen(0, '127.0.0.1', () => {
  for (const edition of ['main', 'community']) {
    const dir = join(root, edition)
    mkdirSync(dir, { recursive: true, mode: 0o700 })
    for (const [id, sample] of Object.entries(scenarios)) {
      const [appId, configTypeId] = id.split('/')
      const scope = { appId, configTypeId, customerId: 'localdemo', environmentId: 'lab',
        componentId: 'probe', canvasId: configTypeId, targetHostname: 'lab.invalid' }
      const path = '/' + edition + '/' + id
      const url = 'https://127.0.0.1:' + server.address().port + path
      const token = randomBytes(32).toString('hex')
      profiles.set(path, { scope, sample, dir, token })
      const file = join(dir, 'localdemo.lab.' + configTypeId + '.probe')
      writeFileSync(file + '.token', token, { mode: 0o600 })
      writeFileSync(file + '.json', JSON.stringify({ ...scope, source: 'feed', auth: 'bearer', url }), { mode: 0o600 })
    }
  }
  console.log('Serving', profiles.size, 'isolated synthetic feeds on loopback')
})
