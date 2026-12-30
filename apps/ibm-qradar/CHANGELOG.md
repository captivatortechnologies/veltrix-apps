# Changelog

All notable changes to this app are documented here. This project adheres to
[Semantic Versioning](https://semver.org/).

> **Standing rule:** every version bump ships a CHANGELOG entry. CI compares the
> manifest `version` against the previous commit and fails the build if it
> changed without a matching `## <version>` heading here. Keep `package.json`
> `version` equal to `manifest.yaml` `version`.

## 0.8.0 — 2026-12-28

Use ID-based reference data collections for API 20 and later. Re-deploy before automatic rollback if a legacy receipt lacks the set ID. Explicit older API pins retain the previous client.

## 0.7.0 — 2026-12-02

### Changed — Overview and Setup Guide use the platform's shared pages

The Overview now shows this organization's setup progress, its pipeline at a
glance and the configuration types as links, instead of static text. The Setup
Guide lists every step on one page, links each step to the page where it is
done, uses the same words as the navigation, and ticks steps as they are
completed. Requires a platform released in 2026-12 or later.

## 0.6.4 — 2026-09-17

### Fixed — a refused listing is no longer read as an empty console

Fourteen configuration types listed their objects with `if (!res.ok) return []`,
so any non-2xx read as "the console holds none of these". That one line produced
two wrong outcomes:

- **deploy took the CREATE branch for objects that already exist.** For the
  append-only types — which have no delete endpoint — those duplicates are
  permanent.
- **drift reported every declared object `severity: 'critical', actual:
  'absent'`.** Somebody is paged for deletions that never happened, and the
  obvious remedy is to redeploy things that were never gone.

Each listing now returns null when it could not read. Deploy refuses before
writing anything and says why; drift reports `checked: false` rather than
inventing deletions. The same fix is applied to `qid-records`' nested event
mappings, where an unreadable read used to add a duplicate mapping.

## 0.6.3 — 2026-09-16

### Fixed — the documented alternative credential field was dead code

The resolver read `credential.password ?? credential.username`. `CredentialRef.password` is a
non-optional `string` and the platform supplies it as `''` rather than null, so
`??` never fell through: the alternative field this app's own
`MISSING_CREDENTIAL_MESSAGE` tells the operator they may use was never read.

A tenant that stored its secret where the documentation said got a silent, total
refusal from every handler — and because `driftDetect` reports `checked: false`
without a usable credential, nothing ever alarmed about it either. The operator
sees a connection that simply does not work, with no indication why.

`||` is the right operator here: an empty credential field means "not set".

## 0.6.2 — 2026-09-16

### Fixed — two ways a deploy could destroy configuration it did not own

- **`network-hierarchy` could erase the customer's entire hierarchy.** The read
  returned `[]` on failure, the handler computed what to preserve from that
  empty list, and then PUT a whole-list REPLACE — so a single 500 on the GET
  deleted every network the operator maintains by hand. The same run recorded
  the empty list as the rollback snapshot, destroying the way back. QRadar
  routes events by this hierarchy. The read now returns null when it failed, and
  deploy, rollback and drift each refuse rather than treat "unreadable" as
  "empty": rollback with no recorded snapshot writes nothing instead of PUTting
  `[]`, and drift reports `checked: false` instead of marking every network
  critically absent.

- **`qid-records` could overwrite an unrelated device type's record.** Identity
  is (log source type, name) — a QID record name is unique only within a device
  type — but the lookup filtered on name alone and took the first match, and the
  update body omits `log_source_type_id`, so the victim kept its own type and
  nothing showed what had happened. Deploying "Failed Login" for Linux rewrote
  the customer's Windows "Failed Login" record. QID records have no delete
  endpoint, so it is unrecoverable. The lookup now matches on both halves of the
  identity, re-confirms a recorded id still points at this device type, and
  refuses a name that belongs to another one — refuses rather than creates,
  because a duplicate would be permanent too.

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
Research-first exhaustiveness pass against the QRadar REST API (versions 20.0
and 27.0 endpoint docs). Of the candidate surfaces reviewed — custom
rules/building blocks, log source groups, saved searches (AQL), offense rules,
retention buckets, user roles/security profiles, forwarding
destinations/routing rules — only **log source groups** plus four genuinely
untapped **Ariel/AQL** surfaces and one **disaster-recovery** surface had a
real, round-trippable write API. Everything else is documented as excluded in
the README Coverage section, with the specific endpoint behavior cited.

- **Log Source Groups** — named folders in the log-source-management group
  hierarchy (`/config/event_sources/log_source_management/log_source_groups`).
  The parent group is declared by name and resolved to `parent_id` at deploy
  time (a worklist creates parents before children regardless of declaration
  order). The API supports create + read only — no update, no delete — so this
  type is append-only, matching the existing offense-closing-reasons pattern.
- **Ariel Lookups** (`/ariel/lookups`) — named key=value maps (plus a default
  value) used by AQL expressions to translate raw field values into readable
  labels. Name-keyed, full create/update/delete; the field type is immutable
  after creation, matching the reference-data element-type convention already
  used by Reference Sets/Maps.
- **Tagged Field Categories** (`/ariel/taggedfieldcategories`) — named UI
  groupings for Ariel tagged fields. Full create/update/delete, rename-safe by
  id (same shape as Domains/Custom Log Source Types).
- **Tagged Fields** (`/ariel/taggedfields`) — named IPFIX/NetFlow information
  elements (private enterprise number + element id) usable in AQL, classified
  into a category declared by name. Name, type, private enterprise number,
  element id and is-array are immutable once created (the update API only
  allows category + description); a drifted immutable field fails deploy with
  guidance to delete and recreate instead of attempting an unsupported change.
- **Flow VLANs** (`/ariel/flow_vlans`) — enterprise/customer VLAN id pairs used
  to disambiguate overlapping VLAN spaces in flow data (e.g. across MSSP
  tenants). The API has no name field and no update endpoint, so the
  (enterprise, customer) pair itself is the identity; a canvas-only "Label"
  field is never sent to QRadar. Changing either id is a natural delete of the
  old pair plus create of the new one via reconcile.
- **Disaster Recovery Ariel Copy Profiles**
  (`/disaster_recovery/ariel_copy_profiles`) — continuous event/flow
  replication from a managed host to a DR destination. QRadar allows one
  profile per host, so `host_id` (declared directly, matching the Bandwidth
  Manager convention) is the real identity rather than the canvas item. Excluded
  event/flow retention buckets are declared by name and resolved to ids via two
  new read-only lookups. Full create/update/delete.
- `lib/lookups.ts`: added `listLogSourceGroups`, `listTaggedFieldCategories`,
  `listEventRetentionBuckets` and `listFlowRetentionBuckets` (all read-only
  GETs, following the existing name→id lookup convention).
- Added a `group:` to every configuration type (existing and new) so the
  Configuration Canvas selector organizes the app's 24 types into named
  sections (Reference Data / Log Sources / Event & Flow Properties / Network &
  Topology / Access & Tenancy / Offenses / System / Ariel / AQL / Disaster
  Recovery) instead of one flat list.
- README: added a **Coverage** section listing every managed configuration
  type by group and every intentionally excluded QRadar surface with its
  specific endpoint citation and reason.

## 0.5.0 — 2026-07-26

### Added
- **Log Sources** — manage QRadar log sources (named event feeds). The log
  source type and protocol are declared by name and resolved to their numeric
  ids at deploy time, and each protocol parameter's id is filled from the chosen
  protocol type. Matched by name (rename-safe by id); created/updated and
  reconcile-deleted.
- **Custom Log Source Types** — manage custom DSMs (name + optional default
  protocol by name). Only custom types are managed; built-in types are protected
  and never modified or deleted.
- **Custom Event Properties** and **Flow Custom Properties** — a regex property
  (unique name) plus per-log-source-type extraction expressions, reconciled as a
  nested child set; the event and flow variants share one engine.
- **Calculated Event Properties** — a value computed from two operands
  (STATIC/PROPERTY) and an arithmetic operator.
- **Remote Networks** and **Remote Services** — named CIDR ranges (with an
  optional group). Staged writes are applied with a single INCREMENTAL deploy
  (single-flight tolerant).
- **Network Hierarchy** — grouped named CIDR objects applied as a whole-list
  staged replace that preserves the operator's existing objects and only
  replaces/removes objects this app owns, then an INCREMENTAL deploy.
- **Tenants** — named multi-tenancy boundaries with optional event/flow rate
  limits.
- **Resource Restrictions** — data-window / execution-time / record-limit caps
  for a tenant or role (target by name → id; updated via PUT). User targets are
  excluded.
- **Offense Closing Reasons** — short analyst-selectable close texts. Append-only
  (the API has no update or delete), so reasons are created if missing but never
  removed or renamed.
- **Bandwidth Manager** — store-and-forward traffic-shaping configurations (KB
  limit per managed host, or all hosts with host id -1). Matched by name
  (rename-safe by id); created/updated and reconcile-deleted. Filters are out of
  scope (they reference a configuration id and carry port-mask/partner semantics).
- **QID Records** — normalized event definitions (log source type + name + low
  level category + severity) with nested DSM event mappings; the log source type
  and category are declared by name and resolved to their ids. Append/update-only:
  the API has no delete for QID records or event mappings, so they are created and
  updated but never removed. Deploy matches app-created records by their stored id
  and uses targeted `filter=` queries (not full listings) to stay efficient
  against the large built-in QID set. Added a read-only low-level-category lookup
  to `lib/lookups.ts`.
- `lib/qradar.ts`: added `PUT` to the method union and a shared
  `deployStagedConfig` helper (POST `/staged_config/deploy_status`, INCREMENTAL,
  async + single-flight 409/1002 tolerant). New `lib/lookups.ts` (read-only
  name→id lookups for log source types, protocol types, tenants and user roles)
  and `lib/customProperties.ts` (shared regex-property + expressions engine).

## 0.4.0 — 2026-07-26

### Added
- **Reference Tables** configuration type — manage QRadar reference tables
  (named collections of `outer key -> column -> value` cells with typed columns)
  as code, with the full pipeline handler set. Tables are matched by name; their
  cells are reconciled to exactly the declared set (add/update, remove extra);
  typed columns (`key_name_types`) are applied at creation; the value element
  type is immutable; reconcile only deletes tables this app created.
- **Domains** configuration type — manage QRadar domains (named segmentation
  boundaries with a description) as code, with the full pipeline handler set.
  Domains are matched by the stored QRadar id first (rename-safe) and fall back
  to name; missing domains are created, descriptions updated when they drift, and
  reconcile only deletes domains this app created.

## 0.3.0 — 2026-07-26

### Added
- **Map of Sets** configuration type — manage QRadar map-of-sets (named
  collections where each key holds a *set* of values) as code, with the full
  pipeline handler set. Collections are matched by name; their `(key, value)`
  pairs are reconciled to exactly the declared set (add missing pairs, remove
  extra); the value element type is immutable; reconcile only deletes
  collections this app created.

## 0.2.0 — 2026-07-26

### Added
- **Reference Maps** configuration type — manage QRadar reference maps (named,
  typed `key=value` collections) as code, with the full pipeline handler set.
  Maps are matched by name; their entries are reconciled to exactly the declared
  set (add/update, remove extra); the element type is immutable; reconcile only
  deletes maps this app created.

## 0.1.0 — 2026-07-26

### Added
- Initial release. IBM QRadar REST API client (`lib/qradar.ts`) with `SEC`
  authorized-service-token auth, the required `Version` header, and the classic
  reference-data set operations (create / get / add value / delete value /
  delete set).
- **Reference Sets** configuration type — manage QRadar reference sets (named,
  typed value collections) as code, with the full pipeline handler set: validate,
  deploy, rollback, drift detection, health check and status. Sets are matched by
  name; their values are reconciled to exactly the declared list (add missing,
  remove extra); the element type is immutable, so a same-name set of a different
  type is not modified; reconcile only deletes sets this app created.
- Client UI — Overview, Setup Guide and Connections pages built on
  `@veltrixsecops/app-sdk/ui`; Connections uses the shared `<ConnectionsManager>`
  configured for the SEC-token credential and the `ibm-qradar` deploy target.
- Connection test (`handlers/testConnection.ts`) listing the reference-data sets.
