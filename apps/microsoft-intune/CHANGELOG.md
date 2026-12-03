# Changelog

All notable changes to the Microsoft Intune app are documented here. This
project adheres to [Semantic Versioning](https://semver.org/).

## 1.7.0 — 2026-12-02

### Changed — Overview and Setup Guide use the platform's shared pages

The Overview now shows this organization's setup progress, its pipeline at a
glance and the configuration types as links, instead of static text. The Setup
Guide lists every step on one page, links each step to the page where it is
done, uses the same words as the navigation, and ticks steps as they are
completed. Requires a platform released in 2026-12 or later.

### Fixed — a connection now registers its deploy target

Saving a connection did not register the `intune-tenant` target the configuration types
deploy to, so a deployment stayed blocked with no way to fix it from the app.
The Connections page now registers it.

## 1.6.1 — 2026-09-16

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

## 1.6.0 — 2026-08-05

### Added
- **Windows Updates** — `intune-driver-update-profiles`
  (`windowsDriverUpdateProfile`, beta) — manual or automatic driver-update
  approval with a deployment deferral window, and assignments. The last gap in
  Intune's four Windows-update-management surfaces (rings / feature / quality /
  driver profiles are now all covered).

### Verified
- Research-first exhaustiveness pass against the Microsoft Graph
  `deviceManagement` + `deviceAppManagement` surface (v1.0 and beta). See the
  README **Coverage** section for the full managed/excluded breakdown,
  including sourced reasons for what stays out of scope: Intune custom RBAC
  (`roleDefinition`/`roleAssignment` — a large, versioned `resourceActions`
  permission-string catalog, same "opaque schema" rationale already applied to
  AV/EDR/firewall), device-targeted app configuration
  (`managedDeviceMobileAppConfiguration` — per-platform opaque payload: base64
  XML on iOS, a dynamic Play Store schema on Android), notification message
  templates (clean schema on its own, but only useful wired into
  `intune-compliance-policies`' non-compliance actions — deferred as follow-up
  scope rather than touching an already-shipped type in this pass), and
  Terms and Conditions (Microsoft has retired this Intune feature — no current
  Graph reference page).
- No changes to existing config types — this release only adds the driver
  update profiles type and documents Coverage.

## 1.5.0 — 2026-07-28

### Added
- **Scripts & Remediations** — `intune-device-remediations` (deviceHealthScript —
  detection + remediation script pair with a run schedule) and
  `intune-platform-scripts` (deviceManagementScript — Windows PowerShell scripts).
- **Governance** — `intune-scope-tags` (roleScopeTag RBAC scoping labels).
- **App Protection** — `intune-app-config-policies` (targetedManagedAppConfiguration —
  custom key/value settings for managed apps, with targeted apps + assignments).

### Notes
- Deferred as lower-drift / heavier-schema future adds: device configuration
  profile subtypes (settings-catalog import already covers the modern path),
  enrollment configurations/ESP, Autopilot deployment profiles, and ADMX
  administrative templates.

## 1.4.0 — 2026-07-28

### Added
- **App Protection (MAM)** — `intune-app-protection-ios` and
  `intune-app-protection-android` (group *App Protection*): PIN, data-transfer /
  clipboard controls, encryption, offline-wipe, with targeted apps + assignments.
- **Windows Feature / Quality update profiles** (group *Windows Updates*) —
  `intune-feature-update-profiles` (target feature version + gradual rollout) and
  `intune-quality-update-profiles` (expedited quality updates).
- Shared `lib/targetApps.ts` — the Graph `targetApps`-action payload builder
  (iOS bundleId / Android packageId identifiers, app group types), unit-tested and
  reused by both MAM types.

## 1.3.0 — 2026-07-28

### Added
- **Three new configuration types**, grouped in the sidebar by area:
  - **Device Compliance Policies** (group *Compliance*) — per-platform (Windows/iOS/
    macOS/Android) via Graph v1.0 `deviceCompliancePolicies`, incl. the required
    non-compliance scheduled actions.
  - **Windows Update Rings** (group *Windows Updates*) — `windowsUpdateForBusiness`
    deferral/deadline/active-hours/delivery-optimization.
  - **Assignment Filters** (group *Assignments*) — `deviceAndAppManagementAssignmentFilter`
    device/app targeting rules.
- Shared `lib/assignments.ts` — the Graph `assign`-action payload builder
  (include/exclude groups, all-devices/all-users, assignment filters), unit-tested
  and reused by every structured policy type.
- Existing ASR Rules + Endpoint Security Policy types assigned to an *Endpoint
  Security* sidebar group.

## 1.2.0 — 2026-07-22

### Added
- **Drift attribution — "who changed it + when".** When drift is detected on a
  managed Intune policy (ASR rule policies and imported endpoint-security
  policies), each reported difference is now annotated with the person who made
  the last manual change and when, resolved from the **Intune audit events**
  (Microsoft Graph `deviceManagement/auditEvents`). The platform stores the
  `actor` on each diff and the drift view renders it, so a drift alert answers
  *who* and *when*, not just *what*.
  - Attribution queries the audit events per drifted policy, correlated to the
    object by its Graph resource id
    (`resources/any(r:r/resourceId eq '<id>')`), or by name
    (`resources/any(r:r/displayName eq '<name>')`) as a best-effort fallback for
    a deleted policy with no live id. Results are also correlated to the target
    client-side, and a broad time-window query is used as a fallback if a tenant
    rejects the resource filter — so an unrelated object's change is never
    mis-attributed.
  - It picks the most recent **human** actor (one carrying a
    `userPrincipalName`; application/service actors are excluded), preferring
    change-type events (Create / Patch / Update / Delete / …) and falling back to
    the most recent human event otherwise.
  - Veltrix's own deploys run app-only (OAuth2 client credentials) under the app
    registration identity, so they carry an application actor with no
    `userPrincipalName` and are dropped by the human-only filter; the connection
    Client ID (appId) is additionally excluded so the attribution reflects the
    *manual* change rather than our deploy.
  - **Strictly best-effort:** attribution never throws and never fails a drift
    check — on any error, an empty log, or no usable event, the diff is reported
    without an actor. Only policies that actually drifted are queried (one audit
    query per drifted policy). Reading audit events uses the app's existing
    `DeviceManagementConfiguration` Graph permission.

## 1.1.0

### Added
- Endpoint Security Policy (Import) config type — manage Defender endpoint
  security policies (Antivirus / Firewall / EDR / Disk encryption / Account
  protection) as code by importing an exported settings-catalog policy JSON.

## 1.0.0

### Added
- Initial release: manage Defender Attack Surface Reduction (ASR) rule policies
  as code via the Microsoft Graph beta settings catalog, with validation, drift
  detection and rollback through the Security-as-Code pipeline.
