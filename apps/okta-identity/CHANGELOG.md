# Changelog

All notable changes to the Okta app are documented here. This project adheres to
[Semantic Versioning](https://semver.org/).

## 1.14.0 — 2026-12-29

- Stage inactive Group Push mappings to existing destination groups. Rollback preserves downstream groups.
- Add direct user assignments and read-only OAuth app grants with ownership-aware rollback, health and drift checks.
- Support app sign-in and profile enrollment policy types. Keep inactive policies inactive at creation.
- Retain only public OAuth client IDs in deployment artifacts.

## 1.13.1 — 2026-12-29

- Read every group membership page for deployment, drift detection and rollback. Reject incomplete collections and unsafe pagination links.
- Require an HTTPS org URL and a valid Okta organization response for connection tests.

## 1.13.0 — 2026-12-02

### Changed — Overview and Setup Guide use the platform's shared pages

The Overview now shows this organization's setup progress, its pipeline at a
glance and the configuration types as links, instead of static text. The Setup
Guide lists every step on one page, links each step to the page where it is
done, uses the same words as the navigation, and ticks steps as they are
completed. Requires a platform released in 2026-12 or later.

## 1.12.2 — 2026-09-17

### Fixed — drift stops claiming "in sync" from a run that could not look

`driftDetect` returned a bare `{ hasDrift: false, diffs: [] }` when the client
could not be built — no usable credential, no tenant host. That is not "I checked
and it matches": the platform treats `hasDrift: false` as a positive assurance
and resolves the component's outstanding drift record with `drift_cleared`, so a
rotated or revoked credential silently wiped real drift on the next scheduled
run.

Those paths now return `checked: false`, on which the platform records nothing
and clears nothing. An earlier catalog-wide pass fixed the single-line spelling
of this guard; this is the braced form it did not match, and `veltrix validate`
now rejects both.

## 1.12.1 — 2026-09-16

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

## 1.12.0 — 2026-08-05

### Added
- **Custom Domains config type.** Verification pass over the app's 33 existing
  config types against the Okta Management API found one genuine, high-value
  gap: **Custom Domains** (`/api/v1/domains`) — the org's custom login-URL
  domain (e.g. `login.acme.com`, what the browser shows during sign-in),
  distinct from the already-covered Email Domains type (the mail-*sending*
  domain, a different API). New `custom-domains` config type, grouped under
  Branding & Notifications alongside Brands / Email Domains / SMS Templates:
  - **Domain** is immutable (no rename endpoint — delete and recreate to
    change it), matching this app's established "no upsert" model (list +
    match by domain, then create or update).
  - **Certificate source** is `OKTA_MANAGED` (Okta obtains/renews the cert
    automatically after verification) or `MANUAL` (a PEM certificate + chain +
    private key you supply). Switching to `MANUAL` has no revert path back to
    `OKTA_MANAGED` — that is a hard error surfacing delete-and-recreate
    guidance. `privateKey` is a WRITE-ONLY secret (Okta never returns it, so
    it is re-sent on every deploy and never drift-checked); `certificate` /
    `certificateChain` are public PEM material.
  - **Brand IS rebindable** at any time via Okta's dedicated replace-brand
    endpoint — unlike Email Domains, a custom domain's brand binding is not
    immutable, so redeploying with a different Brand rebinds it in place.
  - New domains are created UNVERIFIED — the operator adds the DNS records
    Okta returns and verifies out of band; this app never auto-verifies
    (`POST /domains/{id}/verify`), matching Email Domains' established
    principle.
  - Reuses the existing `brands` live-picker source (`config-types/lib/oktaOptions.ts`)
    for the Brand field — no changes needed to the shared options provider.
- **README Coverage section.** Documents every managed config type (grouped,
  matching the sidebar) and every surface this app deliberately does NOT
  manage as declarative config (Org Settings, Brand Email Template
  Customizations, System Log, API Tokens, Devices, YubiKey hardware tokens,
  Realms, Identity Governance, org privacy/support actions, per-user
  factor/session actions) with a one-line sourced reason for each exclusion —
  verified against the official `okta/okta-management-openapi-spec` GitHub
  repository.

## 1.11.0 — 2026-07-25

### Added
- **One-click OAuth onboarding (Connect Okta).** The Connections page now offers a "Connect Okta (OAuth)" option that runs the platform's generic OAuth2 authorization-code flow instead of pasting an SSWS token: the admin supplies their Okta org (e.g. `acme.okta.com`), authorizes on Okta's sign-in page, and the resulting token is stored as the connection. Declared via `connection.onboarding` (provider `oauth2-auth-code`) with the org templated into the authorize/token URLs. **Activation requires a platform-registered Okta OAuth app** (a `PlatformConnectorApp` row with client id + secret for `okta-identity` / `oauth2-auth-code`); until then the button surfaces a "connector app not registered" error. The SSWS-token connection path is unchanged.

## 1.10.0 — 2026-07-22

### Added
- **Drift attribution — "who changed it + when".** When drift is detected on a
  managed Okta object (groups, group rules, users, network zones, policies), each
  reported difference is now annotated with the person who made the last manual
  change and when, resolved from the Okta **System Log**. The platform stores the
  `actor` on each diff and the drift view renders it, so a drift alert answers
  *who* and *when*, not just *what*.
  - Attribution queries the System Log per drifted object, filtered by the
    object's Okta id (`target.id eq …`), or by name (free-text `q`) as a
    best-effort fallback for a deleted object with no live id.
  - It picks the most recent **human** (`actor.type === "User"`), non-Veltrix
    event, preferring change-type events (`group.lifecycle.*`,
    `group.user_membership.*`, `user.lifecycle.*`, `user.account.*`, `policy.*`,
    `zone.*`, …) and falling back to the most recent human event otherwise.
  - Veltrix's own deploys (which run under the connection's admin identity) are
    excluded via the connection login, so the attribution reflects the *manual*
    change rather than our deploy.
  - **Strictly best-effort:** attribution never throws and never fails a drift
    check — on any error, an empty log, or no usable event, the diff is reported
    without an actor. Only objects that actually drifted are queried (one log
    query per drifted object).

## 1.9.0 — 2026-07-22

### Added
- **Users config type (safe-by-design).** Manage a CONTROLLED set of Okta users
  as code — break-glass admins, service/bot accounts, sandbox seed users — via
  the Users API. Deliberately NOT for general workforce management (that belongs
  to HR/SCIM provisioning). Guarantees:
  - Only users declared in the canvas are managed (matched by stored id, then by
    login); a user NOT in the canvas is never read or written.
  - Users are **never deleted** — the strongest action is deactivate
    (DEPROVISIONED), and only when an item's Status is set to Deactivated.
  - Per user: create (STAGED), update profile, and reconcile lifecycle toward the
    desired status (activate / unsuspend / suspend / deactivate). Login is the
    identity (rename-safe). Full validate/deploy/rollback/health/drift handlers;
    rollback deactivates created users rather than deleting them.

## 1.8.7 — 2026-07-21

### Added
- **Validate-time warning for a group-rule expression that isn't a Boolean.** A
  rule condition must resolve to true/false; an expression that only builds a
  string (concatenation / `toUpperCase`/`substring…` with no comparison or logical
  operator) now raises a warning at Validate — e.g. *"looks like it builds a string
  rather than a true/false condition"* — instead of only failing later at deploy
  when Okta type-checks it. Conservative: any comparison, `AND`/`OR`, or
  boolean-returning function (`stringContains`, `isMemberOfGroupName`, …) suppresses
  it, so valid conditions never trip the warning.

## 1.8.6 — 2026-07-21

### Changed
- **Live pickers for the three polymorphic/sentinel reference fields.** These
  needed custom sources rather than a plain object list:
  - auth-server-policies **Included Clients** (`clientInclude`) — a multi-select
    that offers the `ALL_CLIENTS` sentinel (the field default) plus the org's apps.
  - profile-mappings **Source** / **Target** — a single-select over the merged
    UserType + app-instance id spaces (labelled by kind, since either is valid).
  - resource-set-bindings **Role** — a single-select over the org's custom admin
    roles (`cr0…`) plus the standard admin role types (fixed enums).
  Adds `oauthClients`, `mappingEndpoints`, and `roles` sources to the shared
  options provider and the options handler to the Profile Mappings type. Value
  shapes unchanged, so existing configs keep working.

## 1.8.5 — 2026-07-21

### Changed
- **Live pickers for single-value object references.** Ten id fields that were
  free-text are now searchable `remote-select` pickers over the connected org's
  live objects (name shown, id stored): app-group-assignments Application & Group;
  Authorization Server on auth-server claims/policies/scopes; Email Domains' Brand;
  Brands' Email Domain; Apps' Access Policy; Profile Schemas' User Type; Resource
  Set Bindings' Resource Set. Value shape unchanged (a single id string), so
  existing configs keep working.

## 1.8.4 — 2026-07-21

### Changed
- **Live Members picker for a Group.** A group's *Members* field (`memberUserIds`)
  is now a searchable multi-select over the connected org's users (name + email
  shown, user id stored) instead of a free-text id box. Adds a `users` source to
  the shared options provider and the `options` handler to the Groups config type.
- **Live Zones picker for ThreatInsight exemptions.** *Exempt Network Zones*
  (`excludeZones`) is now a searchable multi-select over the org's Network Zones
  (name shown, id stored). Adds a `zones` source + the `options` handler to the
  ThreatInsight config type.

Both store the same value shape as before (an array of ids), so existing configs
keep working.

## 1.8.3 — 2026-07-21

### Changed
- **Live Groups picker for a Group Rule's target groups.** The rule's *Target
  Groups* field (`groupIds`) is now a searchable multi-select backed by the
  connected org's live OKTA_GROUP groups (name shown, id stored) — the same
  picker used for a policy's Scoped Groups — instead of a free-text "type a group
  id and press Enter" box. Adds the shared `options` handler to the Group Rules
  config type; the stored value shape (an array of group ids) is unchanged, so
  existing rules keep working.

## 1.8.2 — 2026-07-21

### Fixed
- **A stale group id no longer fails the whole Groups deploy.** When a group's
  stored Okta id resolved on read but was not live for member operations (a
  deleted/duplicate id, or one still settling in Okta), membership listing
  returned `404 Resource not found (UserGroup)` and aborted the entire batch
  ("0 of N groups"). Membership now treats that 404 as "group not readable":
  the group's profile still deploys, membership is skipped for just that group
  with a warning in the result, and the stale id is dropped so the next deploy
  re-matches the item to a live group by name. Drift-detection and rollback
  tolerate the same 404 instead of throwing.

## 1.8.1 — 2026-07-21

### Changed
- **Rename-safe policy identity.** Policy deploy now records each policy's Okta id
  per canvas item and matches by that stored id (verifying the immutable policy
  type) on the next deploy — so renaming a policy's **Name** updates the *same*
  Okta policy in place instead of creating a duplicate. Falls back to (type, name)
  matching for the first deploy. Completes the rename-safe identity started for
  groups in 1.8.0.

## 1.8.0 — 2026-07-21

### Added
- **Live group picker** for a policy's *Scoped Groups* (`groupIncludeIds`). The
  field now lists the connected org's real OKTA_GROUP groups (name shown, id
  stored) with type-to-search, instead of free-text group ids — so you can't
  reference a group that doesn't exist. Powered by a new generic options
  provider (`config-types/lib/oktaOptions`) run server-side against the
  connection. Requires app-sdk ≥ 3.4.0.
- **Live pre-validation of scoped group ids.** Validate now verifies each
  referenced policy group id exists in the target Okta org and fails cleanly
  ("group … not found") *before* a deploy, instead of surfacing the 404
  mid-deploy. Best-effort — validate stays static-only when no connection is
  registered.

### Changed
- **Rename-safe group identity.** Group deploy now records each group's Okta id
  per canvas item and matches by that stored id on the next deploy — so renaming
  a group's **Name** updates the *same* Okta group in place instead of creating
  a duplicate and orphaning the old one. Falls back to name matching for the
  first deploy or when a stored id no longer resolves.

## 1.7.1 — 2026-07-20

### Fixed
- Saving a Connection now also registers its **deploy target** (an `okta-org`
  component whose hostname is the connection's endpoint, linked to the
  credential and environment). Previously a connection created only a credential,
  so Deploy stayed disabled ("register an okta-org connection to deploy") even
  though the connection tested green. Re-saving an existing connection back-fills
  its target. Requires app-sdk ≥ 3.3.0.

## 1.7.0 — 2026-07-20

### Changed
- Grouped the **Configurations** sidebar into 10 collapsible sections — Policies
  & Rules, Authentication, Directory, Applications, Authorization Servers,
  Network & Security, IAM Governance, Profile & Schema, Integrations, and
  Branding & Notifications — so all 32 configuration types stay navigable.
  Sections collapse by default, remember whether you left them open, and always
  expand the one you're currently working in.
