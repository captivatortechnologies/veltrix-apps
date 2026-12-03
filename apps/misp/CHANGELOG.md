# Changelog

All notable changes to the MISP app are documented here.

## 0.6.0 — 2026-12-02

### Changed — Overview and Setup Guide use the platform's shared pages

The Overview now shows this organization's setup progress, its pipeline at a
glance and the configuration types as links, instead of static text. The Setup
Guide lists every step on one page, links each step to the page where it is
done, uses the same words as the navigation, and ticks steps as they are
completed. Requires a platform released in 2026-12 or later.

## 0.5.2 — 2026-11-11

### Added — marketplace logo

The app now ships its brand logo (`assets/logo.png`, declared as `branding.logo`), so the marketplace card shows it before the app is installed. No behaviour change.

## 0.5.1 — 2026-09-16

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

## 0.5.0 — 2026-08-04

Config-as-code surface exhaustion — seven more config types (all over the MISP
REST API), taking full coverage from 6 to 13 configuration types:

- **Tags** (`tags`) — name, colour, exportable, local-only, hide-from-selector,
  numeric weight and org/user restriction, full add/edit/delete.
- **Galaxies** (`galaxies`) — custom galaxy (taxonomy category) add/edit/enable/
  disable; never touches MISP's own default galaxy library.
- **Galaxy Clusters** (`galaxy-clusters`) — entries within any galaxy (default or
  custom): value, description, distribution, sharing group, authors and
  key/value elements, with add/edit/publish.
- **Noticelists** (`noticelists`) — enable/disable by name (same shape as
  Taxonomies/Warninglists).
- **Roles** (`roles`) — the full MISP permission-flag surface (28 `perm_*` flags
  plus rate limiting, memory/execution overrides and default-role), add/edit/
  delete.
- **Users** (`users`) — email, organisation, role, account state and alert
  preferences, add/edit/delete. Intentionally never manages a password or auth
  key — a `Notify On Create` flag asks MISP to email its own reset link instead.
- **Admin Settings** (`admin-settings`) — MISP's generic server-setting key/value
  store (`MISP.*`, `Security.*`, `Proxy.*`, ...); redacted (secret) and CLI-only
  settings are read-only detected and skipped, never written. Also the home for
  sync-shaping settings like `MISP.host_org_id` — there is no separate
  "server-sync config" REST surface; see the README for why.

Dropped after verifying against the MISP core/PyMISP source (see README
Coverage): Object Templates (read-only + a bulk-update action, no add/edit
endpoint), Sightings (attribute/event-scoped observation records — threat data,
not config), and per-attribute/event authoring in general (unchanged from prior
releases).

## 0.4.0 — 2026-07-30

Generic topology: BYOL dialog shows MISP tiers (Database nodes / MISP core nodes)
not Splunk labels; adds `node_tiers` storage (migration 004).

## 0.3.0 — 2026-07-29

BYOL infrastructure hosting — provision + manage a MISP stack (misp-core / MariaDB /
Redis). Client BYOLPage wraps the SDK `ByolInfrastructureManager`; app-owned `/byol`
routes + `misp_byol_*` tables (migrations 002/003) with a topology resource plan,
deploy (emits a provisioning event), destroy, lifecycle, resources, deployments, and
usage metering.

## 0.2.0 — 2026-07-29

Five more config types (all over the MISP REST API):

- **Taxonomies** / **Warninglists** — enable/disable by namespace/name.
- **Sharing Groups** / **Organisations** — create/edit.
- **Sync Servers** — add/edit remote MISP sync servers (pull/push).

## 0.1.0 — 2026-07-29

Initial release — foundation + first config type.

- **Threat Feeds** config type — add / edit / enable / disable MISP threat feeds
  (name, provider, URL, source format, enabled) over the MISP REST API (443), with
  validate / deploy (upsert by feed URL) / rollback (restore prior or disable) /
  health-check / drift-detect / status.
- **Connectivity test** against the MISP REST API (`/servers/getVersion`, HTTPS,
  self-signed tolerated) using a MISP automation key.
- **Client** — Overview (fed by the app's `/meta` route), Setup Guide (automation
  key → connection → author), and Connections (wraps the SDK `ConnectionsManager`
  for a MISP instance; saving a connection registers `misp-core` as a deploy
  target).
- **BYOL infrastructure** groundwork: declarative `infra/spec.ts` composing the
  generic OpenTofu modules (`misp-core` + `database` MariaDB + `redis`, plus an
  all-in-one `standalone`) + a MISP bring-up entrypoint.

> MISP REST API paths follow 2.4 conventions and should be verified against a live
> MISP 2.4 instance. TLS verification is off by default (self-signed) and
> configurable via the `verify_tls` setting.
