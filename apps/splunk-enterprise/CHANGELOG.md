# Changelog

All notable changes to the Splunk Enterprise app are documented here. This
project adheres to [Semantic Versioning](https://semver.org/).

## [1.25.1] - 2026-12-28

- Use only the v2 search export API for drift attribution. Servers without v2 will omit attribution.

## 1.25.0 — 2026-12-02

### Changed — Access Servers uses the SDK's shared page

The Access Servers page is now the shared `AccessServersManager` from
`@veltrixsecops/app-sdk/access-servers` instead of a copy kept in this app.
It is laid out with the platform's page header, sections, property lists and
code blocks. Service addresses in the server details are links that open in a
new tab. Requires app SDK 3.16.0 or later to build, and a platform released in
2026-12 or later.

### Fixed — Access Servers

- A removal that fails no longer replaces the table with an error. The table
  stays, and a message says which server could not be removed and why.
- When ZTNA is not configured the page stops asking for device status after
  the first refusal instead of every 30 seconds. Refresh asks again.
- View, Edit and Remove are named after their server for screen readers, e.g.
  "Remove idx1.example.com". The actions column has a heading.
- Removing a server says that configurations will no longer deploy to it.
- A reload that fails keeps the servers already listed, with a way to retry.
- Removing the last server on a page moves back to the previous page.
- The connectivity dot no longer pulses when reduced motion is requested.

## 1.24.0 — 2026-12-02

### Changed — Overview and Setup Guide use the platform's shared pages

The Overview now shows this organization's setup progress, its pipeline at a
glance and the configuration types as links, instead of static text. The Setup
Guide lists every step on one page, links each step to the page where it is
done, uses the same words as the navigation, and ticks steps as they are
completed. Requires a platform released in 2026-12 or later.

The Overview no longer shows the tracked release lines and latest release;
those are on the Upgrades page.

## 1.23.0 - 2026-11-13

### Fixed

- Connection Test now shares management URL resolution and HTTP transport with
  deployments, honors custom/managed addresses, rejects redirects and non-Splunk
  responses, and distinguishes authentication tokens from HEC ingestion tokens.
- Health, drift and rollback accept directly reachable targets without requiring
  a connectivity record. HEC health honors deliberately disabled tokens and
  numeric Splunk flags.
- State reads fail closed on denied, failed or malformed responses instead of
  treating unreadable objects as absent. Optional post-deploy resource reads
  remain best effort. Drift checks report denied API reads instead of clearing drift.
- License-pool stack changes capture the original pool before deletion and retain
  recovery data even when replacement creation fails. Rollback restores the old
  stack and reports undeletable objects as incomplete.
- App health/drift resolve implicit app IDs and respect each item's target roles.
  Added the missing deployer target; selected staging distribution now fails
  before installation when remote execution is unavailable.
- App rollback checks remote command results, reports missing package backups and
  preserves pre-existing staging content. It no longer reports a successful undo
  when the previous package bytes or cleanup are unavailable.
- Shared transport rejects interrupted responses and enforces a total request
  deadline. Live license reads handle invalid connections and resolver failures.
- Settings uses the declared apps permission rather than the removed indexes permission.

### Improved

- Replaced the obsolete setup guide with six steps covering roles, credentials,
  least privilege, ports, routing, pilot deployment, clusters, recovery and troubleshooting.
- Overview lists all four configuration types plus infrastructure and license records.
- Documented remaining TLS validation, package backup, live acceptance and version
  maintenance work; expanded executable regression checks and client verification.

## 1.22.3 — 2026-11-10

### Fixed — activation links work again on hosts with the default-deny route gate

The platform now refuses any app route that declares neither a permission
requirement nor an explicit opt-out, and the one-time activation routes
(`GET`/`POST /activation/:token`) declared neither, so every activation link
answered 403 on production. They now declare `config.public`: the single-use
token plus the signed-in user's customer check remain the authorization, as
designed; no permission is granted that was not granted before.

## 1.22.2 — 2026-11-09

### Fixed — deploys reach a host the connection test could reach

The HEC Tokens, License Pools and API Access Tokens deploys refused to run
("Missing connectivity") when a component had neither a connectivity record
nor a managed-ZTNA provider, although the connection test had just reached the
same instance by address. They now resolve the management URL the same way
every other handler does (connectivity URL, then tailnet IP, then ZTNA device
address, then the component hostname and port) and fail only when the
component has no address at all, with a message that says what to set.

### Fixed — an untouched optional multiselect no longer fails validation

Older platform clients stored `""` for an optional multiselect that was never
opened (Allowed Indexes on HEC Tokens, Target Server Types on Apps). Validation
rejected the row with "must be an array" and the form could not repair it. The
validators now read list fields through a shared coercion that treats `""`,
`null` and a missing value as an empty list, so those rows validate with the
usual least-privilege warning; a value that is not list-like is still rejected.

## 1.22.1 — 2026-11-09

### Fixed — loads on a fresh platform database

Migration `014_deployment_metadata_customer_scope.sql` adds a `customer_id`
column (and index) to `splunk_deployment_metadata`, the one app table that
carried neither a tenant column nor a foreign key to another app table. The
platform's tenant-partition check refused to load the app on a database where
its migrations had not already been applied; existing installations are
unaffected beyond the additive column. The table is not written by the app
today.

## 1.22.0 — 2026-11-08

### Fixed — colors on the Tailwind 4 host

Theme colors now read `rgb(var(--color-x-rgb, var(--color-x)))`, which
renders on hosts that ship bare RGB-triple tokens and on hosts that ship
full `rgb()` tokens (Veltrix Tailwind 4). Previously, on the new host,
status dots, badges and panel colors fell back to defaults.

### Changed — BYOL provisioning is a durable, single-writer lifecycle

Deploy and Destroy now run inside one database transaction that locks the
infrastructure row, so two requests cannot open overlapping runs. The run's
command is persisted before it is published; a broker outage leaves it
`running` with `dispatchPending: true`, and the host's per-minute
`provisioning.reconcile` event re-dispatches anything undelivered for more
than five minutes. Status, step and resource events are honoured only when
they carry the run id the record is waiting on (`active_deployment_id`), so a
late message from an older run can no longer flip a live environment.

Destroy re-emits the configuration the stack was applied with
(`applied_configuration`) rather than a freshly derived preview, so teardown
renders the same provider, account and subnet. A confirmed teardown clears
resource references, completes the run and releases the subnet reservation;
a failed one keeps them, and the record cannot be deleted until a destroy has
succeeded and network cleanup is done. Editing topology or deployment target
is refused while a stack is applied.

New `GET /byol/:id/readiness` reports whether an Apply may start (billing,
cloud account, provider services); the console checks it when the Plan modal
opens and disables Apply with the reason. `start`, `stop` and `restart` answer
501 instead of rewriting the record's status without touching the cloud.
GitHub deployment webhooks are no longer trusted as a provisioning signal.

Migration `015_provisioning_lifecycle.sql` adds `active_deployment_id`,
`applied_configuration`, `command_payload`, `dispatched_at` and tenant
columns on runs and steps. Requires a host that provides
`db.transaction` and `ctx.provisioning` (SDK 3.10.0).

## 1.21.6 — 2026-10-03

### Fixed — Connections and Access Servers

Bundle SDK 3.9.1 so shared pages use the platform's typed host helpers for
inventory, credentials, environments and connectivity providers. Connections
can load and save without sending forbidden platform routes through the scoped
app fetch. Environment metadata and credential redaction remain intact.

## 1.21.5 — 2026-10-02

### Fixed — platform installation package

Release archives exclude the standalone `infra/` provisioning tools. These
worker/CI tools spawn processes and must stay outside the in-process app package.
The platform validator now accepts item-based canvases and their supported field
types, matching the authoring validator and canvas renderer.
Client vetting checks the shipped browser bundle, so installing the package
does not require the build-time SDK components on the API server.

## 1.21.4 — 2026-09-16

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

## 1.21.3 — 2026-09-16

### Fixed — health score is a percentage, and zero means unhealthy

`healthCheck` returned its score as a FRACTION (`passed / checks.length`), so a
perfectly healthy deployment reported `1`. The platform stores that value
verbatim on the deployment and the console renders it as `<score>%`, colour-banded
at 80 and 50 — so every healthy deployment of this app showed as **1%, in red**.
The score is now `Math.round((passed / checks.length) * 100)`.

`getStatus` also derived `healthy` with a falsy check (`healthScore ? … :
undefined`), which reported a score of 0 — the unhealthiest there is — as
"never scored", the one state nobody needs to act on. It now tests for null.

The SDK's `HealthCheckResult.score` had no documented contract, which is how the
catalog came to hold both scales; it now states 0–100 explicitly.

## 1.21.2 — 2026-08-05

Client-only type-safety cleanup; no runtime or behavior change.

### Changed
- **Explicit parameter types on inline UI event/callback handlers across `client/pages/`.** `AccessServersPage.tsx`, `ActivatePage.tsx`, `LicensePage.tsx`, `UpgradesPage.tsx`, and `VersionsPage.tsx` had inline `onChange` handlers on `@veltrixsecops/app-sdk/ui` components (`Input`, `Textarea`, `Checkbox`, `Select`, `MultiSelect`, `SortSelect`) whose parameters TypeScript could not contextually infer, tripping `noImplicitAny`. Each handler now carries an explicit annotation matching the component's documented signature (e.g. `(e: React.ChangeEvent<HTMLInputElement>)`, `(value: string)`, `(values: string[])`, `(field: string, direction: SortDirection)`), clearing the last `TS7006` errors in this app's `tsc --noEmit` output.

## 1.21.1 — 2026-08-05

Hardening for the S3 installer-upload integration (GitHub issue #9).

### Changed
- **`lib/s3.ts` now loads the AWS SDK v3 lazily.** The `@aws-sdk/client-s3` and
  `@aws-sdk/s3-request-presigner` modules are imported dynamically inside the
  presign/delete operations (with `import type` for the types) instead of at the
  top of the module. Previously a top-level import coupled the app's **entire**
  server module to that dependency resolving — if it didn't, the whole app failed
  to load and every `/byol`, `/versions` and `/upgrades` route 404'd. Now the app
  always loads; only an actual upload/download/delete defers the requirement and
  fails with a clear message if the SDK is unavailable.
- **Moved the two `@aws-sdk` packages from `dependencies` to `peerDependencies`.**
  They are host-provided — the platform ships them for its own S3/SES/Cognito use
  and the deploy links them into the apps checkout — so declaring them as bundled
  runtime `dependencies` was misleading (and tripped the packager's runtime-deps
  warning). `peerDependencies` states the contract correctly; they stay in
  `devDependencies` for local type-checking.

## 1.21.0 — 2026-08-05

### Added
- **Two new config types — License Pools and API Access Tokens — after a full research pass against Splunk's REST API Reference.** This app had only 2 config types (`hec-tokens`, `apps`) and no documented rationale for why. Audited every genuinely declarative Splunk REST write surface this app did not yet manage (indexes, saved searches, data inputs, roles, authentication/LDAP, outputs, props/transforms, lookups, event types, tags, macros, workload pools, license pools, API access tokens, distributed search peers) against the official REST API Reference Manual. Result: everything expressible as a `.conf` file (indexes, roles, saved searches, props/transforms, inputs, outputs, macros, event types, tags, workload management, ...) was **already** covered — deliberately, by design — by authoring it inline in the `apps` config type's App Contents (the same reasoning that retired the old `config-files` type in v1.12.0: a generic REST config write lands in an app's `local/`, the user's override layer, while packaging the identical `.conf` content ships it in `default/`). Two genuinely REST-only, non-`.conf`-representable surfaces were found missing and are added as full config types:
  - **License Pools** (`license-pools`, target: License Server) — `/services/licenser/pools`: daily indexing quota carved from a licensing stack (`Enterprise`/`download-trial`/`Forwarder`/`Free`/`Lite`/`Lite_Free`) and which indexer peers may draw from it. Deploy creates/edits pools, recreating (delete + create) one whose stack changed since Splunk has no "move pool" operation — surfaced as a clear error when the stack's fixed default pool can't be deleted. Health check verifies existence/stack/usable quota; drift detection compares precise byte quota (with a small rounding tolerance), stack, peers, and description, with the same `_audit`-backed who/when attribution `hec-tokens` and `apps` already have.
  - **API Access Tokens** (`auth-tokens`, target: search-head/indexer/heavy-forwarder) — `/services/authorization/tokens` + `/services/admin/token-auth/tokens_auth`: Splunk's Token Authentication feature. Deploy idempotently enables Token Authentication (mirroring how `hec-tokens` enables the global HTTP input first), then creates a token per (username, audience) pair — Splunk gives a token no name of its own — and surfaces the Splunk-generated secret value **once**, at creation, as a masked reveal-once deploy resource exactly like `hec-tokens`. Splunk tokens are immutable after creation (type/expiration/not-before can never be edited, only enabled/disabled status can); a deploy that finds an immutable field drifted deletes the old token and creates a fresh one rather than silently leaving the mismatch.
- **README "Coverage" section** documenting every managed config type + Splunk REST surface, the full list of `.conf` files intentionally folded into `apps` instead of separate REST types (with the REST surface each would otherwise use), and every intentionally excluded surface (license installation, search peer management, license-group activation, one-shot/read-only endpoints, system-namespace `.conf`, secret material) with a sourced one-line reason each.

## 1.20.0 — 2026-07-30

### Changed
- **BYOL topology API generalized to `tiers[]`.** The SDK's `ByolInfrastructureManager` moved from a fixed Splunk-shaped indexer/search-head pair to an app-declared N-tier topology; this app now supplies its topology explicitly via the new `topology` prop (`Indexers` min 3 / `Search heads` min 2) plus an info tooltip, instead of relying on the SDK's Splunk-only default. The create/update `POST`/`PUT /byol` body now sends a generic `tiers: [{ key, count, placement }]` array; `lib/byolInput.ts` unpacks it back into the indexer/search-head counts and placements the rest of the app already speaks, with a legacy top-level-field fallback for any client that predates this rollout.
- **New `node_tiers` JSONB column** on `splunk_byol_infrastructure` (migration `014_splunk_byol_node_tiers.sql`), backfilled from the existing `indexer_count`/`search_head_count`/`indexer_placement`/`search_head_placement` columns — which are kept for back-compat — preserving the live production infrastructure row. The GET DTO now includes an ordered `tiers` array alongside the legacy fields. Labels shown to users are unchanged (Indexers / Search heads).

## 1.19.38 — 2026-07-25

### Fixed
- **Wider "Add access server" form.** The top row (Hostname · Management port · Web UI port) was cramped in the medium dialog; the Access Servers add/edit form now uses the large dialog size so every field fits comfortably.

## 1.19.37 — 2026-07-24

### Added
- **Deployed HEC token value + details surfaced in the View modal (with copy).** After a token is created/updated, the deploy now reads back its splunkd-generated **token value** and routing (name, server, enabled, default/allowed indexes, sourcetype, source, indexer ack) and returns them as deploy `resources`. The platform persists these on the deployment and the config **View modal** renders a "Deployed resources" section — one card per token per server — with a copy button and the token value masked behind a reveal toggle. This is the value operators paste into their event sources. (Reverses the prior "read it from Splunk directly" behavior, which the token value was deliberately excluded from.) Best-effort: a read-back failure just omits the details. Covered by a new test.

## 1.19.36 — 2026-07-24

### Fixed
- **HEC deploy now enables the global HTTP Event Collector input.** A token receives no events while HEC is *globally* disabled — which search heads default to — so a deploy could succeed yet the health check scored 67 (`hec_enabled` failing: 2 of 3 checks). The deploy now enables the global `http` input (idempotent) before creating tokens, so a deployed token actually works and the health check passes. Best-effort: if it can't be enabled (e.g. permissions), the deploy still creates the tokens and the result message carries a clear WARNING that HEC must be enabled on that host. Covered by new tests.

## 1.19.35 — 2026-07-24

### Changed
- **Index pickers pull from the environment's indexers (fallback search heads).** Indexes live on indexers, so the Default/Allowed Index lists are now resolved from the environment's **indexer** servers, falling back to search heads then heavy-forwarders when none are registered — decoupled from which server(s) the token deploys to. So an HEC token created on a search head can still route to a real index that lives on the indexers. Declared via a new `sourceComponentTypes` export on the options provider (`{ indexes: [indexer, search-head, heavy-forwarder] }`), which the platform honors generically. Pairs with the platform's new **per-server** target selection (pick exactly which servers to create the HEC on).

## 1.19.34 — 2026-07-24

### Changed
- **HEC Tokens can target search heads, not just indexers/heavy-forwarders.** HEC runs on any full Splunk instance with the http input enabled — most commonly a **search head**. The config type previously restricted its targets to `[indexer, heavy-forwarder]`, which excluded search heads from the default target set and the picker's default host resolution. It now allows `[search-head, indexer, heavy-forwarder]`; the operator chooses per-config with **Target Server Types** (e.g. scope to `search-head`). The pre-flight index message is now role-neutral ("scope Target Server Types to a server that has it") instead of steering toward an indexer. The pre-flight check itself is unchanged — an HEC token's index must still exist on whichever server it targets (splunkd validates the index against that instance's local index list), so on a search head pick an index that server actually has.

## 1.19.33 — 2026-07-24

### Added
- **HEC Token deploy pre-flight index check.** Before creating any token, the deploy now fetches the target server's live index list (`data/indexes`) and verifies every index a token routes to (Default Index + Allowed Indexes) actually exists there. If one doesn't, it fails fast — before writing anything — with a precise, per-host message, e.g. *"Index 'main' does not exist on splunk-sh1.babong.local (available: _configtracker, _dsappevent). Pick a valid index for this server, or scope Target Server Types to an indexer that has it."* This replaces the raw splunkd 400 (`The specified index main is not valid…`) that previously surfaced mid-loop and could leave a partial deploy, and it makes the fix obvious: HEC tokens with a data index belong on indexers/heavy-forwarders, so scope **Target Server Types** to `indexer`. Best-effort: if the index list can't be read (transient/auth), the check is skipped and the real deploy surfaces the underlying error rather than blocking. Covered by new tests.

## 1.19.32 — 2026-07-24

### Fixed
- **HEC Token deploy/rollback/health/drift now reach managed-ZTNA servers.** Deploying HEC Tokens to a server reachable only over the managed tailnet failed with `Deploy failed on <host>: Missing credential or connectivity for HEC token deployment`. A managed-ZTNA host has no direct connectivity record — it is reached through the connectivity provider's tailnet device address — but the HEC handlers required a direct `connectivity` and built the splunkd URL without the provider. All four network handlers now accept **either** direct connectivity **or** a connectivity provider, and build the URL via the shared `buildSplunkUrl` (tailnet `deviceAddress` + self-signed cert via `splunkFetch`), matching the Splunk Apps / options-picker paths. The guard also distinguishes a missing credential from missing connectivity so the failure message is precise.

## 1.19.31 — 2026-07-24

### Fixed
- **Live index pickers (HEC Token Default/Allowed Indexes) now reach managed-ZTNA servers.** The options provider built the splunkd URL from the component's raw `.local` hostname, which never resolves from the platform (`Failed to list Splunk options: getaddrinfo EAI_AGAIN splunk-sh1.babong.local`). It now uses the shared `buildSplunkUrl` — the connectivity provider's tailnet device address — so the picker reaches the instance over the managed tailnet (and accepts its self-signed cert via `splunkFetch`). The platform resolves + passes the connectivity provider to the options context, and can scope the query host by **Target Server Types** (role) when the config surface provides them.

## 1.19.30 — 2026-07-23

### Fixed
- **Deployer bundle push now passes the required `-target`.** `apply shcluster-bundle` MUST be run as `$SPLUNK_HOME/bin/splunk apply shcluster-bundle -target https://<member>:8089` — the Deployer pushes the bundle to one search head cluster member. The deploy (and rollback re-apply) previously ran it with no `-target`, which fails. It now resolves a **search-head member** (a registered server with the `search-head` role, preferring one other than the Deployer itself) and targets its internal `hostname:8089`; a clear error is raised if no search-head server is registered. The Cluster Manager (`apply cluster-bundle`) and Deployment Server (`reload deploy-server`) pushes need no target and were already correct. All three carry the Splunk admin `-auth`. Confirms the per-staging-dir bundle contract: `etc/deployment-apps → reload deploy-server`, `etc/manager-apps → apply cluster-bundle`, `etc/shcluster/apps → apply shcluster-bundle -target …`.

## 1.19.29 — 2026-07-23

### Fixed
- **Content drift no longer false-alarms on splunkd's own `app.conf` bookkeeping.** When Splunk installs an app from a package it rewrites `default/app.conf`, adding `[install] install_source_checksum` (and can add other keys) — which changed the file hash and showed up as "drift" with no meaningful difference. `.conf`/`.meta` files are now compared **key-by-key on the stanza keys we shipped** (values must match); extra keys splunkd or an app legitimately add are ignored, and a changed shipped value is reported as a precise per-key diff instead of a whole-file diff. Non-`.conf` files (scripts, lookups) keep the exact-hash comparison. The managed and REST paths now share this comparison.

## 1.19.28 — 2026-07-23

### Added
- **Content drift for inline Splunk apps — hash every shipped file and show the diff.** Drift detection now goes beyond app state (installed / enabled / version / label): for an app authored inline, it compares the SHA-256 of every file the deploy shipped against the live app and reports:
  - a **modified** file — and over managed ZTNA it **pulls the live content and surfaces both sides so the actual diff is visible**;
  - a **missing** shipped file;
  - an **unexpected** file added under the app's `default/` (the folder the app owns). Extra files elsewhere (`local/` overrides, Splunk runtime files) are ignored to avoid noise.
- Two paths: **managed-ZTNA** targets are hashed over the tailnet (a new read-only `hashTree` + `readFile` remote capability); **non-managed** targets compare the effective merged `.conf` values via REST (`configs/conf-<file>`), flagging only the stanza keys we shipped.

### Fixed
- Drift now **reaches managed-ZTNA servers**: it no longer hard-requires a separate connectivity record, resolves the tailnet device address, and **scopes by Target Server Types** (matching deploy + health-check). Previously drift on a managed server silently reported "no drift" because it couldn't reach the `.local` hostname.

## 1.19.27 — 2026-07-23

### Changed
- **Splunk Apps validation now catches two package-source footguns at author time** instead of a cryptic splunkd `500` on deploy: (1) a **Local** source whose reference is a bare name rather than an absolute file path is now an error (splunkd would fail to extract it — "No such file or directory"), and (2) when a config declares **authored App Contents but the source is not "Author files inline"**, validation warns that those files will be ignored and suggests switching to inline (authored `.conf` files ship only via an inline build).

## 1.19.26 — 2026-07-23

### Fixed
- **Inline app install over managed ZTNA now uses the install-by-path method splunkd accepts.** splunkd's `POST apps/local` does not parse a **multipart** `.spl` upload — it URL-decodes the body regardless of the multipart `Content-Type`, so a binary package intermittently fails with `400 Unparsable URI-encoded request data` (even canonical `curl -F` fails the same way). For a managed-ZTNA target the deploy now **stages the built `.spl` on the Splunk box over the tailnet** (`$SPLUNK_HOME/var/run/veltrix/<app>.spl`, via the platform's new `ctx.remote.putFile`) and installs it with the documented **form-encoded** `name=<server-local-path>&filename=1&explicit_appname=<app>` call. Direct (non-managed) targets keep the multipart upload. Requires the platform's remote-exec capability (gated).

## 1.19.25 — 2026-07-23

### Fixed
- App **package (.spl) upload** now sends an explicit `Content-Length`. After the 1.19.24 switch to `node:https`, a body with no `Content-Length` was streamed with `Transfer-Encoding: chunked`, which splunkd's multipart parser rejects with `400 Unparsable URI-encoded request data` — so a deploy reached Splunk (cert fix worked) but failed on the first app install. `splunkFetch` now frames every body (binary or string) with its exact byte length, matching what `fetch` did. Added a transport test that hits a real local HTTP server to pin the framing (Content-Length set, never chunked, bytes preserved).

## 1.19.24 — 2026-07-23

### Fixed
- Splunk's management API (8089) serves a **self-signed certificate** by default, which Node's global `fetch` rejects with an opaque "fetch failed" — this broke every deploy/health-check/drift call to a managed-ZTNA server (the connection already rides the WireGuard-encrypted tailnet, so TLS verification here is redundant). All Splunk REST traffic now goes through a single `splunkFetch` helper (node:https, accepts the self-signed cert) instead of global `fetch`. Fixes "Deploy failed on &lt;server&gt;: … fetch failed". Covers deploy, both health checks, both drift detectors, the live-license reader, and audit (drift-attribution) searches.

## 1.19.23 — 2026-07-23

### Fixed
- Post-deploy **health check** now scopes by Target Server Types (a server outside the selected roles reports healthy — nothing to check, instead of failing) and reaches managed-ZTNA servers over the tailnet. Fixes a deploy failing with "Health check failed on <indexer> (score: 0)" when the config targeted only Deployment Servers.

## 1.19.22 — 2026-07-23

### Fixed
- Deploy now **scopes by Target Server Types**: an app deploys ONLY to servers whose role is selected (e.g. Deployment Server → only your deployment servers), instead of every Splunk box the config type can reach. Previously a Deployment-Server-targeted app also tried to install on indexers/search heads and failed.
- Deploy/rollback now reach **managed-ZTNA servers over the tailnet** (the connectivity provider's device address) instead of the unresolvable `.local` hostname, and no longer hard-require a separate connectivity record. Fixes "Missing credential or connectivity" on managed servers.

## 1.19.21 — 2026-07-23

### Changed
- Splunk Apps config → Deployment: **every** selected Target Server Type now shows an install-directory picker. Search Head, Heavy Forwarder, Universal Forwarder, and License Server offer `etc/apps` (their only install location, pre-selected), so the form uniformly shows where each selected role installs — alongside the multi-option pickers for Cluster Manager, Indexer, Deployment Server, and Deployer.

## 1.19.20 — 2026-07-23

### Added
- Splunk Apps config → Deployment: selecting **Indexer** in Target Server Types now reveals an install-directory picker too — `etc/peer-apps` (cluster peer bundle location) or `etc/apps` (local). Placement only, with no bundle push (etc/peer-apps is normally managed by the Cluster Manager). This joins the Cluster Manager / Deployment Server / Deployer pickers — every role with a real directory choice now has one.

## 1.19.19 — 2026-07-23

### Added
- Access Servers now have a **Splunk home** field (`$SPLUNK_HOME`, e.g. `/opt/splunk` or `/opt/splunkforwarder`), shown in the add/edit form and the View modal. Staging-dir deploys use it to build install paths; when left blank the platform auto-detects it (a non-login SSH shell rarely exports `$SPLUNK_HOME`, so it probes for a full Splunk vs a universal forwarder install).

## 1.19.18 — 2026-07-23

### Added
- Rollback now undoes managed-ZTNA staging-dir installs: it removes each staged app directory over the tailnet and re-applies the affected role's bundle (best-effort — a cluster bundle rollback re-pushes the now-app-less bundle). If the target isn't reachable via managed ZTNA, the rollback reports that staging placements need manual cleanup rather than silently skipping them.

## 1.19.17 — 2026-07-23

### Added
- Deploy now honors the per-role install-directory selections for managed-ZTNA targets: for a Cluster Manager / Deployment Server / Deployer, the built app is placed into the selected staging dir (`etc/manager-apps` / `etc/deployment-apps` / `etc/shcluster/apps`) over the tailnet and the role's bundle push is run (`apply cluster-bundle` / `reload deploy-server` / `apply shcluster-bundle`). `etc/apps` keeps the existing REST install. Requires the platform's remote-exec capability (gated); a non-managed target installs to `etc/apps` only with a note.

## 1.19.16 — 2026-07-23

### Added
- Splunk Apps config → Deployment: selecting **Cluster Manager**, **Deployment Server**, or **Deployer** in Target Server Types now reveals an **install-directory** multi-select for that role — Cluster Manager (`etc/manager-apps` or `etc/apps`), Deployment Server (`etc/deployment-apps` or `etc/apps`), Deployer (`etc/shcluster/apps` or `etc/apps`); both can be chosen. Powered by a new platform `visibleWhen: { includes }` condition that shows a field when a multi-select sibling contains a value.

## 1.19.15 — 2026-07-23

### Changed
- Splunk Apps config → Deployment → **Target Server Types** is now a **multi-select of the known Splunk roles** (indexer, search head, cluster manager, forwarders, deployment server, deployer, license server, SC4S) — the same set as an Access Server's Type — instead of a free-text tag input. Stored value is unchanged (a list of role ids), so existing configs keep working.

## 1.19.14 — 2026-07-23

### Changed
- Add/Edit Access Server: **Type is now multi-select** — a server can be assigned more than one role (e.g. indexer + search head), matching the platform's multi-type component model. At least one type is required.

## 1.19.13 — 2026-07-23

### Added
- Access Servers table now shows an **animated connectivity dot** in the Connectivity (ZTNA) column for Veltrix-managed servers: a pulsing **green** dot when the server is online on the tailnet, a static **red** dot when offline, and an amber "checking" pulse while status loads. Status polls every 30s. (The hostname-matching logic is now shared with the detail modal.)

## 1.19.12 — 2026-07-23

### Fixed
- Dark-mode theming across the rest of the app: **License**, **Activate**, and **Upgrades** pages used the same undefined `--vx-*` variables as the Access Server modal, falling back to fixed light-mode colors (muted text, the over-limit danger text, and the license usage-bar track). Switched them to the real platform tokens (`rgb(var(--color-*))`); the license usage-bar fill keeps the real `--veltrix-app-primary` brand color.

## 1.19.11 — 2026-07-23

### Fixed
- Access Servers → View: the modal's inner content now uses the platform theme tokens (`--color-*`) instead of undefined variables, so it themes correctly in **dark mode** (muted labels, borders, the code-block backgrounds, and the danger text). Previously these fell back to fixed light-mode colors — most visibly the copyable command blocks rendered a bright box on dark backgrounds. The modal frame already themed via the SDK components; this fixes the hand-styled body.

## 1.19.10 — 2026-07-22

### Added
- Access Servers now have an editable **SSH user** field (default `root`). The View modal's SSH command uses it (`tailscale ssh <ssh-user>@<device>`) instead of wrongly reusing the Splunk connection's API username — the OS login account (root/ubuntu/…) is distinct from the Splunk application user.

## 1.19.9 — 2026-07-22

### Fixed
- Access Servers → View → Ports & services: **Open Web UI** now opens Splunk Web over `http://` (its default), instead of `https://` which failed with an SSL error on instances that don't run Web SSL. The Management API link stays `https://` (always TLS). A note points to switching to https when Web SSL is enabled.

## 1.19.8 — 2026-07-22

### Changed
- Access Servers → View → Ports & services: the **Management API (8089)** row now has an **Open ↗** button too (it serves a browsable splunkd interface over the tailnet), in addition to the connection test.

## 1.19.7 — 2026-07-22

### Added
- Access Servers now carry a separate **Web UI port** (default 8000) alongside the management port (8089), editable in the add/edit form.
- Access Servers → View → **Ports & services**: reach both Splunk services over the tailnet. **Splunk Web (UI)** shows an **Open Web UI ↗** button (`https://<tailnet-host>:<web-port>`), and **Management API** keeps the connection test. Endpoints resolve to the server's live tailnet IP once it's online.

## 1.19.6 — 2026-07-22

### Fixed
- Access Servers → View → **Connectivity status** now recognizes a server that has joined the tailnet even when Tailscale rewrote its hostname (it strips a trailing `.local` and turns dots into hyphens, so `splunk-sh1.babong.local` becomes the device `splunk-sh1-babong`). Previously it stayed on "Not connected to the Veltrix network yet" despite the device being online.
- Access Servers → View → **Test connection** now tests the access server's own reachable address (its tailnet IP + management port) instead of the shared connection's endpoint, so it no longer fails with "No endpoint is configured for this connection." when the connection has no standalone host.

### Changed
- The generated **Connect via Tailscale** script now enables Tailscale SSH at join time (`--ssh`), so `tailscale ssh <user>@<device>` works from any tailnet device without a separate setup step.

## 1.19.5 — 2026-07-22

### Changed
- Access Servers → View → **SSH access** now gives the correct command for how the server is reached. For a Veltrix-managed (Tailscale) server it shows `tailscale ssh <user>@<device>` (Tailscale SSH over the tailnet — no separate key needed when Tailscale SSH is enabled) plus an **Open in Tailscale (browser SSH)** link to the device in the Tailscale admin console. For a bring-your-own connection it keeps plain `ssh <user>@<address>`.

## 1.19.4 — 2026-07-22

### Changed
- Access Servers: the **hostname is now clickable** and opens the server's View detail modal (same as the row's View action) — click an item to see its connectivity status, run a connection test, get the Tailscale connect script, and the SSH command.

## 1.19.3 — 2026-07-22

### Added
- **Access Servers — per-server "View" detail modal.** Each row now has a View
  action alongside Edit/Remove that opens a read-only detail view with four
  sections: (1) **Server summary** — hostname, management port, type,
  environment, domains, IP ranges, the assigned Connection name, and the ZTNA
  provider name; (2) **Connectivity status** — the server's ZTNA provider and
  its live tailnet device status (Online/Offline, tailnet IP, last seen), or
  "Not connected to the Veltrix network yet" when no device matches; (3)
  **Connection test** — a Test button that runs this app's connectivity test
  handler against the server's assigned Connection and shows the ok/fail
  result; (4) **Connect via Tailscale** — shown only when the server's ZTNA
  provider is the Veltrix-managed one — a "Generate connect script" /
  "Regenerate" button that mints a fresh enrollment and displays the
  copyable install command to run on the server, plus a copyable **SSH
  access** command (using the tailnet IP when the device is online, else the
  hostname, with the assigned Connection's username when available).

## 1.19.2 — 2026-07-22

### Changed
- Sidebar layout: moved **BYOL Infrastructure** and **Upgrades** into the
  Configurations group (alongside HEC Tokens / Splunk Apps) and **License** into
  the Settings group (with Access Servers / Connections), so the top Pages group
  stays to Overview / Setup Guide / Pipeline.

## 1.19.1 — 2026-07-22

### Fixed
- Access Servers: the Add/Edit dialog now refetches connections, ZTNA providers,
  and environments each time it opens, so a connection created on the Connections
  page appears in the "Connection" dropdown immediately instead of requiring a
  page refresh (the list was previously loaded only once on page mount).

## 1.19.0 — 2026-07-22

### Added
- **Drift attribution — "who changed it + when".** When drift is detected on a
  Splunk **App** or **HEC Token**, the app now resolves WHO last manually changed
  the object and WHEN, and attaches it to each drift diff (rendered by the
  platform; `—` when unknown). Attribution reads Splunk's internal `_audit`
  index via a single BLOCKING search export — `POST
  /services/search/v2/jobs/export` (falling back to
  `/services/search/jobs/export` on older splunkd) — running `search
  index=_audit action=* object="<name>" | head 20 | table _time user action
  object` over the last 7 days, keyed on the drifted object's NAME (Splunk audit
  keys on object name, not an id). Each result row maps to `user` (actor),
  `_time` (when), and `action` (event type).
- The resolver prefers a change-type action (`edit`/`create`/`delete`/…) and
  otherwise falls back to the most recent human event. Veltrix's own deploys are
  excluded by the connection's service-account username, and Splunk internal
  principals (e.g. `splunk-system-user`) are never attributed. Attribution is
  STRICTLY best-effort with a short timeout: any error, empty result, or
  no usable human event leaves the diff unattributed and never fails a drift
  check. Only objects that actually drifted are queried, once each.

## 1.18.0 — 2026-07-21

### Added
- **Live index pickers for HEC tokens.** The HEC Token config type's **Default
  Index** and **Allowed Indexes** fields are now searchable pickers backed by the
  connected instance's live indexes (via `GET /services/data/indexes`,
  `datatype=all`) instead of free-text. Default Index is a single-select
  (`remote-select`); Allowed Indexes is a multi-select (`remote-multiselect`).
  The stored value shape is unchanged — Default Index still stores one index
  name, Allowed Indexes still stores a list of names — so the existing
  validate/deploy/drift handlers keep working. Falls back to a clear "save the
  connection first" message when no deploy target is registered yet.
