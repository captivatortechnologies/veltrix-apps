# Changelog

All notable changes to this app are documented here. This project adheres to
[Semantic Versioning](https://semver.org/).

> **Standing rule:** every version bump ships a CHANGELOG entry. CI compares the
> manifest `version` against the previous commit and fails the build if it
> changed without a matching `## <version>` heading here. Keep `package.json`
> `version` equal to `manifest.yaml` `version`.

## [0.8.0] - 2026-12-29

- Reuse IDs returned by the current target before the deployment is marked successful.

- Read and update Web Security policies by secure ID. Existing policies need their ID on first adoption. Reject incomplete reads and avoid replaying uncertain creates.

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
Six new configuration types, all targeting Mimecast's newer **Policy
Management v1** REST API (`/policy-management/cloud-gateway/v1/*` —
`developer.services.mimecast.com/docs/policymanagement/1`), a distinct, fully
RESTful surface (real GET/POST/PATCH/DELETE, bare JSON bodies) alongside the
legacy `/api/policy/*` form endpoints this app already used. Crucially, every
resource on this surface supports a real update (`PATCH .../{id}`), so all six
new types update a changed item **in place** rather than deleting and
recreating it — the first config types in this app that can do so.

- **Anti-Spoofing** — the spoofing-check enforcement policy itself
  (`anti-spoofing/policies`), distinct from the existing Anti-Spoofing Bypass
  (which only exempts trusted senders from a check already enabled elsewhere).
  Adds `option` (no_action/apply/apply_non_mimecast), `fromPart`, a richer
  from/to target (adds `internal_addresses`/`external_addresses`/
  `profile_group` to the existing everyone/domain/email-address choices), plus
  `override`, `bidirectional`, `sourceIPs` and `hostnames` scoping.
- **Greylisting** — temporarily defers unrecognized senders
  (`greylisting/policies`); `option` (no_action/apply) scoped to a **from**
  target only (this policy type has no recipient scope).
- **Delivery Route Definitions** + **Delivery Route Policies** — the
  destination mail server(s) the Mimecast MTA delivers to for matched mail
  (`delivery-route/definitions` + `delivery-route/policies`, the same
  definition-then-policy shape as the existing Address Alteration Set /
  Address Alteration pair). SMTP authentication (`smtpAuthentication`, which
  would require a plaintext password in the create/update payload) is
  intentionally **not modeled** — this app never sends that field, so an
  authenticated route configured out-of-band is left untouched by deploys. The
  `delivery-route/verify` action (a one-shot connectivity test) is also not
  modeled — it is an imperative action, not durable desired state.
- **DNS Authentication - Outbound Definitions** + **DNS Authentication -
  Outbound Policies** — outbound DKIM signing per domain
  (`dns-authentication-outbound/definitions` + `.../policies`). Mimecast
  **generates and holds the DKIM keypair itself**; the create/update payload
  only ever carries `description`/`domain`/`selector`/`signDkim`/`keyLength` —
  never a private key — so this is safe to manage declaratively, unlike a
  bring-your-own-key DKIM integration would be.
- New shared helper `lib/policyTargetV1.ts` for the "policy target" (from/to)
  shape common to all four new policy types, and a new `requestV1` method plus
  `extractV1List`/`v1ErrorMessage` helpers on the existing `MimecastClient` in
  `lib/mimecast.ts` for the v1 REST surface (reusing the same OAuth2 bearer
  token as the legacy `/api/...` client).
- README **Coverage** section documenting managed vs. intentionally excluded
  surface across the full app, with sources.

## 0.5.0 — 2026-07-26

### Added
- **Address Alteration Sets** configuration type — manage the reusable folders
  that address alteration policies reference (`/api/policy/address-alteration/
  create-address-alteration-set` + `get-address-alteration-set`). Sets are keyed
  by description under an optional parent. Mimecast exposes no delete- or
  update-set API, so this is an ensure-exists type: it creates a declared set if
  it is missing and never prunes or renames one (a re-deploy is a no-op).
- **Address Alteration Definitions** configuration type — manage the rewrite
  rules inside a set (`create-definition` / `get-definition` / `delete-definition`).
  A definition has no name and no update API, so its identity is the full rule
  tuple (folder, routing, address type, original → new address); a change is a new
  rule and reconcile deletes only the definitions this app created.
- **Directory Profile Groups** configuration type — manage cloud groups of email
  addresses and domains with membership (`find-groups` / `create-group` /
  `delete-group` and `get/add/remove-group-member`). Groups are matched by name
  under an optional parent; the app adds declared members and removes only members
  it added; LDAP-synced groups are managed read-only and skipped; reconcile empties
  and deletes only groups this app created.
- **Web Security Policies** configuration type — manage Secure Web Gateway
  block/allow policies (`/api/policy/webwhiteurl/create-policy-with-targets`,
  `get-policies`, `delete-policy`). Policies are matched by description and carry a
  URL block/allow list plus a sender/recipient scope; a change is applied as delete
  + recreate, the prior policy is carried forward so rollback can restore it, and
  reconcile only deletes policies this app created. Distinct from the TTP URL
  Protect managed URLs (`/api/ttp/url/`).

## 0.4.0 — 2026-07-26

### Added
- **Address Alteration** configuration type — manage Mimecast address alteration
  policies (apply an address alteration set to scoped senders/recipients) as code,
  with the full pipeline handler set. Each policy binds an existing Address
  Alteration Set (referenced by its secure `addressAlterationSetId`) to a
  sender/recipient scope; policies are matched by description; from/to targeting is
  kept self-contained (everyone / email domain / email address); `fromPart`
  (envelope/header/both) and `enabled` are configurable; a change is applied as
  delete + recreate; the prior policy is carried forward so rollback can restore
  it; reconcile only deletes policies this app created.

## 0.3.0 — 2026-07-26

### Added
- **Anti-Spoofing Bypass** configuration type — manage Mimecast anti-spoofing
  bypass policies (bypass anti-spoofing checks for trusted senders) as code, with
  the full pipeline handler set. Policies are matched by description; from/to
  targeting is kept self-contained (everyone / email domain / email address); the
  bypass can be scoped to a list of SPF domains (`conditions.spfDomains`); a change
  is applied as delete + recreate; the prior policy is carried forward so rollback
  can restore it; reconcile only deletes policies this app created.

## 0.2.0 — 2026-07-26

### Added
- **Blocked Senders** configuration type — manage Mimecast blocked sender
  policies (block a sender email/domain from reaching recipients) as code, with
  the full pipeline handler set. Policies are matched by description; from/to
  targeting is kept self-contained (everyone / email domain / email address); a
  change is applied as delete + recreate; the prior policy is carried forward so
  rollback can restore it; reconcile only deletes policies this app created.

## 0.1.0 — 2026-07-26

### Added
- Initial release. Mimecast API 2.0 client (`lib/mimecast.ts`) with OAuth2
  client-credentials auth (token cache + refresh), the `{ data: [...] }` request
  wrapper, `{ meta, data, fail }` response handling (HTTP 200 + non-empty `fail`
  is treated as a failure), and 429 `X-RateLimit-Reset` backoff.
- **Managed URLs** configuration type — manage Targeted Threat Protection managed
  URLs (permit/block by exact URL or domain) as code, with the full pipeline
  handler set: validate, deploy, rollback, drift detection, health check and
  status. Managed URLs have no update API, so entries are matched by their URL
  identity (match type + normalized url/domain) and a change is applied as delete
  + recreate; the original pre-management entry is carried forward so rollback can
  restore it, and reconcile only deletes entries this app created.
- Client UI — Overview, Setup Guide and Connections pages built on
  `@veltrixsecops/app-sdk/ui`; Connections uses the shared `<ConnectionsManager>`
  configured for the client-id + secret credential and the `mimecast` deploy
  target.
- Connection test (`handlers/testConnection.ts`) acquiring a token and listing
  managed URLs.
