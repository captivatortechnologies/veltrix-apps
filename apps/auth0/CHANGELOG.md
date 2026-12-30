# Changelog

All notable changes to the Auth0 app are documented here.

## 0.7.0 — 2026-12-30

- Added live per-user roles, permissions, enterprise groups, organization memberships and member roles with separate access checks.

## 0.6.0 — 2026-12-30

- Added read-only, searchable live directory endpoints for registered Auth0 tenants on supported Veltrix hosts. Requires read:users.

## 0.5.0 — 2026-12-30

- Added User Management with database users, user roles, direct permissions,
  organization members, member roles and Enterprise Groups. The existing Roles page is in this group.
- Added organization color management with a separate rollback snapshot.
  Tenant login settings are untouched in organization mode.

- Avoid rewriting a trigger when an Action's binding is unchanged. Before
  removing a newly created unbound Action, check that it is still unbound.
- Match machine-to-machine grants separately from user grants. Omit paid
  organization options on standard grants.
- Capture Auth0's `custom_domain_id`. A new domain can only be removed
  while pending verification and neither primary nor default.
- Retry throttled GET requests within the request timeout when Auth0
  supplies timing information. Writes are never replayed automatically.

- Read connection client assignments through the dedicated paginated endpoint
  and apply only changed links during updates and rollback.
- Validate organization connection IDs before deploy. Require creation IDs
  for clients, APIs, roles, organizations and connections.
- Report missing resources as drift after a complete scan. Treat hidden
  connection options and incomplete reads as unchecked. Health checks now
  fail on authorization errors and rate limits.
- Preserve omitted MFA factors during deployment and rollback. Record the
  prior state of completed MFA writes if a later write fails.

## 0.4.0 — 2026-12-02

### Changed — Overview and Setup Guide use the platform's shared pages

The Overview now shows this organization's setup progress, its pipeline at a
glance and the configuration types as links, instead of static text. The Setup
Guide lists every step on one page, links each step to the page where it is
done, uses the same words as the navigation, and ticks steps as they are
completed. Requires a platform released in 2026-12 or later.

## 0.3.2 — 2026-11-11

### Added — marketplace logo

The app now ships its brand logo (`assets/logo.svg`, declared as `branding.logo`), so the marketplace card shows it before the app is installed. No behaviour change.

## 0.3.1 — 2026-09-16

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

## 0.3.0 — 2026-08-04

Eleven new configuration types, exhausting the Auth0 Management API v2's
declarative config-as-code surface (4 → 15 types), grouped in the sidebar and
sharing two new lib primitives (`listAllPages` pagination, `stripSecretKeys`
secret-key masking) plus a text/HTML transport pair (`getTextOrNull`/`putText`)
for the one endpoint that isn't JSON. See the README's **Coverage** section for
the full managed-vs-excluded audit.

- **Client Grants** (`Authorization` group) — authorize a Machine-to-Machine
  Application (`client_id`) for an API (`audience`) with a scope list, over
  `/client-grants`. Upserts by the composite (client_id, audience) pair — this
  resource has no single unique field.
- **Organizations** (`Organizations` group) — name, display name, branding,
  metadata, third-party client access, token quota and enabled connections,
  over `/organizations` plus the `/organizations/{id}/enabled_connections`
  sub-resource (reconciled the same way Roles reconciles permissions).
- **Actions** (`Extensibility` group) — Node.js code, dependencies, secrets,
  runtime and trigger binding, over `/actions/actions`, its `/deploy`
  sub-resource, and `/actions/triggers/{id}/bindings` (bindings PATCH is
  rebuilt from the live list so every other bound action is left untouched).
  The current, supported replacement for the deprecated Rules and Hooks.
- **Log Streams** (`Logging` group) — stream tenant logs to HTTP, Datadog,
  Splunk, EventBridge, Event Grid, Sumo Logic, Mixpanel or Segment, over
  `/log-streams`. Sink secrets (API keys, tokens) are excluded from drift and
  never rewound on rollback.
- **Email Templates** (`Communications` group) — body, sender, subject and
  behavior for Auth0's fixed set of built-in transactional emails, over
  `/email-templates`. Auth0 has no delete for a template — rollback of a
  newly-customized one can only disable it.
- **Email Provider** (`Communications` group) — the tenant's outbound email
  provider (SES, SMTP, SendGrid, Mailgun, ...) and its write-only credentials,
  over `/emails/provider`. A singleton that doesn't exist until first
  configured (404 vs. a live object determines POST vs. PATCH).
- **Attack Protection** (`Security` group) — Breached Password Detection,
  Brute-force Protection and Suspicious IP Throttling, each authored as the
  exact documented JSON request object, over `/attack-protection/*`.
- **MFA Factors** (`Security` group) — the tenant MFA enforcement policy
  (never / always / adaptive) and per-factor enable/disable toggles (SMS,
  push, OTP, email, Duo, WebAuthn, recovery code), over `/guardian/policies`
  and `/guardian/factors/{name}`.
- **Branding & Login Experience** (`Branding` group) — Universal Login
  branding (logo, colors, font), the New/Classic login-experience prompt
  settings, and an optional custom Classic Universal Login HTML page, over
  `/branding`, `/prompts` and `/branding/templates/universal-login`.
- **Tenant Settings** (`Tenant` group) — a curated, documented subset of
  `/tenants/settings`: identity, sessions, defaults, locales/logout URLs and a
  24-flag allowlist (Auth0 partial-merges `flags`; every other managed field
  is fully declared, same as Applications' URL arrays).
- **Custom Domains** (`Tenant` group) — domain, certificate type, TLS policy
  and metadata, over `/custom-domains`. DNS verification (`POST
  /custom-domains/{id}/verify`) is an imperative, credential-less step this
  config type intentionally does not automate.

All eleven follow the existing upsert-by-identity / immutable-identity-field /
optional-JSON-for-nested-shapes conventions, with validate / deploy / rollback /
health-check / drift-detect / status handlers and a `__tests__` suite per type
(156 new tests; 213 total for the app).

## 0.2.0 — 2026-08-01

Three new configuration types, all over the Auth0 Management API v2 and upserting
by name (list → match by name → PATCH existing / POST new), with rollback,
health-check, drift-detect and status.

- **Connections** config type — Auth0 Connections (identity providers): name,
  strategy, display name, enabled clients and strategy `options` (free-form JSON)
  over `/connections`. `name` and `strategy` are set at creation and omitted from
  the update body (immutable). Secret-bearing option keys (`client_secret`, …) are
  excluded from drift comparison and from the rollback restore body so a live
  secret is never overwritten with Auth0's mask.
- **Resource Servers (APIs)** config type — Auth0 APIs: name, `identifier`
  (audience URI), scopes (authored as value → description pairs), signing algorithm
  and token lifetime over `/resource-servers`. The `identifier` is unique and
  immutable, so it is sent only on create and omitted from the update body.
- **Roles** config type — Auth0 RBAC roles: name, description and assigned API
  permissions over `/roles`, with permissions reconciled through the
  `/roles/{id}/permissions` sub-resource (GET current → POST additions → DELETE
  removals). Rollback restores the prior role body and prior permission grants, or
  deletes a role it created.

> Note: Auth0 marks `enabled_clients` on the connection object as deprecated in
> favour of `PATCH /connections/{id}/clients`; it is still accepted here for
> compatibility.

## 0.1.0 — 2026-08-01

Initial release — foundation + first config type.

- **Applications (Clients)** config type — create / edit / delete Auth0
  applications (name, application type, callback / logout / web-origin URLs, token
  endpoint auth method) over the Auth0 Management API v2, with validate / deploy
  (upsert by client name) / rollback (restore prior fields or delete a created
  client) / health-check / drift-detect / status.
- **Connectivity test** — mints a Management API access token via the OAuth2
  client-credentials grant (`POST /oauth/token`, audience
  `https://<tenant>/api/v2/`) and calls `GET /api/v2/clients?per_page=1`.
- **Client** — Overview (fed by the app's `/meta` route), Setup Guide (M2M
  application → connection → author), and Connections (wraps the SDK
  `ConnectionsManager` for an Auth0 tenant; saving a connection registers
  `auth0-tenant` as a deploy target).

> Auth0's Management API keys clients on the server-assigned `client_id`, so this
> config type upserts by application **name**. The connection stores the
> Machine-to-Machine credential as Client ID (username) + Client Secret (token).
