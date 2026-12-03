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

## 0.6.3 — 2026-09-17

### Fixed — an error delivered inside an HTTP 200 is no longer an empty tenant

Netskope answers some endpoints `{ "status": "error", "message": … }` with a
200, so `res.ok` was true, the list extractors found no array and returned `[]`,
and every collection-backed configuration type concluded the tenant held none of
these. Deploy re-created every declared object — with the rollback record then
pointing at the duplicate rather than the original — and drift reported them all
as critically deleted. Both pagers now treat the envelope as the refusal it is.

### Fixed — two tenant-wide singletons could be overwritten unrecorded

- **`npa-publishers-alerts-configuration`** treated ANY failed read as "never
  configured". The comment justified only the 404, but the code applied it to a
  403, a 500 and a transport error too — so a transient blip recorded
  `existed: false`, the PUT replaced the tenant-wide publisher alerting policy,
  and the rollback that followed said "Nothing to restore" and made no call.
  Nobody is paged for a publisher upgrade or connection failure again, and the
  only copy of the policy is gone. The 404 reading is kept; everything else now
  refuses before writing.

- **`npa-local-broker-config`** recorded an empty prior from a 200 error
  envelope, and its rollback wrote `hostname: ''` whenever nothing had been
  recorded — clearing the tenant-wide broker hostname in the name of an undo.
  A hostname that was genuinely empty before the deploy is still restored as
  empty; the difference between that and "nothing was captured" is now kept.

## 0.6.2 — 2026-09-16

### Fixed — the documented alternative credential field was dead code

The resolver read `credential.password ?? credential.apiToken`. `CredentialRef.password` is a
non-optional `string` and the platform supplies it as `''` rather than null, so
`??` never fell through: the alternative field this app's own
`MISSING_CREDENTIAL_MESSAGE` tells the operator they may use was never read.

A tenant that stored its secret where the documentation said got a silent, total
refusal from every handler — and because `driftDetect` reports `checked: false`
without a usable credential, nothing ever alarmed about it either. The operator
sees a connection that simply does not work, with no indication why.

`||` is the right operator here: an empty credential field means "not set".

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
Research-first exhaustiveness pass against Netskope's official open-source
Terraform provider (`netskopeoss/terraform-provider-netskope`, generated
directly from Netskope's internal OpenAPI spec) — verified against the
provider's published v0.4.8 schema, its `docs/api-audit/*.md` real-traffic
audits, and its `internal/sdk/*.go` operation source, not just its docs. Five
genuine, previously-untapped, round-trippable config types added, each with
the full pipeline handler set:

- **Custom Categories** — custom URL categories that group URL lists,
  destination profiles and predefined Netskope categories under one name for
  Real-time Protection and other policies. URL list and destination profile
  membership is given by name and resolved to ids at deploy. PATCH
  auto-deploys (`interactive=false`). Backed by `/api/v2/profiles/customcategories`.
- **Service Objects** — named port/protocol groups (tcp/udp/tcp+udp ranges,
  optional icmp) for firewall and steering policies. Netskope's own
  `PREDEFINED` objects are never a match target and never reconciled away.
  Backed by `/api/v2/profiles/serviceobjects`.
- **NPA Local Broker Config** — the tenant-wide hostname setting applied to
  every NPA local broker. Singleton; no delete operation exists on this
  endpoint (rollback restores the prior hostname, never removes it). Backed
  by `/api/v2/infrastructure/lbrokers/brokerconfig`.
- **NPA Publisher Alerts Configuration** — the tenant-wide alert
  notification policy for NPA publishers (admin recipients, event types,
  monitored users). Singleton; uniquely uses a camelCase JSON body unlike
  the rest of the v2 API; no delete operation exists on this endpoint.
  Backed by `/api/v2/infrastructure/publishers/alertsconfiguration`.
- **AI Gateway Appliances** — the appliance record itself (host, HTTP/HTTPS
  port config, associated AI providers/MCP servers by name, optional SKU
  add-on capacity packs). The endpoint's one-time JWT enrollment token
  (returned only inline on create) is never read, stored or diffed. Update
  uses PATCH (the API's own OAS documents PUT, but the live endpoint only
  accepts PATCH). Backed by `/api/v2/aig/appliances`.

### Verified, not changed
Custom Categories / Service Objects / AI Gateway Appliances were the only
genuine gaps found. Real-time Protection policies, API-Data-Protection
policies, DLP profiles/rules, RBAC admin Roles (as opposed to the existing
RBAC **Labels** type) and notification templates were investigated and
excluded — see the README **Coverage** section for the sourced reasoning
behind each.

## 0.5.0 — 2026-07-26

### Added
Twelve new configuration types, each with the full pipeline handler set
(validate, deploy, rollback, drift detection, health check, status). All are
name/site-keyed with the object id stored for rename-safety, reconcile only
deletes what the app created, and none needs a separate deploy/apply step.

- **NPA Policy Groups** — named NPA rule-group containers. Built-in groups
  (`can_be_edited_deleted=false`) are preserved and never modified or deleted.
  Backed by `/api/v2/policy/npa/policygroups`.
- **NPA Policy Rules** — private-app policy rules (action, private apps/tags,
  users, groups, access methods, device classifications and network scoping).
  The policy group is given by name and resolved to a `group_id`; a PUT sends the
  full spec; create is eventually-consistent and retried. Backed by
  `/api/v2/policy/npa/rules`.
- **DNS Security Profiles** — logging plus `domain_config`, `tunnel_config` and
  `custom_config` as validated JSON. PATCH auto-deploys; `business_categories`
  are never sent; the first list call is retried past a "migration in progress"
  400. Backed by `/api/v2/profiles/dns`.
- **Destination Profiles** — network-location profiles (match type, destination
  values and RBAC labels resolved by name to `label_ids`). Backed by
  `/api/v2/profiles/destinations`.
- **GRE Tunnels** — branch connectivity keyed on `site`, with source IP, POP
  names (validated against the live GRE POPs), bandwidth and XFF options. Backed
  by `/api/v2/steering/gre/tunnels`.
- **IPSec Tunnels** — branch connectivity keyed on `site`, with a write-only
  pre-shared key (re-sent every deploy, never compared for drift), encryption,
  POP names (validated) and IKE options. Backed by
  `/api/v2/steering/ipsec/tunnels`.
- **Publisher Upgrade Profiles** — NPA publisher auto-upgrade schedules (release
  channel, docker tag, 5-field CRON and timezone), keyed on name with the
  `external_id` stored. Backed by `/api/v2/infrastructure/publisherupgradeprofiles`.
- **NPA Local Brokers** — local brokers (public-IP access mode, IP overrides,
  RBAC labels resolved by name and geo metadata); runtime registration state is
  ignored. Backed by `/api/v2/infrastructure/lbrokers`.
- **AI Gateway Providers** — custom AI providers (schema, host, port, protocol)
  with a write-only certificate. Backed by `/api/v2/aig/aiproviders`.
- **AI Gateway MCP Servers** — custom MCP servers (host, port, path, protocol,
  optional tools/resources/prompts filters) with a write-only certificate.
  Backed by `/api/v2/aig/mcpservers`.
- **AI Gateway Rate Limits** — rate-limit rules with match criteria and threshold
  managed as validated JSON, appliance scoping and a custom response. Backed by
  `/api/v2/aig/ratelimits`.
- **AI Gateway Token Groups** — API token group containers (name + description;
  not the per-token secrets). Backed by `/api/v2/aig/tokengroups`.
- `extractProfileObject` helper in the Netskope API client for the profiles
  family (`/profiles/*`), whose create and GET-by-id responses return the bare
  object with no `{status, data}` envelope.

## 0.4.0 — 2026-07-26

### Added
- **NPA Publishers** configuration type — manage Netskope Private Access
  publishers (name + local broker connect) as code, with the full pipeline
  handler set. Publishers are id-addressed with no lookup-by-name, so the app
  matches by name and stores the publisher_id for rename-safety; updates use
  PATCH with no deploy/apply step; reconcile only deletes publishers this app
  created. Backed by `/api/v2/infrastructure/publishers`.
- **Private Apps** configuration type — manage Netskope Private Access private
  apps (host, TCP/UDP protocols, publishers and access options) as code, with
  the full pipeline handler set. Apps are id-addressed with no lookup-by-name, so
  the app matches by app_name and stores the id for rename-safety; a PUT sends
  the full desired spec each deploy (no deploy/apply step); declared publisher
  names/ids are resolved against the live publisher inventory; reconcile only
  deletes apps this app created. Backed by `/api/v2/steering/apps/private`.
- `getAllNpa`, `extractNpaList` and `extractNpaObject` helpers in the Netskope
  API client for the NPA `{status, data}` response envelope.

## 0.3.0 — 2026-07-26

### Added
- **RBAC Labels** configuration type — manage Netskope RBAC labels (name +
  color) as code, with the full pipeline handler set. Labels are id-addressed
  with no lookup-by-name, so the app matches by name and stores the id for
  rename-safety; updates use PATCH with no deploy/apply step; reconcile only
  deletes labels this app created.
- `PATCH` support in the Netskope API client.

## 0.2.0 — 2026-07-26

### Added
- **Device Classification Tags** configuration type — manage Netskope device
  classification tags (name + description) as code, with the full pipeline
  handler set. Tags are id-addressed with no lookup-by-name, so the app matches
  by name and stores the id for rename-safety; updates use PUT with no
  deploy/apply step; reconcile only deletes tags this app created.

## 0.1.0 — 2026-07-26

### Added
- Initial release. Netskope REST API v2 client (`lib/netskope.ts`) with
  `Netskope-Api-Token` header auth, limit/offset pagination and 429 backoff.
- **URL Lists** configuration type — manage Netskope URL lists (exact URLs/IPs or
  regex patterns) as code, with the full pipeline handler set: validate, deploy,
  rollback, drift detection, health check and status. Lists are id-addressed with
  no lookup-by-name, so the app matches by name and stores the id after deploy for
  rename-safety; a PUT replaces the whole list; reconcile only deletes lists this
  app created. Changes are staged and then applied with a single `deploy` call
  (which applies all pending url-list changes on the tenant).
- Client UI — Overview, Setup Guide and Connections pages built on
  `@veltrixsecops/app-sdk/ui`; Connections uses the shared `<ConnectionsManager>`
  configured for the REST API v2 token credential and the `netskope` deploy
  target.
- Connection test (`handlers/testConnection.ts`) verifying the token against
  `GET /api/v2/policy/urllist`.
