# Changelog

All notable changes to the Exabeam app are documented here. This project adheres to
[Semantic Versioning](https://semver.org/).

## 0.2.0 — 2026-12-02

### Changed — Overview and Setup Guide use the platform's shared pages

The Overview now shows this organization's setup progress, its pipeline at a
glance and the configuration types as links, instead of static text. The Setup
Guide lists every step on one page, links each step to the page where it is
done, uses the same words as the navigation, and ticks steps as they are
completed. Requires a platform released in 2026-12 or later.

## 0.1.1 — 2026-09-16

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

## 0.1.0 — 2026-08-05

### Added — initial release

First release of the Exabeam app, built research-first against the official Exabeam API reference
(`developers.exabeam.com`) and admin guides (`docs.exabeam.com`).

- **Correlation Rules** (`config-types/correlation-rules`) — real-time correlation (detection) rules:
  sequence(s) with an EQL query and trigger condition, severity, enablement, test mode, and optional
  suppression/delay/schedule configuration, via `/correlation-rules/v2/rules`
  (list / get / create / update / delete). Reconciled by rule name (this app's own identity key, since
  the API enforces no native name uniqueness); a canvas item's stable id is tracked across deploys so
  a rename updates the same live rule rather than creating a duplicate. Rules this app created on a
  prior deploy but no longer declares are deleted on reconcile.

Authentication is an Exabeam **API Key** (OAuth2 `client_credentials` grant against
`/auth/v1/token`), with the region (US West / US East / Singapore / Japan / EU / Australia / Canada /
Switzerland / South America / UK) as an app setting — there is no per-tenant id in Exabeam's API URLs,
so the connection's endpoint field is unused by this app and exists only to satisfy the platform's
deploy-target registration. The token client caches per Exabeam's own guidance (~4 hour tokens, capped
at ~6 requests/24h per key) rather than re-authenticating per request.

**This is an intentionally narrow release.** Research found Correlation Rules to be the *only*
configuration surface in the New-Scale platform's public API with a genuinely complete
create/read/update/delete lifecycle as of 2026-08. Analytics (UEBA) rules, case/incident management,
case queues/stages, detection grouping rules, context tables, watchlists, RBAC roles, log
sources/parsers, and automation playbooks were all investigated and found to be either read-only,
create-only with no delete/rollback path, or without any public REST surface at all. See **Coverage**
in `README.md` for the full, sourced breakdown of each.
