import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { buildMcpServer } from '../src/server';

const CANVAS = '3f8e7d6c-5b4a-4938-a271-605948372615';
const OTHER = '9a8b7c6d-5e4f-4321-9876-543210fedcba';
const THIRD = '1b2c3d4e-5f60-4718-8293-a4b5c6d7e8f9';

const EXPECTED_TOOLS = [
  'veltrix_whoami',
  'veltrix_resolve_app',
  'veltrix_analyze_relationships',
  'veltrix_get_endpoint_evidence',
  'veltrix_preview_canvas',
  'veltrix_list_apps',
  'veltrix_get_app',
  'veltrix_get_config_type_schema',
  'veltrix_list_environments',
  'veltrix_get_environment_policy',
  'veltrix_list_components',
  'veltrix_list_canvases',
  'veltrix_get_canvas',
  'veltrix_create_canvas',
  'veltrix_update_canvas',
  'veltrix_duplicate_canvas',
  'veltrix_export_canvas',
  'veltrix_delete_canvas',
  'veltrix_get_canvas_history',
  'veltrix_get_canvas_version',
  'veltrix_compare_canvas_versions',
  'veltrix_restore_canvas_version',
  'veltrix_list_approvers',
  'veltrix_submit_canvas_for_approval',
  'veltrix_get_canvas_approvals',
  'veltrix_list_canvas_comments',
  'veltrix_add_canvas_comment',
  'veltrix_validate_canvas',
  'veltrix_get_pipeline_status',
  'veltrix_deploy_canvas',
  'veltrix_list_canvas_deployments',
  'veltrix_get_deployment',
  'veltrix_pause_deployment',
  'veltrix_resume_deployment',
  'veltrix_promote_deployment',
  'veltrix_rollback_deployment',
  'veltrix_pipeline_summary',
  'veltrix_environment_matrix',
  'veltrix_list_drift',
  'veltrix_get_canvas_drift',
  'veltrix_check_canvas_drift',
  'veltrix_detect_drift',
  'veltrix_resolve_drift',
  'veltrix_get_drift_schedule',
  'veltrix_set_drift_schedule',
  'veltrix_clear_drift_schedule',
  'veltrix_compliance_report',
  'veltrix_security_overview',
  'veltrix_audit_logs',
];

// Capabilities that must never be reachable through this server.
const FORBIDDEN_TOOL_PATTERN =
  /approve|reject|set_status|credential|secret|api_key|create_user|delete_user|role|install|enable_app|disable_app/;
const ALLOWED_DESPITE_PATTERN = new Set(['veltrix_list_approvers']);

interface RouteCase {
  tool: string;
  args: Record<string, unknown>;
  method: string;
  path: string;
  query?: Record<string, string>;
  body?: unknown;
}

const ROUTES: RouteCase[] = [
  { tool: 'veltrix_get_app', args: { appId: 'splunk-enterprise' }, method: 'GET', path: '/api/apps/splunk-enterprise' },
  { tool: 'veltrix_get_environment_policy', args: { environmentId: OTHER }, method: 'GET', path: `/api/environments/${OTHER}/policy` },
  { tool: 'veltrix_duplicate_canvas', args: { canvasId: CANVAS, name: 'copy' }, method: 'POST', path: `/api/configuration-canvas/${CANVAS}/duplicate`, body: { name: 'copy' } },
  { tool: 'veltrix_export_canvas', args: { canvasId: CANVAS }, method: 'GET', path: `/api/configuration-canvas/${CANVAS}/export` },
  { tool: 'veltrix_get_canvas_history', args: { canvasId: CANVAS, limit: 5 }, method: 'GET', path: `/api/configuration-canvas/${CANVAS}/history`, query: { limit: '5' } },
  { tool: 'veltrix_get_canvas_version', args: { canvasId: CANVAS, historyId: OTHER }, method: 'GET', path: `/api/configuration-canvas/${CANVAS}/versions/${OTHER}` },
  { tool: 'veltrix_compare_canvas_versions', args: { canvasId: CANVAS, historyId1: OTHER, historyId2: THIRD }, method: 'GET', path: `/api/configuration-canvas/${CANVAS}/compare`, query: { historyId1: OTHER, historyId2: THIRD } },
  { tool: 'veltrix_restore_canvas_version', args: { canvasId: CANVAS, historyId: OTHER }, method: 'POST', path: `/api/configuration-canvas/${CANVAS}/versions/${OTHER}/restore` },
  { tool: 'veltrix_submit_canvas_for_approval', args: { canvasId: CANVAS, approverIds: [OTHER], comment: 'why' }, method: 'POST', path: `/api/configuration-canvas/${CANVAS}/submit-for-approval`, body: { approverIds: [OTHER], comment: 'why' } },
  { tool: 'veltrix_list_canvas_comments', args: { canvasId: CANVAS }, method: 'GET', path: `/api/configuration-canvas/${CANVAS}/comments` },
  { tool: 'veltrix_add_canvas_comment', args: { canvasId: CANVAS, body: 'done', parentId: OTHER }, method: 'POST', path: `/api/configuration-canvas/${CANVAS}/comments`, body: { body: 'done', parentId: OTHER } },
  { tool: 'veltrix_get_pipeline_status', args: { canvasId: CANVAS }, method: 'GET', path: `/api/pipeline/canvas/${CANVAS}/pipeline-status` },
  { tool: 'veltrix_pause_deployment', args: { deploymentId: OTHER }, method: 'POST', path: `/api/pipeline/deployments/${OTHER}/pause` },
  { tool: 'veltrix_resume_deployment', args: { deploymentId: OTHER }, method: 'POST', path: `/api/pipeline/deployments/${OTHER}/resume` },
  { tool: 'veltrix_promote_deployment', args: { deploymentId: OTHER, targetEnvironmentId: THIRD }, method: 'POST', path: `/api/pipeline/deployments/${OTHER}/promote`, body: { targetEnvironmentId: THIRD } },
  { tool: 'veltrix_rollback_deployment', args: { deploymentId: OTHER, reason: 'unhealthy' }, method: 'POST', path: `/api/pipeline/deployments/${OTHER}/rollback`, body: { reason: 'unhealthy' } },
  { tool: 'veltrix_detect_drift', args: { environmentId: OTHER }, method: 'POST', path: '/api/pipeline/drift/detect', body: { environmentId: OTHER } },
  { tool: 'veltrix_resolve_drift', args: { driftId: OTHER, action: 'verified' }, method: 'POST', path: `/api/pipeline/drift/${OTHER}/resolve`, body: { action: 'verified' } },
  { tool: 'veltrix_clear_drift_schedule', args: { appId: 'splunk-enterprise' }, method: 'DELETE', path: '/api/pipeline/drift/schedule/splunk-enterprise' },
  { tool: 'veltrix_audit_logs', args: {}, method: 'GET', path: '/api/reports/audit-logs' },
];

type TextContent = Array<{ type: string; text: string }>;

describe('buildMcpServer', () => {
  const realFetch = global.fetch;
  let fetchMock: jest.Mock;
  let client: Client;

  const respond = (status: number, body: unknown) => ({
    ok: status >= 200 && status < 300,
    status,
    text: async () => (body === undefined ? '' : JSON.stringify(body)),
  });

  /** Calls made to the API, excluding the memoized tier-entitlement probe. */
  const apiCalls = () =>
    fetchMock.mock.calls
      .map(([url, init]) => ({ url: new URL(String(url)), init }))
      .filter(({ url }) => url.pathname !== '/api/subscription/mcp-access');

  const textOf = (result: unknown) => ((result as { content: TextContent }).content[0]?.text ?? '');

  beforeEach(async () => {
    fetchMock = jest.fn().mockResolvedValue(respond(200, { ok: true }));
    global.fetch = fetchMock as unknown as typeof fetch;

    const server = buildMcpServer({ apiUrl: 'http://localhost:5000', apiKey: 'vltx_test' });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    client = new Client({ name: 'test-client', version: '0.0.1' });
    await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  });

  afterEach(async () => {
    await client.close();
  });

  afterAll(() => {
    global.fetch = realFetch;
  });

  describe('tool surface', () => {
    it('registers exactly the expected tools', async () => {
      const { tools } = await client.listTools();
      expect(tools.map((tool) => tool.name).sort()).toEqual([...EXPECTED_TOOLS].sort());
    });

    it('exposes no approval-decision, credential, user-management or app-install tool', async () => {
      const { tools } = await client.listTools();
      const offenders = tools
        .map((tool) => tool.name)
        .filter((name) => FORBIDDEN_TOOL_PATTERN.test(name) && !ALLOWED_DESPITE_PATTERN.has(name));
      expect(offenders).toEqual([]);
    });

    it('gives every tool a title, a description and complete safety annotations', async () => {
      const { tools } = await client.listTools();
      for (const tool of tools) {
        expect(tool.title).toBeTruthy();
        expect((tool.description ?? '').length).toBeGreaterThan(20);
        expect(typeof tool.annotations?.readOnlyHint).toBe('boolean');
        expect(typeof tool.annotations?.openWorldHint).toBe('boolean');
        if (tool.annotations?.readOnlyHint === false) {
          expect(typeof tool.annotations.destructiveHint).toBe('boolean');
          expect(typeof tool.annotations.idempotentHint).toBe('boolean');
        }
      }
    });

    it('marks reads read-only, destructive tools destructive, and tool-reaching calls open-world', async () => {
      const { tools } = await client.listTools();
      const annotations = (name: string) => tools.find((tool) => tool.name === name)?.annotations;

      expect(annotations('veltrix_analyze_relationships')).toMatchObject({ readOnlyHint: true, openWorldHint: false });
      expect(annotations('veltrix_pipeline_summary')?.readOnlyHint).toBe(true);
      expect(annotations('veltrix_list_approvers')?.readOnlyHint).toBe(true);
      expect(annotations('veltrix_create_canvas')?.readOnlyHint).toBe(false);
      expect(annotations('veltrix_create_canvas')?.destructiveHint).toBe(false);
      expect(annotations('veltrix_delete_canvas')?.destructiveHint).toBe(true);
      expect(annotations('veltrix_rollback_deployment')?.destructiveHint).toBe(true);
      expect(annotations('veltrix_deploy_canvas')?.openWorldHint).toBe(true);
      expect(annotations('veltrix_update_canvas')?.openWorldHint).toBe(false);
    });
  });

  describe('edition-specific pipeline status', () => {
    const name = 'veltrix_get_pipeline_status';
    const read = () => client.callTool({ name, arguments: { canvasId: CANVAS } });
    const canvasPath = '/api/configuration-canvas/' + CANVAS;
    const historyPath = '/api/pipeline/canvas/' + CANVAS + '/deployments';
    const canvas = { id: CANVAS, status: 'DRAFT', toolType: 'microsoft-entra-id', entityType: 'groups', sections: ['private'] };
    const deployment = {
      id: OTHER, canvasId: CANVAS, environmentId: THIRD, status: 'ROLLED_BACK', strategy: 'DIRECT',
      startedAt: '2026-09-15T12:30:00.000Z', completedAt: null, healthScore: 0,
    };

    async function community(canvasBody: unknown, history: unknown, canvasCode = 200, historyCode = 200) {
      await client.close();
      const server = buildMcpServer({ edition: 'community', apiUrl: 'http://localhost:5000', apiKey: 'fixture' });
      const [local, remote] = InMemoryTransport.createLinkedPair();
      client = new Client({ name: 'community', version: '1' });
      await Promise.all([server.connect(remote), client.connect(local)]);
      fetchMock.mockImplementation(async (url: URL) => {
        if (url.pathname === '/api/subscription/mcp-access') return respond(200, { enabled: true });
        if (url.pathname === canvasPath) return respond(canvasCode, canvasBody);
        if (url.pathname === historyPath) return respond(historyCode, history);
        return respond(500, { error: 'Unexpected route' });
      });
      return read();
    }

    it('preserves the Main status response and does not fall back on a Main 404', async () => {
      const native = { configured: true, stages: [{ type: 'production', state: 'blocked' }] };
      fetchMock.mockResolvedValue(respond(200, native));
      expect(JSON.parse(textOf(await read()))).toEqual(native);
      fetchMock.mockResolvedValue(respond(404, { error: 'Missing' }));
      expect((await read()).isError).toBe(true);
      expect(apiCalls().map(({ url }) => url.pathname)).toEqual(Array(2).fill('/api/pipeline/canvas/' + CANVAS + '/pipeline-status'));
    });

    it('returns Community canvas status separately from prior deployments without exposing private data', async () => {
      const result = await community(canvas, [{ ...deployment, artifacts: { secret: 'private' }, triggeredBy: { email: 'private' } }]);
      expect(JSON.parse(textOf(result))).toEqual({
        edition: 'community', canvasId: CANVAS, appId: 'microsoft-entra-id', configTypeId: 'groups',
        canvasStatus: 'DRAFT', promotionFlowAvailable: false, configured: false, stages: [], note: expect.stringContaining('no promotion flow'),
        recentDeployments: [deployment], hasMoreDeployments: false,
      });
      expect(apiCalls().map(({ init, url }) => [init.method, url.pathname + url.search, init.headers['x-api-key']])).toEqual([
        ['GET', canvasPath, 'fixture'], ['GET', historyPath + '?limit=6', 'fixture'],
      ]);
    });

    it('preserves empty history without inferring stages or deployments', async () => {
      expect(JSON.parse(textOf(await community(canvas, [])))).toMatchObject({
        recentDeployments: [], hasMoreDeployments: false, stages: [], canvasStatus: 'DRAFT',
      });
    });

    it('bounds the recent history and identifies when more deployments exist', async () => {
      const history = Array.from({ length: 6 }, (_, index) => ({ ...deployment, healthScore: index }));
      expect(JSON.parse(textOf(await community(canvas, history)))).toMatchObject({
        recentDeployments: history.slice(0, 5), hasMoreDeployments: true,
      });
    });

    it.each([403, 404])('stops before history if canvas access fails with %i', async (status) => {
      const result = await community({ error: 'Denied' }, [deployment], status);
      expect(result.isError).toBe(true);
      expect(apiCalls()).toHaveLength(1);
    });

    it('fails closed on a different canvas ID before querying history', async () => {
      expect((await community({ ...canvas, id: THIRD }, [])).isError).toBe(true);
      expect(apiCalls()).toHaveLength(1);
    });

    it.each([403, 404, 429, 500])('propagates history error %i instead of reporting empty history', async (status) => {
      const result = await community(canvas, { error: 'Unavailable' }, 200, status);
      expect(result.isError).toBe(true);
      expect(textOf(result)).toContain(String(status));
      expect(textOf(result)).not.toContain('DRAFT');
    });

    it('rejects history containing another canvas without returning partial results', async () => {
      const result = await community(canvas, [deployment, { ...deployment, canvasId: THIRD }]);
      expect(result.isError).toBe(true);
      expect(textOf(result)).not.toContain('ROLLED_BACK');
    });
  });

  describe('request mapping', () => {
    it.each(ROUTES)('$tool -> $method $path', async ({ tool, args, method, path, query, body }) => {
      const result = await client.callTool({ name: tool, arguments: args });
      expect(result.isError).toBeFalsy();

      const calls = apiCalls();
      expect(calls).toHaveLength(1);
      const [{ url, init }] = calls;
      expect(init.method).toBe(method);
      expect(url.pathname).toBe(path);
      expect(Object.fromEntries(url.searchParams)).toEqual(query ?? {});
      expect(init.body === undefined ? undefined : JSON.parse(init.body)).toEqual(body);
      expect(init.headers['x-api-key']).toBe('vltx_test');
    });

    it.each([
      { requiredChecks: ['rollback_verified'] },
      { vendorResult: 'blocked', requiredChecks: ['rollback_verified'] },
      { vendorResult: 'incomplete', requiredChecks: ['drift_after_change'] },
      { vendorResult: 'passed', requiredChecks: ['skipped'] },
      { vendorResult: 'passed', requiredChecks: [] },
      { vendorResult: 'passed', requiredChecks: ['both_edition_runners', 'both_edition_runners'] },
      { vendorResult: 'unrecorded' },
      { vendorResult: 'recorded', gap: 'either' },
      { vendorResult: 'passed', configTypeId: 'groups' },
      { vendorResult: 'incomplete', recordedBefore: '2026-11-31T00:00:00Z' },
      { vendorResult: 'blocked', recordedBefore: '2026-11-01' },
      { gap: 'either', recordedBefore: '2026-11-01T00:00:00Z' },
      { recordedBefore: '2026-11-01T00:00:00Z' },
      { gap: 'all' },
      { gap: 'either', limit: 21 },
      { gap: 'no_vendor_test', afterConfigTypeId: '../other' },
      { gap: 'either', configTypeId: 'groups' },
      { limit: 2 },
    ])('rejects invalid endpoint filter arguments before calling Veltrix %#', async (args) => {
      const result = await client.callTool({
        name: 'veltrix_get_endpoint_evidence', arguments: { appId: 'microsoft-entra-id', ...args },
      });
      expect(result.isError).toBe(true);
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('veltrix_get_config_type_schema returns the canvas template and defaults together', async () => {
      fetchMock.mockImplementation(async (url: URL) => {
        if (url.pathname.endsWith('/canvas')) return respond(200, { sections: [{ name: 'Inputs', fields: [] }] });
        if (url.pathname.endsWith('/defaults')) return respond(200, { index: 'main' });
        return respond(200, { enabled: true });
      });

      const result = await client.callTool({
        name: 'veltrix_get_config_type_schema',
        arguments: { appId: 'splunk-enterprise', configTypeId: 'config-files' },
      });

      expect(JSON.parse(textOf(result))).toEqual({
        appId: 'splunk-enterprise',
        configTypeId: 'config-files',
        canvas: { sections: [{ name: 'Inputs', fields: [] }] },
        defaults: { index: 'main' },
      });
      expect(apiCalls().map(({ url }) => url.pathname).sort()).toEqual([
        '/api/apps/splunk-enterprise/config-types/config-files/canvas',
        '/api/apps/splunk-enterprise/config-types/config-files/defaults',
      ]);
    });

    it('veltrix_list_approvers returns only the fields needed to pick an approver', async () => {
      fetchMock.mockImplementation(async (url: URL) =>
        url.pathname === '/api/users'
          ? respond(200, [
              { id: CANVAS, name: 'Robot', email: 'service@tenant.apikey.system.veltrix.internal' },
              { id: OTHER, name: 'Alice', email: 'alice@example.com', role: 'Admin', phoneNumber: '555', customerId: 'c1' },
            ])
          : respond(200, { enabled: true }),
      );

      const result = await client.callTool({ name: 'veltrix_list_approvers', arguments: {} });

      expect(JSON.parse(textOf(result))).toEqual([
        { id: OTHER, name: 'Alice', email: 'alice@example.com', role: 'Admin' },
      ]);
    });

    describe('veltrix_whoami', () => {
      const whoamiApi = (organization: ReturnType<typeof respond>) => async (url: URL) => {
        if (url.pathname === '/api/api-keys/self') return respond(200, { valid: true, expiresAt: null });
        if (url.pathname === '/api/organization') return organization;
        if (url.pathname === '/api/subscription/mcp-access') return respond(200, { enabled: true, tier: 'enterprise' });
        return respond(404, { error: 'Route not found' });
      };

      it('reports key status, organization and plan from routes the platform serves', async () => {
        fetchMock.mockImplementation(whoamiApi(respond(200, { id: 'cust-1', name: 'Acme', billingEmail: 'x@acme.test' })));

        const result = await client.callTool({ name: 'veltrix_whoami', arguments: {} });

        expect(result.isError).toBeFalsy();
        expect(JSON.parse(textOf(result))).toEqual({
          key: { valid: true, expiresAt: null },
          organization: { id: 'cust-1', name: 'Acme' },
          plan: { enabled: true, tier: 'enterprise' },
        });
        expect(String(fetchMock.mock.calls[0][0])).toContain('/api/subscription/mcp-access');
        expect(apiCalls().some(({ url }) => url.pathname === '/api/auth/api-key/check')).toBe(false);
        expect(apiCalls()[0].init.headers['x-api-key']).toBe('vltx_test');
      });

      it('still succeeds when the key’s role cannot read the organization', async () => {
        fetchMock.mockImplementation(whoamiApi(respond(403, { error: 'missing organization:read' })));

        const result = await client.callTool({ name: 'veltrix_whoami', arguments: {} });

        expect(result.isError).toBeFalsy();
        const identity = JSON.parse(textOf(result));
        expect(identity.key).toEqual({ valid: true, expiresAt: null });
        expect(identity.organization.unavailable).toContain('403');
      });

      it('fails when the key itself is rejected', async () => {
        fetchMock.mockImplementation(async (url: URL) =>
          url.pathname === '/api/subscription/mcp-access'
            ? respond(200, { enabled: true, tier: 'enterprise' })
            : respond(401, { error: 'Invalid API key' }),
        );

        const result = await client.callTool({ name: 'veltrix_whoami', arguments: {} });

        expect(result.isError).toBe(true);
        expect(textOf(result)).toContain('401');
      });
    });
  });

  describe('failure handling', () => {
    it('surfaces API failures as isError tool results with the actionable hint', async () => {
      fetchMock.mockResolvedValue(respond(403, { error: 'missing configuration-canvas:write' }));

      const result = await client.callTool({
        name: 'veltrix_deploy_canvas',
        arguments: { canvasId: CANVAS, environmentId: OTHER },
      });

      expect(result.isError).toBe(true);
      expect(textOf(result)).toContain('403');
      expect(textOf(result)).toContain('missing configuration-canvas:write');
      expect(textOf(result)).toContain('bound role lacks the required permission');
    });

    it.each([
      ['veltrix_analyze_relationships', { appId: '../other', environmentId: OTHER }],
      ['veltrix_analyze_relationships', { appId: 'example' }],
      ['veltrix_analyze_relationships', { appId: 'example', environmentId: OTHER, view: 'impact' }],
      ['veltrix_analyze_relationships', { appId: 'example', environmentId: OTHER, view: 'dependencies' }],
      ['veltrix_analyze_relationships', { appId: 'example', environmentId: OTHER, limit: 31 }],
      ['veltrix_analyze_relationships', { appId: 'example', environmentId: OTHER, canvasId: 'groups' }],
      ['veltrix_get_canvas', { canvasId: 'not-a-uuid' }],
      ['veltrix_get_app', { appId: '../../etc/passwd' }],
      ['veltrix_get_config_type_schema', { appId: 'splunk-enterprise', configTypeId: '../canvas' }],
      ['veltrix_resolve_drift', { driftId: OTHER, action: 'ignored' }],
      ['veltrix_submit_canvas_for_approval', { canvasId: CANVAS, approverIds: [] }],
    ])('rejects invalid arguments for %s before any API call', async (name, args) => {
      const result = await client.callTool({ name, arguments: args });
      expect(result.isError).toBe(true);
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('truncates an oversized response with a notice telling the assistant how to narrow it', async () => {
      fetchMock.mockResolvedValue(respond(200, { rows: 'x'.repeat(200_000) }));

      const result = await client.callTool({ name: 'veltrix_environment_matrix', arguments: {} });

      expect(result.isError).toBeFalsy();
      expect(textOf(result)).toMatch(/^\[Truncated: the response was \d+ characters/);
      expect(textOf(result).length).toBeLessThan(61_000);
    });
  });

  describe('manifest app identity', () => {
    const target = { appId: 'microsoft-entra-id', configTypeId: 'groups' };
    const entra = { id: CANVAS, appId: target.appId, name: 'Microsoft Entra ID', enabled: true };
    const detail = { ...entra, configurationTypes: [{ id: 'groups', name: 'Security Groups' }] };
    const apps = [
      entra,
      { appId: 'microsoft-intune', name: 'Microsoft Intune', enabled: true },
      { appId: 'sophos-central', name: 'Sophos Central', enabled: true },
    ];
    function useCatalog(record: object = detail) {
      fetchMock.mockImplementation(async (url: URL, init: RequestInit) => {
        if (url.pathname === '/api/apps') return respond(200, apps);
        if (url.pathname === '/api/apps/' + target.appId) return respond(200, record);
        if (url.pathname === '/api/configuration-canvas' && init.method === 'POST') {
          return respond(201, { id: CANVAS, status: 'DRAFT' });
        }
        return respond(200, { enabled: true });
      });
    }

    it.each(['Entra', 'microsoft-entra-id', 'MICROSOFT ENTRA ID'])('resolves %s without exposing internal IDs', async (query) => {
      useCatalog();
      const result = await client.callTool({ name: 'veltrix_resolve_app', arguments: { query } });
      expect(JSON.parse(textOf(result))).toEqual({
        status: 'resolved', enabled: true, appId: target.appId, name: entra.name,
        configurationTypes: [{ configTypeId: 'groups', name: 'Security Groups' }],
      });
      expect(apiCalls().map(({ url }) => url.pathname)).toEqual(['/api/apps', '/api/apps/microsoft-entra-id']);
    });

    it.each([['Microsoft', 'ambiguous', 2], ['unlisted', 'no_match', 0]] as const)(
      'does not select a target for %s', async (query, status, count) => {
        useCatalog();
        const result = await client.callTool({ name: 'veltrix_resolve_app', arguments: { query } });
        const json = JSON.parse(textOf(result));
        expect(json.status).toBe(status);
        expect(json.appId).toBeUndefined();
        expect(json.candidates).toHaveLength(count);
        expect(textOf(result)).not.toContain(CANVAS);
        expect(apiCalls()).toHaveLength(1);
      },
    );

    it.each([
      ['Security Groups', 'resolved', 'groups'],
      ['groups', 'resolved', 'groups'],
      ['security', 'ambiguous_type', undefined],
      ['unavailable', 'no_type_match', undefined],
    ])('scopes type resolution to the selected app for %s', async (configTypeQuery, status, expected) => {
      useCatalog({ ...detail, configurationTypes: [
        ...detail.configurationTypes, { id: 'dynamic-security-groups', name: 'Dynamic security groups' },
      ] });
      const result = await client.callTool({ name: 'veltrix_resolve_app', arguments: { query: 'Entra', configTypeQuery } });
      const parsed = JSON.parse(textOf(result));
      expect(parsed.status).toBe(status);
      expect(parsed.configTypeId).toBe(expected);
      expect(parsed.appId).toBe(target.appId);
      expect(apiCalls().every(({ init }) => init.method === 'GET')).toBe(true);
    });

    describe('read-only template preview', () => {
      const nameField = { key: 'name', label: 'Name', fieldType: 'text', required: true, validation: { maxLength: 16 } };
      const template = {
        toolType: target.appId, entityType: target.configTypeId,
        item: {
          label: 'Group', identityField: 'name', minItems: 1, maxItems: 2, repeatable: true,
          groups: [
            { name: 'Identity', fields: [
              nameField,
              { key: 'locked', label: 'Locked', fieldType: 'checkbox', defaultValue: true, required: true },
              { key: 'size', label: 'Size', fieldType: 'number', validation: { min: 1, max: 100 } },
              { key: 'mode', label: 'Mode', fieldType: 'select', options: [{ value: 'local' }, { value: 'remote' }] },
            ] },
            { name: 'Details', fields: [
              { key: 'remote', label: 'Remote', fieldType: 'remote-select', required: true, visibleWhen: { field: 'mode', equals: 'remote' } },
              { key: 'owners', label: 'Owners', fieldType: 'remote-multiselect' },
              { key: 'department', label: 'Department', fieldType: 'text', required: true, visibleWhen: { field: 'owners', includes: 'test' } },
              { key: 'labels', label: 'Labels', fieldType: 'keyvalue', visibleWhen: { field: 'mode', in: ['local'] } },
              { key: 'password', label: 'Password', fieldType: 'password' },
            ] },
          ],
        },
      };
      const preview = (items: object[]) => client.callTool({
        name: 'veltrix_preview_canvas', arguments: { ...target, name: 'Preview', items },
      });
      function serve(canvas: object, defaults: object = { mode: 'local', locked: false }) {
        fetchMock.mockImplementation(async (url: URL) => {
          if (url.pathname === '/api/apps/' + target.appId) return respond(200, detail);
          if (url.pathname.endsWith('/canvas')) return respond(200, canvas);
          if (url.pathname.endsWith('/defaults')) return respond(200, defaults);
          return respond(200, { enabled: true });
        });
      }

      it('flattens groups, seeds defaults, preserves false, and never writes', async () => {
        serve(template);
        const result = JSON.parse(textOf(await preview([{ name: 'Engineering', size: '12', labels: { site: 'east' } }, { name: 'Finance' }])));
        expect(result).toMatchObject({ status: 'ready_for_draft', saved: false, errors: [], draft: { ...target, name: 'Preview' } });
        expect(result.draft.sections.map((s: { name: string }) => s.name)).toEqual(['Engineering', 'Finance']);
        const fields = result.draft.sections[0].fields;
        expect(fields.map((f: { key: string }) => f.key)).toEqual(['name', 'locked', 'size', 'mode', 'remote', 'owners', 'department', 'labels', 'password']);
        expect(fields.map((f: { value: unknown }) => f.value)).toEqual(['Engineering', false, 12, 'local', '', [], '', [{ key: 'site', value: 'east' }], '']);
        expect(apiCalls().map(({ init }) => init.method)).toEqual(['GET', 'GET', 'GET']);
      });

      it('never returns a truncated draft', async () => {
        serve(template);
        const result = await preview([{ name: 'Test', labels: { example: 'x'.repeat(70000) } }]);
        expect(result.isError).toBe(true);
        expect(textOf(result)).toContain('response limit');
        expect(textOf(result)).not.toContain('xxxx');
      });

      it('reads legacy per-section defaults', async () => {
        serve({ toolType: target.appId, entityType: 'groups', sections: [{ name: 'General', fields: [nameField] }] },
          { General: { name: 'Example' } });
        const { draft } = JSON.parse(textOf(await preview([{}])));
        expect(draft.sections[0]).toMatchObject({ name: 'General', fields: [{ key: 'name', value: 'Example' }] });
      });

      it.each([
        [[], 'items'],
        [[{}, {}, {}], 'items'],
        [[{ name: ' '.repeat(3) }], 'items[0].name'],
        [[{ name: 'a'.repeat(17) }], 'items[0].name'],
        [[{ name: 'A', unknown: 'x' }], 'items[0].unknown'],
        [[{ name: 'A', mode: 'unlisted' }], 'items[0].mode'],
        [[{ name: 'A', locked: 'false' }], 'items[0].locked'],
        [[{ name: 'A', mode: 'remote' }], 'items[0].remote'],
        [[{ name: 'A', owners: ['test'] }], 'items[0].department'],
        [[{ name: 'A', remote: 'hidden' }], 'items[0].remote'],
        [[{ name: 'A', size: 0 }], 'items[0].size'],
        [[{ name: 'A', size: 'NaN' }], 'items[0].size'],
        [[{ name: 'A', owners: 'not-a-list' }], 'items[0].owners'],
        [[{ name: 'A', password: 'secret-value' }], 'items[0].password'],
      ] as [object[], string][])('omits draft on invalid input %#', async (items, path) => {
        serve(template);
        const text = textOf(await preview(items));
        const parsed = JSON.parse(text);
        expect(parsed.status).toBe('needs_input');
        expect(parsed.errors).toContainEqual({ path, message: expect.any(String) });
        expect(parsed.draft).toBeUndefined();
        expect(text).not.toContain('secret-value');
        expect(apiCalls().every(({ init }) => init.method === 'GET')).toBe(true);
      });

      it('rejects templates for a different target', async () => {
        serve({ ...template, toolType: 'other' });
        expect((await preview([{ name: 'Test' }])).isError).toBe(true);
      });

      it('reports unverified remote IDs', async () => {
        serve(template);
        const parsed = JSON.parse(textOf(await preview([{ name: 'Test', mode: 'remote', remote: 'fixture' }])));
        expect(parsed.status).toBe('ready_for_draft');
        expect(parsed.warnings).toContain('Remote choices require verification in Veltrix.');
      });
    });

    it.each([target, { toolType: target.appId, entityType: target.configTypeId }, {
      ...target, toolType: target.appId, entityType: target.configTypeId,
    }])('verifies app ownership before a single draft POST for %j', async (ids) => {
      useCatalog();
      const fields = [{ name: 'Engineering', order: 0, fields: [{ key: 'name', value: 'Engineering' }] }];
      const result = await client.callTool({
        name: 'veltrix_create_canvas', arguments: { ...ids, name: 'Entra groups', sections: fields },
      });
      expect(result.isError).toBeFalsy();
      const calls = apiCalls();
      expect(calls.map(({ url, init }) => [init.method, url.pathname])).toEqual([
        ['GET', '/api/apps/microsoft-entra-id'],
        ['POST', '/api/configuration-canvas'],
      ]);
      expect(JSON.parse(calls[1].init.body)).toEqual({
        ...target, name: 'Entra groups', toolType: target.appId, entityType: 'groups', sections: fields,
      });
      expect(calls[1].init.redirect).toBe('error');
    });

    it('forwards canonical filters with pagination to earlier platform versions', async () => {
      await client.callTool({ name: 'veltrix_list_canvases', arguments: { ...target, page: 2 } });
      expect(Object.fromEntries(apiCalls()[0].url.searchParams)).toEqual({
        toolType: target.appId, entityType: 'groups', page: '2',
      });
    });

    it.each([
      { appId: CANVAS, configTypeId: 'groups' },
      { appId: 'Entra', configTypeId: 'groups' },
      { appId: target.appId },
      { configTypeId: target.configTypeId },
      { ...target, toolType: 'microsoft-intune' },
      { ...target, entityType: 'users' },
    ])('rejects incomplete or conflicting IDs before any request %j', async (ids) => {
      const result = await client.callTool({ name: 'veltrix_create_canvas', arguments: { name: 'Blocked', ...ids } });
      expect(result.isError).toBe(true);
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it.each([
      { ...detail, enabled: false },
      { ...detail, appId: 'microsoft-intune' },
      { ...detail, configurationTypes: [{ id: 'users', name: 'Users' }] },
      { ...detail, configurationTypes: [...detail.configurationTypes, ...detail.configurationTypes] },
      {},
    ])('blocks an unavailable or ambiguous target before writing %j', async (metadata) => {
      useCatalog(metadata);
      const result = await client.callTool({ name: 'veltrix_create_canvas', arguments: { name: 'Blocked', ...target } });
      expect(result.isError).toBe(true);
      expect(apiCalls().map(({ init }) => init.method)).toEqual(['GET']);
    });
  });

  describe('prompts', () => {
    it('registers the workflow prompts', async () => {
      const { prompts } = await client.listPrompts();
      expect(prompts.map((prompt) => prompt.name).sort()).toEqual([
        'veltrix_deployment_report',
        'veltrix_propose_change',
        'veltrix_triage_drift',
      ]);
    });

    it('the propose-change prompt keeps approval with humans', async () => {
      const prompt = await client.getPrompt({
        name: 'veltrix_propose_change',
        arguments: { change: 'forward firewall logs to the security index', app: 'splunk-enterprise' },
      });
      const text = (prompt.messages[0].content as { text: string }).text;

      expect(text).toContain('forward firewall logs to the security index');
      expect(text).toContain('splunk-enterprise');
      expect(text).toContain('veltrix_get_config_type_schema');
      expect(text).toMatch(/Approval is a human decision/);
    });

    it('the drift-triage prompt is read-only until the user chooses', async () => {
      const prompt = await client.getPrompt({ name: 'veltrix_triage_drift', arguments: { environment: 'production' } });
      const text = (prompt.messages[0].content as { text: string }).text;

      expect(text).toContain('production');
      expect(text).toMatch(/Do not resolve, acknowledge, redeploy or edit anything until I choose/);
    });
  });
});
