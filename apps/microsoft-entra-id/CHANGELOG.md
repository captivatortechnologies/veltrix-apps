# Changelog

All notable changes to this app are documented here. This project adheres to
[Semantic Versioning](https://semver.org/).

> **Standing rule:** every version bump ships a CHANGELOG entry. CI compares the
> manifest `version` against the previous commit and fails the build if it
> changed without a matching `## <version>` heading here. Keep `package.json`
> `version` equal to `manifest.yaml` `version`.

## 0.13.0 - 2026-12-02

### Changed - Reports are readable and Operations confirm in a dialog

Reports now use the platform's data table. Column headings are in plain words,
dates are formatted, and nested values (sign-in status, audit targets, licence
plans) show a short summary instead of `[object Object]` or raw JSON. Long
values are cut to fit the cell, results are paged 25 at a time, and each row has
a Details view with every field and the nested values as formatted JSON that
can be copied. Loading, empty and error states use the platform's components.
The Setup Guide's permission-profile table uses the same data table.

Operations no longer ask you to type the operation ID. Running one opens the
platform's confirmation dialog, which names the operation, its target, the
connection and the consequence; removals use the danger style. One operation
keeps a typed confirmation: **Permanently Delete Directory Object** asks for the
object ID a second time, because nothing can restore the object afterwards.

The Run button is offered only to users who hold the app permission the
operation needs (the same resource and action the platform enforces); everyone
else sees a read-only notice. Pages without a saved connection link to
Connections.

Requires a platform released in 2026-12 or later.

## 0.12.0 - 2026-12-02

### Changed - Overview and Setup Guide use the platform's shared pages

The Overview now shows this organization's setup progress, its pipeline at a
glance and the configuration types as links, instead of static text. The Setup
Guide lists every step on one page, links each step to the page where it is
done, uses the same words as the navigation, and ticks steps as they are
completed. Requires a platform released in 2026-12 or later.

## 0.11.0 - 2026-11-12

### Added

- Added Integrate with Microsoft (OAuth) with signed OpenID Connect administrator verification, S256 PKCE, tenant-bound admin consent and brokered app-only tokens.
- Captures verified tenant/cloud bindings per saved connection, preserving existing directories and manual credentials.
- Added onboarding instructions, platform connector prerequisites, consent/reconnection guidance and cloud-name compatibility.

### Platform dependency

- Requires platform support for connection-map tenant capture, connection-bound token brokers and settings/broker injection into pipeline contexts.

## 0.10.1 - 2026-11-12

### Fixed

- Declared bounded resource authorization for metadata/settings routes so the platform recognizes their dynamic resource permission checks and does not deny them as ungated.
- Requires the platform update that supports `requiresAppPermission.resourceFromQuery`; existing inline permission checks remain active.

## 0.10.0 - 2026-11-12

### Added

- Added 22 configuration types for user/device profiles, direct user/group licensing, domain federation, workload federation, application API/SSO settings, custom attribute assignments/values, advanced groups, provisioning schemas, lifecycle extensions, hybrid/cross-tenant synchronization, multitenant organization settings and access-package resource roles.
- Added 40 permission-gated, explicitly confirmed administrative operations for directory lifecycle, relationships, provisioning, governance, PIM administration and identity-risk remediation.
- Added 31 bounded, read-only reports and Operations/Reports pages using saved tenant credentials; report results filter sensitive and unrelated response fields.
- Added complete preflight, immutable/source-authority guards, managed-field drift, snapshots and rollback contracts for the new configuration handlers.

### Improved

- Conditional Access now supports advanced risk/device/client/workload/external-user conditions and session controls, preserving base target fields.
- Authentication method policies now support explicit targeting and method-specific configuration, preserving unmanaged nested settings during deploy and rollback.
- Setup now explains scoped readiness, permissions, JSON field ownership, one-off operations, asynchronous verification and licensing inheritance.
- Expanded regression and browser checks to cover new handlers, permission gates, action submission and report rendering.

### Limitations

- This release extends Graph v1.0 app-only administration; it does not provide full coverage of the entire Entra family. Delegated reviewer/activation flows and separate Verified ID, ARM, Global Secure Access and agent integrations remain open. See FEATURE-COVERAGE.md.

## 0.9.1 - 2026-11-12

### Documentation

- Added a feature-level coverage audit spanning Entra ID and the wider Entra family.
- Distinguished partial configuration support from full product functionality and identified missing administration, governance, protection, provisioning and product integrations.
- Corrected the CI description to distinguish the active client typecheck from the additional workflow hooks awaiting GitHub workflow permission.

## 0.9.0 - 2026-11-11

### Improved

- Added a shared registry for all 42 configuration types, selected-feature read probes, and capability/rollback guidance in setup and overview.
- Added certificate and optional platform-broker authentication, cloud endpoint allowlists, per-credential tenant overrides, and support for secrets saved in the token field.
- Added managed-field verification to health checks and included client TypeScript checks in the app typecheck.
- Allowed metadata/settings access using the caller's selected configuration resource permission.

### Fixed

- Blocked unsupported app-only agreement management before network access.
- Stopped blind retries after uncertain mutation outcomes and rejected foreign Graph/pagination URLs and redirects.
- Rejected ambiguous or incomplete name resolution and unsafe reconciliation listings.
- Reported missing restore targets and irreversible rollback remnants as failures.
- Required acknowledgement for enabled all-user policies and checked Security Defaults before enforcement.
- Fixed the seven existing test type errors recorded in the initial review.

## 0.8.8 - 2026-11-11

### Improved

- Expanded the in-app setup guide with prerequisites, feature permission profiles, credential rotation, verification scope, deployment checks, and troubleshooting.
- Replaced the template README with Entra setup and recovery instructions.
- Documented the Terms of Use app-only limitation and resource-specific rollback limits.
- Added a prioritized improvement plan with code evidence and acceptance criteria.

## 0.8.7 — 2026-09-16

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

## 0.8.6 — 2026-09-16

### Fixed — two deploys recorded a prior state they had not read

Both handlers substituted an empty value for a failed read, which rollback then
wrote back as if it were the tenant's previous state. In each case the undo was
a change of its own, in the direction that loosens or erases.

- **organizational-branding** — an unreadable branding read became `{}`, so
  every managed field's prior was recorded as `''`. Rolling that deploy back
  would have BLANKED the tenant's sign-in page (legal notice, colours, custom
  privacy and terms links) rather than restoring it. A 404 is different and is
  still treated as an empty prior: it means the tenant genuinely has no default
  branding yet, so clearing what the deploy added is the correct undo.

- **authentication-methods-policy** — an unreadable method configuration fell
  through to a prior of `'disabled'`, so rolling back a deploy that enabled
  FIDO2 (or Temporary Access Pass, or Authenticator) would have switched that
  method off for the whole tenant. Those configurations always exist, so an
  unreadable one means the prior is unknown and the method is now left alone;
  the other methods in the same run still deploy.

## 0.8.5 — 2026-08-04

Live pickers Phase 2 (batch 4, FINAL) — Groups, External Identities & tenant
policy. This completes the live-picker rollout: every directory/policy-object
reference this app's canvas can represent now resolves against the live tenant.

- **groups** — `owners` picker (users + service principals — groups can't own a
  group) and `members` picker (users / security groups / devices / service
  principals), each reconciled via the shared provenance-tracked `$ref` collection
  reconcile: only owners/members this app added are ever removed.
- **group-settings** — `templateId` → live `groupSettingTemplates` picker (the
  `values` block stays JSON — it's template-shaped, not a directory reference).
- **feature-rollout-policies** — `appliesTo` → `groups` picker (Graph accepts groups
  only; dynamic/nested unsupported), reconciled against the policy. Validation now
  warns on no-target, redundant org-wide-plus-groups, and the >10-group advisory cap
  (the true cap is cross-policy and can't be checked offline).
- **b2x-user-flows** — `identityProviders` picker (`GET /identity/identityProviders`,
  opaque string ids like `Facebook-OAUTH`, posted to the `identityProviders`
  collection — not `directoryObjects`) and `attributes` picker
  (`GET /identity/userFlowAttributes`, each selection materialised as a full
  `identityUserFlowAttributeAssignment` with documented sensible defaults).
- **authorization-policy** — `permissionGrantPoliciesAssigned` → new
  `permissionGrantPolicies` picker. The picker takes precedence over a same-named key
  in the raw JSON; an **empty picker means "not managing this field"** (only the JSON
  can explicitly set `[]`, which disables user consent). An unresolvable policy
  reference aborts the whole singleton PATCH with a clear message rather than silently
  dropping the key.
- **cross-tenant-access (partners/default)**, **external-identity-providers**,
  **user-flow-attributes** — no pickers on their own fields (partner tenant ids aren't
  enumerable; the referenceable targets live in nested JSON arrays the flat canvas
  can't picker-ize) — documented in each `canvas.yaml`.
- New sources `groupSettingTemplates`, `identityProviders`, `userFlowAttributes`,
  `permissionGrantPolicies`. New shared id-or-name resolver for opaque (non-GUID) id
  spaces; `refReconcile` gained an `odataIdCollection` option (backward compatible).

## 0.8.4 — 2026-08-04

Live pickers Phase 2 (batch 3) — Applications, Service Principals, Tokens & Grants.

- **oauth2-permission-grants** — `clientId` and `resourceId` → live `servicePrincipals`
  pickers (object id); `principalId` → `users` picker, shown only when
  `consentType = Principal`. These fields were previously raw text with no
  name-resolution; deploy/drift now resolve a hand-typed display name or a picked id
  interchangeably.
- **applications** / **service-principals** — new `owners` picker (users +
  service principals — verified not groups) reconciled via the `owners/$ref`
  relationship, provenance-tracked: only owners this app added are removed, owners set
  by the portal or another tool are never touched.
- **Five policy types now manage their assignment (`appliesTo`), not just their
  definition** — a policy is inert until it is attached to an app or service principal,
  so config-as-code should own that link. Each new `appliesTo` field is a live picker,
  scoped to the kinds Graph actually accepts (independently re-verified per type):
  - **app-management-policies** — applications *or* service principals.
  - **token-issuance-policies** — applications only. (Graph's own resource page claims
    service-principals-only; that text is wrong — copy-pasted from claimsMappingPolicy.
    The dedicated `application-post-tokenIssuancePolicies` operation is the real one.)
  - **claims-mapping-policies**, **token-lifetime-policies**,
    **home-realm-discovery-policies** — service principals only.
  - Assignment is provenance-tracked the same way as owners; an empty field is a true
    no-op. Graph's one-policy-per-target cardinality is enforced server-side and
    surfaces as a deploy-time error (it can't be validated offline).
- **permission-grant-policies** — left unwired: its `includes`/`excludes` are arrays of
  condition-set objects whose app references live inside array elements, not as discrete
  canvas fields (same limitation `applications` documents for `requiredResourceAccess`).
- New shared libs `policyAppliesTo` (kind-aware assign/reconcile) and `refReconcile`
  (generic `$ref` collection reconcile). id-aware and backward compatible throughout.

## 0.8.3 — 2026-08-04

Live pickers Phase 2 (batch 2) — Entitlement Management & Identity Governance.

- **entitlement-access-packages** — catalog → live `accessPackageCatalogs` picker.
- **entitlement-assignment-policies** — target access package → new `accessPackages`
  picker; the requestor/approval JSON textareas decomposed into typed fields +
  on-behalf-requestor and approver pickers (users/groups/service-principals); and
  `specificAllowedTargets` wired (was previously unwired — any `specificDirectory*`
  target scope silently targeted nobody) with its full `allowedTargetScope` enum.
- **access-review-definitions** — review scope (group / directory-role / access-package
  / application) and reviewers/fallback-reviewers now live pickers, each matching the
  Graph `accessReviewScheduleDefinition` worked examples.
- **lifecycle-workflows** — task names resolved against the live task-definition catalog
  (fails loudly on unknown, instead of a raw Graph 400).
- entitlement-access-package-catalogs / entitlement-connected-organizations left unwired
  (no directory-object reference field — documented). New source `accessPackages`;
  new shared `subjectSet` lib. id-aware + backward compatible.

## 0.8.2 — 2026-08-04

Live pickers Phase 2 (batch 1) — Roles / PIM / Directory. Reference fields on
these config types now search/select from the live tenant like Conditional Access:

- **directory-role-assignments** — role → live directory-role picker; principal →
  merged users/groups/service-principals picker; scope → tenant / administrative-unit
  / application picker.
- **pim-role-eligibility** — same role / principal / scope live pickers.
- **pim-role-management-policies** — role → live directory-role picker.
- **administrative-units** — members → merged users/groups/**devices** picker, with
  provenance-tracked membership (only removes members this app added; `/$ref` delete
  semantics handled so a member object is never deleted from the directory).
- New shared option sources: `devices`, `applicationObjects` (object-id, distinct
  from the appId-keyed `applications`); reusable `nameMaps`/`principals`/`directoryScope`
  resolver libs. All id-aware + backward compatible (hand-typed names still resolve).

## 0.8.1 — 2026-08-04

Conditional Access — full targeting surface as live pickers. Building on 0.8.0,
the policy form now searches/selects every target from the connected tenant:

- **Users** (Included/Excluded) → live users picker (sentinels `All` / `None` /
  `GuestsOrExternalUsers` on include; `GuestsOrExternalUsers` on exclude).
- **Directory Roles** (Included/Excluded) → live roleDefinitions picker (built-in
  roles; the roleDefinition id equals the role-template id CA expects).
- **Named Locations** (Included/Excluded) → live namedLocations picker (sentinels
  `All` / `AllTrusted` on include).
- **Authentication Strength** → single live picker → `grantControls.authenticationStrength`.
- **Terms of Use** → live agreements picker → `grantControls.termsOfUse` (note:
  the picker needs delegated Graph permission; writing a hand-typed agreement id
  works under app permissions — documented in the Setup Guide).
- Setup Guide updated with the extra Graph permissions the pickers require
  (`User.Read.All`, `RoleManagement.Read.Directory`). id-aware + backward
  compatible throughout (hand-typed names still resolve).

## 0.8.0 — 2026-08-04

Live remote pickers for reference fields — config forms now pull related objects
from the connected tenant instead of pasting display names / GUIDs.

- **Shared live-options provider** (`config-types/lib/entraOptions.ts`) — 12
  Graph-backed sources (groups, users, applications, servicePrincipals,
  namedLocations, roleDefinitions, administrativeUnits, authStrengthPolicies,
  termsOfUse, authContexts, accessPackageCatalogs, connectedOrganizations),
  searchable server-side (`$search` where supported) and id→label on mount.
- **Conditional Access Policies** — Included/Excluded Groups and Included Apps
  are now searchable live pickers (Groups picker; Applications picker with the
  All / Office365 / MicrosoftAdminPortals cloud-app sentinels).
- **id-aware, backward compatible** — pickers store ids/appIds; a hand-typed
  display name still resolves at deploy time.

Phase 1 of a rollout wiring the same live pickers into every reference field
across all Entra config types.

## 0.7.1 — 2026-08-02

Grouped the 42 configuration types in the Configurations sidebar into ten
sub-sections mirroring the Entra admin center, so the app is navigable instead
of one flat list.

- **Config sidebar groups** — each configuration type now declares a `group`:
  Conditional Access · Directory · Tokens & Claims · Roles & PIM ·
  Tenant Settings · Authentication Methods · Applications & Service Principals ·
  External Identities · Custom Security Attributes · Identity Governance.
  Organization-only — no change to any deploy/rollback/drift behavior.

## 0.7.0 — 2026-07-28

### Added
- **Six new configuration types** covering the identity objects that policies act upon:
  - **Directory Role Assignments** — active/permanent privileged role holders
    (`/roleManagement/directory/roleAssignments`; no PATCH → delete + recreate on change).
  - **PIM Role Eligibility** — eligible role assignments via
    `roleEligibilityScheduleRequests` (request-based; drift diffs derived schedules).
  - **App Registrations** — `/applications` (upsert by uniqueName; redirect URIs,
    app roles, required resource access).
  - **Service Principals** — `/servicePrincipals` (SSO, app role assignments).
  - **Terms of Use Agreements** — `/identityGovernance/termsOfUse/agreements`.
  - **Cross-Tenant Access Default** — the tenant-wide default policy singleton
    (completes the existing per-partner coverage).

## 0.6.0 — 2026-07-26

### Added

Twenty-two new configuration types across policy, directory, external identity,
identity-governance, branding and privileged-access surfaces of Microsoft Graph v1.0:

**Tenant policy singletons**
- **Tenant Authorization Policy** — default user/guest/consent controls
  (allowInvitesFrom, guest role, default user role permissions) via singleton PATCH.
- **Security Defaults** — the security defaults enforcement policy toggle.
- **Authentication Flows Policy** — the self-service sign-up toggle.
- **Admin Consent Request Policy** — admin consent workflow (reviewers, reminders,
  request duration) via a full-replace PUT.

**Policy collections (JSON `definition` / restrictions)**
- **Token Issuance Policies**, **Home Realm Discovery Policies** and
  **Activity-Based Timeout Policies** — managed via a JSON `definition` (canonicalized
  for idempotent drift), the latter two with organization-default handling.
- **App Management Policies** — credential (password / key) hygiene restrictions.
- **Feature Rollout Policies** — staged rollout of cloud MFA, seamless SSO,
  certificate-based auth, etc. (group targeting not managed).
- **Permission Grant Policies** — app-consent policies with their include / exclude
  condition sets reconciled as owned sets; built-in `microsoft-*` policies protected.
- **Cross-Tenant Access Partners** — per-partner B2B collaboration / direct connect /
  trust settings, keyed by tenant id.

**Authentication methods**
- **Authentication Methods** — per-method enablement (state) for FIDO2, Microsoft
  Authenticator, SMS, TAP, email, certificate, OATH and voice (fixed-id PATCH).

**Directory & external identity**
- **Group Settings** — tenant/group directory settings from groupSettingTemplates
  (guest owners, naming, classifications) via name/value pairs.
- **Custom Security Attribute Sets** and **Definitions** — attribute governance;
  sets are never deleted and definitions are deactivated (status Deprecated) rather
  than deleted.
- **External Identity Providers** — social IdPs (Google, Facebook, GitHub, …) for
  B2B guest sign-in; the client secret is write-only.
- **Delegated Permission Grants** — admin-consented OAuth2 scopes keyed by
  client + resource + consent type.
- **User Flow Attributes** — custom self-service sign-up profile fields.
- **Self-Service Sign-Up Flows** — b2xIdentityUserFlow (create/delete only).

**Identity governance (entitlement management & reviews)**
- **Access Package Catalogs** (built-in General protected), **Access Packages**
  (bound to a catalog) and **Assignment Policies** (targeting / approval / expiration).
- **Connected Organizations** — external partner directories/domains.
- **Access Review Definitions** — recurring membership reviews.
- **Lifecycle Workflows** — joiner / mover / leaver automation (requires Entra ID
  Governance).

**Branding & privileged access**
- **Organizational Branding** — the company branding default sign-in page text,
  colors and footer links, managed as a scalar-bounded singleton (locale "0")
  via PATCH with `Accept-Language: 0`; logos, background image, favicon and custom
  CSS are out of scope. Requires Entra ID P1/P2.
- **PIM Role Policies** — Privileged Identity Management activation requirements
  (MFA / justification / ticketing / approval / maximum duration) for Directory-scope
  roles. The policy is resolved from the role's assignment and the three end-user
  activation rules (enablement, expiration, approval) are patched in place; the
  approval toggle merges into the live setting so existing approval stages are
  preserved. Rules are never created or deleted.

### Changed
- `lib/graph.ts`: added a `put()` convenience helper and an optional per-call
  header override on `request()` (both used by the new PUT-based / localized types),
  leaving existing behavior unchanged.

## 0.5.0 — 2026-07-26

### Added
- **Administrative Units** configuration type — manage Entra administrative
  units (name, description, visibility) as code. Membership and scoped role
  assignments are not managed; reconcile only deletes units this app created.
- **Authentication Strengths** configuration type — manage custom Conditional
  Access authentication strengths (allowed authentication method combinations)
  as code. Built-in strengths are protected; combinations are changed via the
  Graph `updateAllowedCombinations` action.
- **Token Lifetime Policies** configuration type — manage access / ID token
  lifetimes as code via a JSON `definition` (validated as JSON) with optional
  organization-default activation.
- **Claims Mapping Policies** configuration type — manage token claims
  customization as code via a JSON `definition` (validated as JSON).
- **Custom Role Definitions** configuration type — manage custom directory roles
  (allowed resource actions, enabled state) as code. Built-in roles are
  protected. Requires Microsoft Entra ID P1/P2.
- **Authentication Contexts** configuration type — manage Conditional Access
  authentication context class references (c1..c25) as code via an id-keyed
  PATCH upsert; referenced by policies and issued in the acrs token claim.

## 0.4.0 — 2026-07-26

### Added
- **Client UI**: real Overview, Setup Guide and Connections pages built on
  `@veltrixsecops/app-sdk/ui`. Overview lists what the app manages (fetched from
  a new server `/meta` route); Setup Guide walks through the app registration,
  Graph application permissions + admin consent, credential mapping and tenant
  wiring; Connections uses the shared `<ConnectionsManager>` configured for the
  app-registration credential (Application (client) ID + client secret) and the
  `entra-tenant` deploy target.
- Server `/meta` and `/settings` routes.

### Changed
- Replaced the template placeholder logo with an original Entra-branded mark
  (blue/cyan). Removed the remaining template placeholder client pages.

## 0.3.0 — 2026-07-26

### Added
- **Conditional Access Policies** configuration type — the flagship. Manage CA
  policies as code with the full pipeline handler set: user/group and cloud-app
  targeting, grant controls (MFA, compliant device, block, …) with an OR/AND
  operator. Groups are referenced by display name and resolved to ids at deploy
  time, composing with the Security Groups type. New policies default to
  **report-only** (never enforced on creation); validate enforces block
  exclusivity and warns when an enforced policy has no break-glass exclusion.

## 0.2.0 — 2026-07-26

### Added
- **Security Groups** configuration type — manage Entra assigned security groups
  (display name, description, mail nickname) as code, with the full pipeline
  handler set. Mail-enabled, Microsoft 365 (Unified) and dynamic-membership
  groups are protected: deploy refuses to modify a live name-match that is not a
  plain assigned security group, and reconcile only deletes groups this app
  created. Mail nicknames are derived from the display name when left blank.

## 0.1.0 — 2026-07-26

### Added
- Initial release. Microsoft Graph API client (`lib/graph.ts`) with OAuth2
  client-credentials auth, token caching, `@odata.nextLink` pagination and 429
  retry.
- **Named Locations** configuration type — manage Conditional Access named
  locations (IP CIDR ranges and country/region lists) as code, with the full
  pipeline handler set: validate, deploy, rollback, drift detection, health
  check and status.
- Connection test (`handlers/testConnection.ts`) that verifies the
  app-registration credential end to end via `GET /organization`.
