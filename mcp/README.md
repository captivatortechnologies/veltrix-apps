# Veltrix MCP Server

Connect AI assistants (Claude Code, Claude Desktop, Cursor, or any MCP client) to your Veltrix tenant through the [Model Context Protocol](https://modelcontextprotocol.io).

**Propose-only, enforced by the platform.** An assistant can draft and validate configuration canvases, submit them for approval, deploy *already-approved* canvases, and read pipeline, drift and compliance state. **Approval decisions stay with people in the Veltrix portal.** This server has no approve or reject tool, and the Veltrix API itself refuses approval decisions made with an API key — so the guarantee holds even for a caller that bypasses this server and uses the key directly.

All authorization is enforced by the Veltrix API: the server forwards your role-bound API key on every call, so tenant isolation, RBAC, tier quotas and rate limits apply exactly as they do for any other API client.

## Quick start

1. In the Veltrix portal, create an API key bound to a role (Settings → API Keys). Keys without a role are rejected. Give the role only what the assistant should be able to do — see [Role recipes](#role-recipes).
2. Add the server to your MCP client.

**Claude Code**

```bash
claude mcp add veltrix \
  -e VELTRIX_API_URL=https://app.veltrixsecops.com \
  -e VELTRIX_API_KEY=vltx_... \
  -- npx -y @veltrixsecops/mcp-server
```

**Claude Desktop / Cursor** (`claude_desktop_config.json` / `.cursor/mcp.json`)

```json
{
  "mcpServers": {
    "veltrix": {
      "command": "npx",
      "args": ["-y", "@veltrixsecops/mcp-server"],
      "env": {
        "VELTRIX_API_URL": "https://app.veltrixsecops.com",
        "VELTRIX_API_KEY": "vltx_..."
      }
    }
  }
}
```

**Hosted endpoint (no install)** — for clients that can send a header to a remote Streamable HTTP server:

```bash
claude mcp add --transport http veltrix https://app.veltrixsecops.com/mcp \
  --header "Authorization: Bearer vltx_..."
```

Clients that only support OAuth for remote servers (for example custom connectors added in a web UI) cannot use the hosted endpoint yet; use the stdio setup above.

## Target an app by ID

The public `appId` comes from the app manifest and matches its directory in `veltrix-apps/apps`. The API also returns an internal `id` for the database row. Use `appId` for configuration calls. The pair `appId` and `configTypeId` identifies one configuration type. Several apps can each define a type called `groups`.

1. Call `veltrix_resolve_app` with `{"query":"Entra","configTypeQuery":"Security Groups"}`. It searches the connected tenant by exact app ID or whole words in the name and ID. The optional `configTypeQuery` narrows the results within the app. For `ambiguous_type`, ask the user to choose a configuration type. A single match includes `configurationTypes` with `configTypeId` and `name`. For `ambiguous`, ask the user which candidate to select. For `disabled`, enable the app in the portal before drafting.
2. Call `veltrix_get_config_type_schema` with `{"appId":"microsoft-entra-id","configTypeId":"groups"}`. Check the template for required fields. The same pair filters `veltrix_list_canvases`.
3. To preview an assigned Entra security group without saving it, pass these arguments to `veltrix_preview_canvas`.

```json
{
  "appId": "microsoft-entra-id",
  "configTypeId": "groups",
  "name": "Entra security groups",
  "items": [{ "name": "Reviewers" }]
}
```

4. For `needs_input`, correct the fields identified by `errors[].path`. For `ready_for_draft`, review `warnings` and `draft` with the user. Pass the complete `draft` object to `veltrix_create_canvas` when ready to save.
5. Call `veltrix_validate_canvas` with the returned canvas ID. Draft creation and validation leave the vendor tenant unchanged.

The preview reads the current app, template and packaged defaults through the Veltrix API. It folds each item's field groups into one section and checks required fields, visibility, static choices, lengths, numeric ranges and item limits. Legacy templates take one flat object per section in order. Keep passwords, secret values and file contents in the portal. Verify remote choices and any pattern warnings separately. The app validator runs after saving.

The server rechecks the app, enabled state and type before creating the draft. The older tool arguments `toolType` and `entityType` remain supported. Conflicting aliases are rejected. The draft request sends both representations in a single POST so earlier Veltrix APIs can use the same client.

## Review dependencies and change impact

Use `veltrix_analyze_relationships` before changing a saved configuration. Get the app’s folder ID with `veltrix_resolve_app`, choose an environment with `veltrix_list_environments` and find the saved canvas ID with `veltrix_list_canvases`. Replace the example UUIDs with IDs from the same tenant.

```json
{
  "appId": "microsoft-entra-id",
  "environmentId": "9a8b7c6d-5e4f-4321-9876-543210fedcba",
  "canvasId": "3f8e7d6c-5b4a-4938-a271-605948372615",
  "view": "impact"
}
```

| View | Scope and result |
| --- | --- |
| `plan` (default) | Review a canvas and all its prerequisites in the platform's order. Omit `canvasId` for the whole visible graph. The plan excludes downstream dependents unless they are also prerequisites. |
| `dependencies` | Follow references from the selected canvas to the configurations it requires. |
| `impact` | Follow references in reverse to find configurations that may be affected by changing the selected canvas. |
| `links` | See the individual fields behind each reference. The canvas in `from` depends on the canvas in `to`. Supply `canvasId` to restrict the list to links touching that canvas. |

For example, if a policy references a group and the group references another group, the policy's dependency view shows the two groups at distances 1 and 2. The impact view for the second group shows the first group and the policy. A shared dependency appears once. `viaCanvasId` identifies the previous canvas along one shortest path. Use `links` to inspect alternative references. A true `cycleThroughTarget` means the traversal found a path back to the selected canvas.

Check `held` across the full plan before reviewing individual pages. An explicit platform block has `hold: "blocked"`. A configuration absent from the order has `hold: "not_ordered"` unless explicitly blocked. Both have a null `position`. Resolve holds and check approvals separately. A position conveys only a review sequence. The tool never approves, deploys, rolls back or contacts a vendor.

Results appear in `items`. Request `page` starting at 1 with an optional `limit` from 1 to 30 (default 15). Follow `nextPage` until null. Every page reads the current graph. Restart from page 1 if the relationships change.

Both editions need `GET /api/apps/{appId}/relationships?environmentId={environmentId}` with tenant, app, environment and canvas read permissions enforced by the platform. MCP sends the caller's role-bound key and uses only the graph returned by that route. An empty impact list means no visible dependents were reported. Unreadable or unresolved references and changes outside Veltrix can still affect a deployment. An unavailable endpoint, dangling edge, contradictory order or partial graph returns an error. MCP does not search canvas field values or other environments as a fallback.

## Inspect endpoint evidence

Call `veltrix_get_endpoint_evidence` with `{"appId":"microsoft-entra-id"}` for the enabled app's aggregate coverage. Add a configuration ID to request individual method and path observations.

```json
{
  "appId": "microsoft-entra-id",
  "configTypeId": "groups"
}
```

Detailed results require access to the configuration type's canvas template. The MCP server checks this permission with the connected Veltrix API on every call. The lookup reads a packaged report and never calls a vendor endpoint.

- `provenance.source` is `packaged_snapshot`. The only current tenant checks concern access in Veltrix. `provenance.currentTenantVendorCheck` is always `not_run`, including when a recorded vendor test passed.
- `recorded` and `provenance.apiReviewRecorded` identify the offline API review. `provenance.offlineLifecycleRecorded` dates the separate offline lifecycle report that accompanies the vendor results. Each recorded vendor run has its own timestamp.
- `routes` lists example requests, reference path templates and links when available. A `matched` entry means the method and path matched a reference. Payloads, permissions and vendor responses require separate tests.
- `coverage` distinguishes traced HTTP, other transports, blocked operations and untraced configurations. An empty HTTP list alone does not establish that an integration is working or broken.
- `vendorTest.status` is `passed`, `incomplete` or `unrecorded` for the configuration as a whole. A pass covers the recorded lifecycle through rollback and verification of removal or restoration. It cannot establish that every route works on your installation.
- Recorded tests include the vendor `version`, `recorded` time and ordered `steps`. An incomplete test may include a license restriction in `blocked`. Unrecorded tests return only their status.
- `vendorTest.runners.Main` and `vendorTest.runners.Community` list successful runner checks for each edition. For example, `driftAfterChange` means the runner detected drift after a change. An omitted check has no recorded success. These lists are independent of the vendor lifecycle result.

### Find evidence gaps in an app

To find configuration types you can read, call `veltrix_get_endpoint_evidence` with a gap filter.

```json
{
  "appId": "microsoft-entra-id",
  "gap": "either",
  "limit": 10
}
```

| Filter | Included configuration types |
| --- | --- |
| `unmatched_routes` | At least one recorded HTTP route is unverified, under review, internal or deprecated. Non-HTTP operations alone do not count. |
| `no_vendor_test` | No vendor run is recorded. A partial or license-blocked run counts as recorded. |
| `either` | Either condition applies. Each configuration type appears once. |

Each entry in `gaps` contains only `configTypeId`, `unmatchedRoutes` and `vendorTestStatus`. A shared route counts once for each owner.

### Review recorded vendor runs

To see which configuration tests were blocked by licensing, call `veltrix_get_endpoint_evidence` with the app ID and `vendorResult`.

```json
{
  "appId": "cribl",
  "vendorResult": "blocked",
  "limit": 5
}
```

| `vendorResult` | Included records |
| --- | --- |
| `recorded` | All recorded vendor runs, regardless of outcome. |
| `passed` | Runs that passed the recorded lifecycle. |
| `incomplete` | Runs that did not pass, including license blocks. |
| `blocked` | Incomplete runs with a recorded license restriction. Offline transport blocks are tracked separately. |

Each item in `vendorRuns` includes `configTypeId`, `status`, `version`, the run's `recorded` timestamp and the `blocked` reason when available. A blocked run keeps its `incomplete` status. The snapshot holds one result per tested configuration type. Use `gap: "no_vendor_test"` separately for types with no recorded vendor test.

For older results, add `recordedBefore` with a UTC timestamp such as `2026-12-01T00:00:00Z`. The cutoff excludes runs at or after that instant and is independent of the API review date.

### Check rollback and drift results

To find readable Cribl configurations with a verified rollback, drift detection after a change and successful runner checks in both editions, use the following request.

```json
{
  "appId": "cribl",
  "vendorResult": "passed",
  "requiredChecks": ["rollback_verified", "drift_after_change", "both_edition_runners"],
  "limit": 5
}
```

Every requested check must appear in the same recorded pass. Select just one or two checks to broaden the query. `requiredChecks` must be a nonempty list of distinct checks and requires `vendorResult` set to `passed`. You can also specify `recordedBefore`.

| Check | Required evidence |
| --- | --- |
| `rollback_verified` | A deployment followed by rollback and then verification of removal or restoration. |
| `drift_after_change` | A recorded detection step after deployment and successful `driftDetect` and `driftAfterChange` checks in both Main and Community. A clean baseline alone is insufficient. |
| `both_edition_runners` | Both editions recorded successful `validate`, `getStatus`, `healthCheck` and baseline `driftDetect` checks. Include `drift_after_change` separately to require an actual change. |

Each `vendorRuns` row and each recorded `vendorTest` detail includes `passedChecks`. An incomplete or license-blocked run has an empty list. An omitted check can mean the evidence was missing or the check was skipped. The lookup reads existing results without rerunning the checks.

### Page through filtered evidence

Use one of `gap`, `vendorResult` or `configTypeId` per request. Both list filters check template access for up to four candidates at a time. They omit inaccessible or missing templates and configurations absent from the snapshot. The app summary reports the number absent under `coverage.missingFromSnapshot`.

Results are sorted by configuration ID. The page size defaults to 10 and accepts 1 to 20. To continue, keep the same app, filter, required checks and cutoff and pass `nextAfterConfigTypeId` as `afterConfigTypeId` until the response returns `null`. To inspect a result, call the same tool with only `appId` and `configTypeId`. Access is checked again on each request.

### Refresh the packaged review

Run this command from `veltrix-apps/mcp` with the app repository's root development dependencies installed.

```bash
npm run snapshot:endpoints -- ../../Veltrix/client/src/pages/sandboxes/api-review.json ../../veltrix-community/client/src/pages/sandboxes/api-review.json
```

Each input requires its adjacent `assurance.json`. Supply both editions for a release. The generator checks that both pairs of reports agree and sets `provenance.editionsCompared` to true. With a single input this flag is false. The generator validates app and configuration identities against the manifests, checks trace ownership and rejects incomplete passing lifecycles, unknown step names and missing edition lists. If the vendor test harness adds a step or block code, review it before updating the allowlist in `scripts/snapshot-endpoints.js`.

The command writes only `mcp/data/endpoint-evidence.json` after validation. Restart the MCP process to load an updated snapshot. Include this file when building a release.

## Choose the platform edition

The default `VELTRIX_EDITION=main` requires a key starting with `vltx_`. Community instances issue an unprefixed 32-byte key encoded as 43 base64url characters. For Community, explicitly set `VELTRIX_EDITION=community` in the server process for either stdio or HTTP. The configured edition applies to the whole process, including HTTP fallback keys. Run separate processes for separate editions.

For local development, point `VELTRIX_API_URL` at the backend origin, for example `http://localhost:5000` for Main or `http://localhost:8731` for Community. Use a role-bound key issued by the matching instance. Supply it through `VELTRIX_API_KEY` in the MCP host environment. The MCP process sends the key directly to that origin and rejects redirects.

### Read a canvas pipeline status

Call `veltrix_get_pipeline_status` with `canvasId` from `veltrix_list_canvases`.

- Main returns the native pipeline status, including any configured promotion stages and gates. Errors from that route are preserved.
- Community has no promotion flow. The tool reads `GET /api/configuration-canvas/{id}` first, then `GET /api/pipeline/canvas/{id}/deployments` with the same API key. Both reads must succeed and match the requested canvas. Access denials and missing resources return errors.
- Community reports `canvasStatus` separately from `recentDeployments`, with `configured` and `promotionFlowAvailable` both false and an empty `stages` list. The result omits canvas fields, deployment artifacts and actor data. The five most recent deployments appear newest first. When `hasMoreDeployments` is true, use `veltrix_list_canvas_deployments` to request additional history.

## Tools

| Group | Tools |
|---|---|
| Identity | `veltrix_whoami` |
| Catalog | `veltrix_get_endpoint_evidence`, `veltrix_resolve_app`, `veltrix_list_apps`, `veltrix_get_app`, `veltrix_get_config_type_schema`, `veltrix_list_environments`, `veltrix_get_environment_policy`, `veltrix_list_components` |
| Canvases | `veltrix_analyze_relationships`, `veltrix_preview_canvas`, `veltrix_list_canvases`, `veltrix_get_canvas`, `veltrix_create_canvas`, `veltrix_update_canvas`, `veltrix_duplicate_canvas`, `veltrix_export_canvas`, `veltrix_delete_canvas` |
| Versions | `veltrix_get_canvas_history`, `veltrix_get_canvas_version`, `veltrix_compare_canvas_versions`, `veltrix_restore_canvas_version` |
| Approvals | `veltrix_list_approvers`, `veltrix_submit_canvas_for_approval`, `veltrix_get_canvas_approvals` |
| Review | `veltrix_list_canvas_comments`, `veltrix_add_canvas_comment` |
| Pipeline | `veltrix_validate_canvas`, `veltrix_get_pipeline_status`, `veltrix_deploy_canvas`, `veltrix_list_canvas_deployments`, `veltrix_get_deployment`, `veltrix_pause_deployment`, `veltrix_resume_deployment`, `veltrix_promote_deployment`, `veltrix_rollback_deployment`, `veltrix_pipeline_summary`, `veltrix_environment_matrix` |
| Drift | `veltrix_list_drift`, `veltrix_get_canvas_drift`, `veltrix_check_canvas_drift`, `veltrix_detect_drift`, `veltrix_resolve_drift`, `veltrix_get_drift_schedule`, `veltrix_set_drift_schedule`, `veltrix_clear_drift_schedule` |
| Reports | `veltrix_compliance_report`, `veltrix_security_overview`, `veltrix_audit_logs` |

Every tool carries MCP annotations (`readOnlyHint`, `destructiveHint`, `idempotentHint`, `openWorldHint`) so clients can auto-approve reads and confirm writes.

**Deliberately absent:** approve / reject / set-status, credentials and secrets, user / role / API-key management, app install / enable, and environment or component writes.

`veltrix_whoami` → `veltrix_resolve_app` → `veltrix_get_config_type_schema` → `veltrix_preview_canvas` → `veltrix_create_canvas` → `veltrix_validate_canvas` → `veltrix_list_approvers` → `veltrix_submit_canvas_for_approval` → *(a person approves in the portal)* → `veltrix_deploy_canvas` → `veltrix_get_deployment`.

## Prompts

| Prompt | What it does |
|---|---|
| `veltrix_propose_change` | Drafts, validates and submits a change for human approval, then stops |
| `veltrix_triage_drift` | Explains unresolved drift and recommends an action per item, read-only until you choose |
| `veltrix_deployment_report` | Reports what is deployed where and what needs attention |

## Role recipes

The key's bound role decides what the assistant can do. Start narrow.

| Use | Permissions on the role |
|---|---|
| Read-only analyst | `configuration-canvas:read` (canvases, pipeline, drift, environments), `component:read`, `report:read` |
| Change author | the above, plus `configuration-canvas:write`, `user:read` (to look up approvers), and read on the configuration types it should author |
| Operator | the above; deploy, pause, promote and rollback use `configuration-canvas:write` and are still gated by approval and environment policy |

`veltrix_whoami` confirms the key is valid, when it expires, and which tenant and plan it belongs to. It does not list permissions; a tool that needs one the role lacks returns a 403 that says so.

Changes made with a key are attributed in the audit trail to that key's own identity, shown as **API: \<key name\>**, so reviewers can see which assistant or integration proposed a change. That identity cannot sign in and cannot be named as an approver.

## Configuration

| Setting | Default | Purpose |
|---|---|---|
| `VELTRIX_EDITION` | `main` | Set `community` for unprefixed Community keys |
| `VELTRIX_API_URL` | `http://localhost:5000` | Base URL of the Veltrix API |
| `VELTRIX_API_KEY` | — | API key. Required for stdio; optional server-side fallback in HTTP mode |
| `--http` | off | Serve Streamable HTTP on `POST /mcp` instead of stdio |
| `VELTRIX_MCP_PORT` / `--port` | `5100` | HTTP port |
| `VELTRIX_MCP_HOST` / `--host` | `127.0.0.1` | HTTP bind address. Loopback by default, because this endpoint forwards API keys |
| `VELTRIX_MCP_ALLOWED_HOSTS` | — | Comma-separated `Host` header allowlist for HTTP mode (hostnames, no ports) |
| `VELTRIX_API_TIMEOUT_MS` | `30000` | Per-request API timeout, kept under MCP client timeouts so failures read clearly |
| `VELTRIX_MCP_MAX_RESULT_CHARS` | `60000` | Cap on one tool result. Larger responses are truncated with a notice telling the assistant how to narrow the request |

`veltrix-mcp --help` and `veltrix-mcp --version` print usage and the version.

## Self-hosting the HTTP transport

```bash
VELTRIX_API_URL=https://veltrix.internal.example.com \
VELTRIX_MCP_ALLOWED_HOSTS=mcp.example.com \
npx -y @veltrixsecops/mcp-server --http --port 5100
```

- The server is stateless: each `POST /mcp` is bound to the key on that request (`Authorization: Bearer <api-key>` or `x-api-key`), so one process serves many tenants and scales horizontally with no session affinity. `GET /healthz` is the health probe.
- It binds loopback by default. Put it behind a TLS-terminating reverse proxy rather than exposing it directly, and disable response buffering for the `/mcp` location.
- Set `VELTRIX_MCP_ALLOWED_HOSTS` to the public hostname to reject requests with any other `Host` header. If you set `VELTRIX_API_KEY` as a fallback in HTTP mode, the process holds a credential, so `Host` is restricted to localhost unless you set the allowlist.
- On `SIGTERM` / `SIGINT` the server stops accepting connections and lets in-flight calls finish (10 seconds) before exiting.

In the standard Veltrix production deployment this runs as the `veltrix-mcp` PM2 service on loopback `:5100`, proxied by nginx at `https://app.<your-domain>/mcp`.

## Plan requirement

When the platform exposes the MCP entitlement endpoint, the server checks access before using the API. A disabled entitlement blocks tool calls. Community instances without this endpoint continue to enforce API key permissions.

## Development

```bash
cd mcp
npm install
npm run build
npm test            # unit tests (mocked API)
npm run smoke:catalog # offline catalog and routing checks over stdio
npm run dev         # stdio against VELTRIX_API_URL
npm run smoke       # live end-to-end against a running Veltrix dev stack
```

`npm run smoke:catalog` uses the manifests in the surrounding repository and its root development dependencies. It starts an isolated loopback API fixture, checks synthetic relationship graphs for each manifest type, compares paginated gaps, vendor outcomes and required checks with individual endpoint evidence, checks unknown-field rejection and draft routing for every app/type pair with the built MCP server and runs the actual Entra groups validator on the example draft. It does not sign in or contact a vendor. Run it with `VELTRIX_EDITION=community` to exercise Community key handling.

`npm run smoke` signs in as the dev user, mints a key, drives the tools over stdio, and asserts that the key cannot approve, reject or force-approve a canvas through the REST API.

Releases publish to npm from a `mcp-v<version>` tag (`.github/workflows/publish-mcp.yml`); the tag must match `package.json`.

## License

MIT
