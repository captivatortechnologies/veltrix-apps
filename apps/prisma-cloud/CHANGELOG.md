# Changelog

All notable changes to this app are documented here. This project adheres to
[Semantic Versioning](https://semver.org/).

> **Standing rule:** every version bump ships a CHANGELOG entry. CI compares the
> manifest `version` against the previous commit and fails the build if it
> changed without a matching `## <version>` heading here. Keep `package.json`
> `version` equal to `manifest.yaml` `version`.

## 0.7.0 — 2026-12-02

### Changed — Overview and Setup Guide use the platform's shared pages

The Overview now shows this organization's setup progress, its pipeline at a
glance and the configuration types as links, instead of static text. The Setup
Guide lists every step on one page, links each step to the page where it is
done, uses the same words as the navigation, and ticks steps as they are
completed. Requires a platform released in 2026-12 or later.

## 0.6.1 — 2026-09-16

### Fixed — drift no longer claims "in sync" from a run that could not look

`driftDetect` returned `{ hasDrift: false, diffs: [] }` when it had no usable
credential, and again when the vendor refused the read. That is not "I checked
and found nothing" — it is "I never looked". The platform cannot tell the
difference: it treats `hasDrift: false` as a positive assurance and resolves the
component's outstanding drift record with `drift_cleared`.

So a rotated credential, a de-scoped API user or a vendor maintenance window
silently wiped real drift on the next scheduled run, and the console showed a
clean estate.

Those paths now return `checked: false` (`DriftResult.checked`, SDK 3.9.0), on
which the platform records nothing and clears nothing. Where a handler loops
over several objects and skips the ones it could not read, the run reports
`checked: false` too, rather than "in sync" from a partial view. A return that
genuinely established "nothing is deployed, so there is no drift" is unchanged.

`veltrix validate` now rejects the bare form, so it cannot come back.

## 0.6.0 — 2026-08-05

### Added
- **Users** configuration type — manage Prisma Cloud console users (email,
  first/last name, time zone, role assignment, access-key permission) as code
  via `/v2/user` and `/user/{email}`. Matched by email (Prisma's own identity
  key — there is no surrogate id for this resource); no password is ever set
  or read — a new profile is provisioned with no credential and Prisma emails
  the user its own setup link. `enabled` is toggled through the dedicated
  `PATCH /user/{email}/status/{enabled}` endpoint (it is read-only on the
  profile object itself). Prisma's read API only ever returns a user's single
  active role id, never the full multi-role `roleIds` set it was created
  with — drift detection and rollback are scoped to what is actually
  readable, and the full `roleIds` list is carried forward from what this app
  last applied rather than guessed from a live read. Reconcile only deletes
  users this app created.
- **Integrations** configuration type — manage Prisma Cloud integrations
  (name, type, non-secret config) via `/integrations`. Scoped to
  `aws_security_hub` and `google_cscc`, the only 2 of 15 documented
  integration types with zero embedded secret material (the other 13 —
  Slack, Splunk, PagerDuty, webhook, Jira, ServiceNow, Okta, Qualys, Tenable,
  Snowflake, Cortex XSOAR, Microsoft Teams, Amazon SQS/S3/Security Lake,
  Azure Service Bus — each embed a real API key, token, password, private key,
  or a Terraform-provider-`Sensitive`-flagged externalId, and are deferred).
  Matched by name (the id is stored for rename-safety); `integrationType` is
  immutable after creation (Prisma's update endpoint does not accept it) — a
  live/declared mismatch is flagged as a deploy failure rather than silently
  ignored. Feeds the `integrationId` some Notification Templates reference.
  Reconcile only deletes integrations this app created.
- **Anomaly Settings** configuration type — tune Prisma Cloud's built-in,
  per-policy anomaly-detection models (`alertDisposition`,
  `trainingModelThreshold`) via `GET`/`POST /anomalies/settings/{policyId}`.
  Distinct from the existing Anomaly Trusted List type (which manages
  suppression entries, not model tuning). No create/delete — every anomaly
  policy already has settings; this is a declared-fields-only overlay (blank
  = leave unchanged), matching the Enterprise Settings type's GET-merge-PUT
  convention. `policyId` is a raw id, consistent with how this app already
  references anomaly policies elsewhere (Anomaly Trusted List's
  `applicablePolicies`) — not resolved from a name.
- `lib/prismacloud.ts` — added a `PATCH` method/verb to `PcClient` (needed by
  the Users type's enable/disable endpoint, whose value is a path segment,
  not a body).

### Notes
- Re-verified all 17 existing configuration types against the current CSPM
  API (via the authoritative per-resource OpenAPI specs published in
  `PaloAltoNetworks/pan.dev`) — no drift found in any previously-modeled
  path or body shape.
- Researched Prisma Cloud Compute (CWPP) and Data Security (DSPM) as
  candidate surfaces per the app's own README Coverage guidance; both remain
  out of scope as separate product surfaces/API dialects — see README
  Coverage for the full, cited reasoning (including why Cloud Accounts, SSO,
  and Compute's Collections/Custom Rules were researched but not built this
  pass).
- Added a `## Coverage` section to the README documenting every managed and
  intentionally-excluded surface, cited against the source API docs.

## 0.5.0 — 2026-07-26

### Added
- **Saved Searches** configuration type — manage saved RQL searches (name, query,
  searchType, cloudType, time range) as code. Searches are id-addressed with a
  client-supplied UUID stored for stability; the name is unique and immutable, so
  they are matched by name. Saved searches are the dependency for Config/IAM/
  Network/Audit custom policies. Reconcile only deletes searches this app created.
- **Custom Policies** configuration type — manage custom security policies (name,
  policyType, cloudType, severity, enabled, labels and a rule with type +
  saved-search criteria) as code. Matched by name (the policyId is stored for
  rename-safety); built-in systemDefault policies are protected; POST returns no
  body so the app re-lists by name to resolve the policyId; reconcile only deletes
  custom policies this app created.
- **Alert Rules** configuration type — manage alert rules / scan configs (name,
  policy selection via scanAll or policies/labels, target scope of account groups/
  regions/tags, and per-state notification flags, with an optional
  alertRuleNotificationConfig blob) as code. Matched by name (the
  policyScanConfigId is stored for rename-safety); create returns no body so the
  app re-lists by name; reconcile only deletes rules this app created.
- **Login IP Allow Lists** configuration type — manage trusted login IP allow
  lists (name, 1–10 CIDR blocks, description) as code. Matched by name (the id is
  stored for rename-safety); the enable/disable status toggle is intentionally out
  of scope; reconcile only deletes lists this app created.
- **Permission Groups** configuration type — manage custom permission groups
  (name, accepted scopes, feature grants) as code. Only Custom groups are managed;
  Default and Internal groups are protected. Matched by name (the id is stored for
  rename-safety); reconcile only deletes groups this app created.
- **Collections** configuration type — manage collections (name, description and
  asset scoping by account groups, cloud accounts and code repositories) as code.
  Matched by name (the id is stored for rename-safety); reconcile only deletes
  collections this app created.
- **Anomaly Trusted Lists** configuration type — manage anomaly trusted lists
  (name, trustedListType, applicable anomaly policies and typed entries that
  suppress anomaly alerts) as code. Matched by name (the id is stored for
  rename-safety); reconcile only deletes lists this app created.
- **Trusted Alert IPs** configuration type — manage trusted alert IPs (name and
  CIDR entries) excluded from network anomaly alerting, as code. Distinct from the
  login IP allow list. Matched by name (the uuid is stored for rename-safety);
  reconcile only deletes lists this app created.
- **Notification Templates** configuration type — manage notification templates
  (name, integrationType of email/jira/service_now, integrationId and a validated
  templateConfig blob) as code. jira/service_now templates reference an
  Integration. Matched by name (the id is stored for rename-safety); reconcile
  only deletes templates this app created.
- **Reports** configuration type — manage scheduled report definitions (name,
  reportType, cloudType and a validated target/schedule blob) as code. Manages the
  report definition/schedule, never the generated artifact. Matched by name (the
  id is stored for rename-safety); reconcile only deletes reports this app created.
- **Enterprise Settings** configuration type — manage tenant-wide enterprise
  settings (session timeout, access-key validity, notification and default-policy
  options) as a singleton via GET-merge-PUT of only the declared fields (blanks
  leave live values untouched; boolean fields are tri-state). Rollback restores the
  full pre-deploy snapshot; there is no create/delete.

## 0.4.0 — 2026-07-26

### Added
- **Compliance Sections** configuration type — manage custom compliance sections
  under a custom requirement as code, completing the standard → requirement →
  section tree. Each section resolves its parent standard by name then its parent
  requirement by `requirementId`, and is matched by `sectionId` within the
  requirement (the id is stored for rename-safety) and reconciled
  (description/viewOrder). Built-in standards, requirements and sections are
  protected; reconcile only deletes sections this app created.
- **Roles** configuration type — manage Prisma Cloud user roles (name, roleType,
  account groups, resource lists, restrict-dismissal) as code. `roleType` may be a
  built-in role type or a custom permission group name. Roles are matched by name
  (the id is stored for rename-safety) and reconciled; reconcile only deletes
  roles this app created.
- **Resource Lists** configuration type — manage Prisma Cloud resource lists
  (name, resourceListType of TAG / RESOURCE_GROUP / COMPUTE_ACCESS_GROUP, and
  members as a JSON array) as code. Lists are matched by name (the id is stored
  for rename-safety) and reconciled; reconcile only deletes lists this app
  created.

## 0.3.0 — 2026-07-26

### Added
- **Compliance Requirements** configuration type — manage custom compliance
  requirements under a custom compliance standard as code, with the full pipeline
  handler set. Each requirement declares its parent standard by name (resolved to
  a complianceId at deploy — the standard must already exist); requirements are
  matched by `requirementId` within the standard (the id is stored for rename-
  safety) and reconciled (name/description/viewOrder). Built-in standards are
  protected; reconcile only deletes requirements this app created.

## 0.2.0 — 2026-07-26

### Added
- **Account Groups** configuration type — manage Prisma Cloud account groups
  (name, description, and member cloud-account ids) as code, with the full
  pipeline handler set. Groups are matched by name (Prisma has no lookup-by-name)
  with the id stored for rename-safety; create returns the id; auto-created
  groups are protected; reconcile only deletes groups this app created (Prisma
  blocks deleting a group still referenced by a cloud account or alert rule).

## 0.1.0 — 2026-07-26

### Added
- Initial release. Prisma Cloud CSPM API client (`lib/prismacloud.ts`) with
  access-key login (`POST /login` → JWT), the `x-redlock-auth` header, automatic
  re-login on 401, and `x-redlock-status` error-key parsing.
- **Compliance Standards** configuration type — manage Prisma Cloud custom
  compliance standards (name + description) as code, with the full pipeline
  handler set: validate, deploy, rollback, drift detection, health check and
  status. Standards are matched by name (Prisma has no lookup-by-name and
  enforces name uniqueness); built-in (system default) standards are protected;
  create returns no id so the app re-fetches to resolve it; reconcile only
  deletes standards this app created.
- Client UI — Overview, Setup Guide and Connections pages built on
  `@veltrixsecops/app-sdk/ui`; Connections uses the shared `<ConnectionsManager>`
  configured for the access-key credential and the `prisma-cloud` deploy target.
- Connection test (`handlers/testConnection.ts`) logging in and calling
  `GET /compliance`.
