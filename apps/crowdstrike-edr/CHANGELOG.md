# Changelog

All notable changes to the CrowdStrike Falcon app are documented here. This
project adheres to [Semantic Versioning](https://semver.org/).

## 1.14.1 — 2026-12-28

Use the Falcon full rule-group query for custom IOA deployment and drift checks.

## 1.14.0 — 2026-12-02

### Changed — Overview and Setup Guide use the platform's shared pages

The Overview now shows this organization's setup progress, its pipeline at a
glance and the configuration types as links, instead of static text. The Setup
Guide lists every step on one page, links each step to the page where it is
done, uses the same words as the navigation, and ticks steps as they are
completed. Requires a platform released in 2026-12 or later.

### Fixed — a connection now registers its deploy target

Saving a connection did not register the `falcon-tenant` target the configuration types
deploy to, so a deployment stayed blocked with no way to fix it from the app.
The Connections page now registers it.

## 1.13.7 — 2026-09-17

### Fixed — two rollbacks that changed configuration instead of restoring it

- **`cloud-compliance-controls` no longer un-assigns every rule from a control
  it merely updated.** `readAssignedRuleIds` returned `[]` when the control's
  coordinates were incomplete — deploy recorded that as the prior rule set, and
  rollback WROTE it. `createControl` does not send `requirement`, so for any
  control this app created the read is incomplete by construction: the
  destructive path was the default case, not an edge one. The read now returns
  null, rollback restores the description but leaves the assignment alone, and
  says which controls it could not put back. Drift reports the same state as
  unreadable rather than comparing against an empty set.

- **`cloud-iom-custom-rules` rollback now clears an optional field the deploy
  added.** Every field was guarded on `prior.X !== undefined`, and `capturePrior`
  records an absent live value as exactly that — so a field the deploy
  introduced survived the rollback. The worst case is `logic`: a rule that had
  inherited its Rego policy from its parent kept the Veltrix-authored one in
  force while the rollback reported success. `description`, `logic` and
  `parent_rule_id` are now always re-sent, empty when there was no prior value,
  matching what `controls` already did. The intrinsic fields (cloud provider,
  resource type, severity) stay guarded: a live rule always carries them, so an
  absent one means the capture was incomplete rather than the field being unset.

## 1.13.6 — 2026-09-17

### Fixed — an Identity Protection rule is no longer deleted just because a name matched

`idp-policy-rules` converges a changed rule by delete-then-recreate, and there
was NO guard on it: any live rule whose name matched a canvas item was deleted
and replaced — including one CrowdStrike ships. `toCreateBody` keeps only the
managed scalars plus five condition keys, so even the rollback path would put
back a stripped-down copy of a built-in.

The converge now refuses when the rule cannot be faithfully put back, for either
reason:

- it carries a built-in marker (`system`, `isDefault`, `predefined`, `readOnly`
  and the usual variants). Identity Protection does not document one today, so
  this fires only when a flag is actually present and true — it costs nothing
  now and starts working the day the API surfaces one;
- it carries any field this app cannot recreate, which deleting would discard
  permanently. The message names the fields.

The asymmetry decides the default: refusing leaves a rule the operator can
rename or remove by hand, and says which one. Proceeding destroys an
authentication rule and cannot be undone from here. Server-assigned and
audit-only keys are still dropped on purpose and do not trigger the refusal.

## 1.13.5 — 2026-09-16

### Fixed — a rollback that made no call no longer counts the entry as reverted

Fifteen rollbacks pushed each entry onto `reverted` at the end of the loop
whether or not any branch had fired. An entry carrying no recorded id matches
neither the delete nor the restore branch, so the handler returned
`"Rolled back 1 …"` and `success: true` having issued zero calls.

Making no call is right — inventing a delete would remove an object this
deployment never created — but claiming a clean revert is not. It is the second
half of the orphan problem: it turns "a stale object" into "a stale object
nobody will ever look for". The skipped entries are now named in the message and
the result stops reporting success.

`idp-policy-rules` has the same shape but a bespoke entry (separate ids for the
prior and the created rule, plus a `deleted` flag) and a second, related defect
around leaving two conflicting rules live; it is left for its own change rather
than bent into this one.

## 1.13.4 — 2026-09-16

### Fixed — a created object no longer reports itself as never created

Every `create` helper threw the moment the response carried no id — AFTER the
POST had succeeded, and before the caller's `rollbackState.push`. So a 2xx create
with an id-less body made the deploy report "deployment failed, nothing to undo"
about an object that exists in the customer's tenant: an invited Falcon user
account, a live sensor-enrolment secret, a privileged RTR script, an
Identity Protection rule that may already be refusing logins.

The create SUCCEEDED, so the object can be found. All three shared adapters
(`entityAdapter`, `exclusionAdapter`, `filevantageAdapter`) and the two
module-local copies with their own lookup now re-resolve by the identity they
just sent, which recovers the id in the ordinary case and lets the caller record
the object exactly as it would have. This reaches 28 configuration types through
the shared adapters alone.

Where the re-resolve also comes back empty there is genuinely nothing to record,
and the error now says the object EXISTS in the tenant rather than implying
nothing was written — the operator is the only one who can clean it up.

## 1.13.3 — 2026-09-16

### Fixed — a destroyed put-file is now named, instead of reported as nothing

`rtr-put-files` converges a changed file by delete-then-recreate, because the
resource is immutable. The rollback entry was pushed only after the replacement
uploaded, so a rejected upload left the customer's staged file deleted and
NOTHING recorded about it — the result said "failed after 0 of 1 put-file(s)"
and named no file at all.

Put-file bytes are never readable from the API, so nothing can restore the
original; no code change can make this recoverable. What it can do is tell the
truth. The entry is now recorded the moment the delete lands, marked
`replacementMissing` until the upload succeeds, and the failure message names
the file and says it must be re-uploaded by hand.

## 1.13.2 — 2026-08-05

### Documentation (research-first coverage audit, no new config type)
- **README Coverage section** — re-verified this app's 44 configuration types
  against the current Falcon API surface (`developer.crowdstrike.com`'s
  operations-by-collection index, the FalconPy SDK, and the official
  Terraform provider). Confirmed the app's declarative write coverage —
  built across five phases (v1.7.0–v1.13.1) — is complete: every genuinely
  declarative, round-trippable Falcon write surface is already managed.
  Added the full grouped Managed/Excluded breakdown, replacing the stale
  "Future work" section (which listed Sensor Update Policies, Exclusions and
  Response Policies as future — all three shipped in v1.8.0).
- **Investigated and excluded: Falcon Fusion SOAR Workflows.** The Workflows
  API does expose a definition CRUD (`search_definitions`/`export_definition`/
  `import_definition`/`update_definition`), but the create path is a
  multipart `application/x-yaml` upload of Fusion's internal
  trigger/condition/action DSL with no publicly documented hand-authoring
  schema — the same class of blocker already flagged unresolved for this
  app's own `ngsiem-saved-queries`/`ngsiem-dashboards` `yaml_template`
  uploads (v1.12.1). Deferred for the same reason; documented in Coverage
  with sources.
- Refreshed the README intro to describe the full 14-sidebar-group scope
  (previously described only the original 3 types from v1.0) and pointed the
  "Detection/alert ingestion" limitation at the new Coverage section instead
  of the removed Future Work section.

## 1.13.1 — 2026-07-28

### Fixed (remaining low-severity review findings)
- **Cloud compliance controls** — rollback of a just-created control now deletes it
  by the id captured at create (with a name-lookup fallback), instead of re-querying
  first, so an eventually-consistent query can no longer leak the control.
- **Users** — role grant/revoke deltas are recorded *before* each batch action, so a
  partial batch apply that still errors is fully reversible on rollback.
- **NG-SIEM data connections** — the source endpoint is captured and restored on
  rollback (alongside the repository), so a wholesale `config` replace no longer
  strips it. (The credential is still never captured or restored.)
- Remaining documented limitation: IDP policy-rule drift/deploy scope to declared
  condition keys, so a removed condition isn't reconciled (needs nested-tree diff).

## 1.13.0 — 2026-07-28

### Added
- **MSSP / Flight Control** — a new sidebar group completing Platform Administration:
  - **CID Group** — Flight Control CID groups + member child CIDs.
  - **User Group** — Flight Control user groups + member user UUIDs.
  - **Role Mapping** — binds a user group ↔ CID group ↔ roles (grants are additive,
    so drift-correction diffs and revokes extras).
- Requires parent-CID credentials with Flight Control scope (MSSP tenants only) —
  noted in each type's description.

### Fixed (from an adversarial logic review)
- **Recon monitoring rules** — a blank `actions` field no longer converges to
  zero (it now leaves pre-existing notification actions untouched, matching drift),
  and actions this deploy deletes are captured and **recreated on rollback**, so
  rollback is again the exact inverse of deploy. (Previously a rule edited through
  Veltrix could silently, irreversibly destroy console-created notifications.)
- **Custom IOA rule groups** — drift now compares disposition, pattern severity,
  field values, and description of each rule (not just presence + enablement), so a
  manual weakening of a deployed rule is reported instead of silently missed.

## 1.12.1 — 2026-07-28

### Added / Fixed
- **`FalconClient.requestMultipart`** — a multipart/form-data capability on the
  shared client (same auth + 401/429 retry as `request()`), for endpoints that
  only accept file uploads.
- **RTR Custom Scripts and Put-Files now deploy correctly** — their create/update
  are multipart-only; they were previously sending a JSON approximation. Scripts
  send the body in the `content` form field; put-files upload the content as the
  `file` part. (Read/delete/drift were already working.)
- NG-SIEM Saved Queries and Dashboards: the multipart capability is now available,
  but wiring their `yaml_template` upload still needs the exact template schema +
  `search_domain` value confirmed on a live tenant — noted in their deploy headers.

## 1.12.0 — 2026-07-27

### Added
- **Phase 5 — eleven config types across five families**, completing the roadmap:
  - **Firewall** — Rule Group (rules) and Policy (rule-group assignment; reuses the
    shared policy adapter + fwmgr).
  - **Response & RTR** — RTR Custom Scripts and Put-Files (reusable RTR assets).
  - **IT Automation** (Falcon for IT) — Policy, Task (osquery/scripts), Scheduled Task.
  - **Counter Adversary Ops** — Recon Monitoring Rules (+ notification actions).
  - **Platform Administration** — Installation Tokens (drift-corrected via revoke,
    not delete) and Users (with role-grant as a separate step).
  - **Identity Protection** — IDP Policy Rules (no PATCH API → replace-in-place).
- MSSP / Flight Control is intentionally deferred (multi-tenant, requires parent-CID
  credentials).

## 1.11.0 — 2026-07-27

### Added
- **Next-Gen SIEM** — a new sidebar group with six configuration types:
  - **Correlation Rule** — CQL detection rules (schedule, severity, MITRE mapping,
    notifications, publish), on `/correlation-rules/`.
  - **Parser** — log-normalization parsers, **Saved Query** / scheduled search,
    **Dashboard**, **Lookup File** (CSV enrichment), and **Data Connection**
    (ingest connectors; tokens handled as secrets) on `/ngsiem-content/`.
- Correlation rules reuse `lib/entityAdapter.ts` (+ a publish call); the
  `/ngsiem-content/` types use the collection's template-split CRUD directly.

## 1.10.0 — 2026-07-27

### Added
- **Cloud Security** — a new sidebar group with ten configuration types across the
  Falcon Cloud Security surface:
  - `/cloud-policies/` family: **Custom Configuration (IOM) Rule** (Rego logic),
    **Suppression Rule**, **Rule Override**, **Compliance Framework**, **Compliance
    Control** (+ rule assignments).
  - **Cloud Group** (asset grouping), **Account Registration** (AWS/Azure/GCP),
    **Image Assessment Policy**, **Registry Connection**, **Kubernetes Admission
    (KAC) Policy**.
- Shared generic `lib/entityAdapter.ts` (query→get→CRUD by configurable identity)
  powering the `/cloud-policies/` family + Cloud Groups; the bespoke registration /
  image-assessment / registry / KAC types call the Falcon client directly.

## 1.9.0 — 2026-07-27

### Added
- **File Integrity Monitoring (FileVantage)** — a new sidebar group with three
  configuration types on the self-contained `/filevantage/` collection:
  - **FileVantage Policy** — per-platform FIM policy (enable/disable, host-group
    and rule-group assignment).
  - **FileVantage Rule Group** — reusable rule groups with their monitoring rules
    (path, depth, watched attributes, include/exclude), rules embedded in the group.
  - **FileVantage Scheduled Exclusion** — time-windowed suppression (recurrence,
    timezone, processes/users/paths) bound to a policy.
- Shared `lib/filevantageAdapter.ts` (query→get→CRUD-by-name transport for the
  FileVantage collection), unit-tested.

## 1.8.0 — 2026-07-27

### Added
- **Eight new configuration types**, grouped in the sidebar by Falcon API family
  (like the Okta app), all reusing the shared `lib/falcon.ts` client:
  - **Endpoint Policies** — Sensor Update Policy (build pinning n/n-1/n-2,
    uninstall protection, update scheduling), Response (Real Time Response)
    Policy (RTR capability tiers), USB Device Control Policy (v2 — per
    device-class enforcement with vendor/product exceptions), Content Update
    Policy (rapid-response content ring assignments), and Custom IOA Rule Groups
    (per-platform indicator-of-attack rules).
  - **Exclusions** — ML, IOA, and Sensor Visibility exclusions, applied globally
    or to host groups.
- **Shared policy/exclusion adapters** (`lib/policyAdapter.ts`,
  `lib/exclusionAdapter.ts`) that factor the proven Falcon lifecycle mechanics —
  the `name:~` contains-then-exact paged lookup, create-disabled → enable, the
  `*-actions` host-group attach/detach, and exclusion query→get→CRUD transport —
  so the endpoint-policy types share one code path. Unit-tested.
- Existing types (Host Groups, Prevention Policies, Custom IOCs) are now assigned
  to sidebar groups (Host & Assets, Endpoint Policies, Indicators).

## 1.7.0 — 2026-07-22

### Added
- **Drift attribution — "who changed it + when".** When drift is detected on a
  managed Falcon object (host groups, prevention policies, custom IOCs), each
  reported difference is now annotated with the person who made the last change
  and when. The platform stores the `actor` on each diff and the drift view
  renders it, so a drift alert answers *who* and *when*, not just *what*.
  - Attribution reads the modifier Falcon records DIRECTLY on the drifted
    resource — `modified_by` + `modified_timestamp` on prevention policies and
    host groups, `modified_by` + `modified_on` on custom IOCs — which the drift
    check already fetches. This is the most reliable actor source (the
    resource's own record of its last writer) and needs no extra API call or
    scope, so no separate audit-log query is made.
  - An email-shaped modifier (policies, host groups) is surfaced as the actor's
    email; an opaque user/API-client id (IOCs) is surfaced as the actor id. The
    raw value is always kept as the display name.
  - Veltrix's own deploys are recorded under the connection's Falcon API client
    id, so a change WE made is excluded via that client id — the attribution
    reflects the *manual* change rather than our deploy.
  - **Strictly best-effort:** attribution never throws and never fails a drift
    check — on any error, or when the resource carries no usable modifier (for
    example a deleted object that no longer exists to read), the diff is reported
    without an actor and the drift view shows "—". Only objects that actually
    drifted are attributed (one resolution per drifted object).
