# Changelog

## Unreleased

- Analyze saved configuration dependencies, downstream impact and review order with the read-only `veltrix_analyze_relationships` tool in Main and Community.
- Read Community pipeline status from the authorized canvas and recent deployment history. Keep the native Main promotion flow response.
- Filter recorded passes by verified rollback, drift detection after a change and successful runner checks in both editions.
- Review recorded vendor tests by outcome, license block or UTC cutoff through the permission-checked `vendorResult` filter.
- Filter configuration types by unmatched HTTP routes or missing vendor tests with paginated, permission-checked results.
- Inspect packaged API route comparisons, recorded vendor lifecycle steps, license blocks and successful runner checks for each edition with `veltrix_get_endpoint_evidence`. Results distinguish recorded evidence from current tenant checks.
- Support Community API keys in stdio and HTTP with explicit `VELTRIX_EDITION=community`.
- Resolve tenant apps and configuration types by ID or whole words with `veltrix_resolve_app`.
- Preview a draft with `veltrix_preview_canvas` using the current template and packaged defaults without saving.
- Accept `appId` and `configTypeId` for draft creation and listing. Verify the app is enabled and owns the selected type before sending a draft.
- Reject HTTP redirects when forwarding API keys.

## 1.0.0

First npm release.

### Added

- Schema discovery: `veltrix_get_app`, `veltrix_get_config_type_schema`, `veltrix_get_environment_policy`.
- Approver lookup: `veltrix_list_approvers`.
- Review loop: `veltrix_list_canvas_comments`, `veltrix_add_canvas_comment`.
- Versions: `veltrix_get_canvas_history`, `veltrix_get_canvas_version`, `veltrix_compare_canvas_versions`, `veltrix_restore_canvas_version`, `veltrix_duplicate_canvas`, `veltrix_export_canvas`.
- Pipeline: `veltrix_get_pipeline_status`, `veltrix_pause_deployment`, `veltrix_resume_deployment`, `veltrix_promote_deployment`.
- Drift: `veltrix_detect_drift`, `veltrix_resolve_drift`.
- Reports: `veltrix_audit_logs`.
- Prompts: `veltrix_propose_change`, `veltrix_triage_drift`, `veltrix_deployment_report`.
- Complete tool annotations (`readOnlyHint`, `destructiveHint`, `idempotentHint`, `openWorldHint`) on every tool.
- Response-size cap (`VELTRIX_MCP_MAX_RESULT_CHARS`, default 60000) with a truncation notice.
- HTTP mode: `Host` header allowlist (`VELTRIX_MCP_ALLOWED_HOSTS`; localhost-only by default when a fallback key is configured), rejection of credentials that are not `vltx_` keys before any upstream call, graceful shutdown on `SIGTERM` / `SIGINT`.
- `--help` and `--version`.

### Fixed

- `veltrix_whoami` called `/api/auth/api-key/check`, which the platform removed; it returned 404. It now reads the key's status from `/api/api-keys/self` plus the tenant's organization and plan. It no longer lists the key's permissions, because the platform does not expose them.

### Changed

- Requires a Veltrix platform that enforces propose-only for API keys and lets role-bound keys list users and read configuration-type templates. On older platforms `veltrix_list_approvers` and `veltrix_get_config_type_schema` return 401.
- `@modelcontextprotocol/sdk` 1.32, `zod` 4, `express` 5.
- stdio mode refuses to start when `VELTRIX_API_KEY` is not a `vltx_` key.

## 0.1.0

Initial server: 26 tools over stdio and stateless Streamable HTTP, tier-entitlement gate, request timeouts. Not published to npm.
