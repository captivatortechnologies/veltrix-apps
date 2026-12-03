# Changelog

## 3.16.0 — 2026-12-02

### Page primitives

New `/ui` exports for laying out an app page without hand-rolled markup:
`PageHeader` (the page's `<h2>`, description and actions), `Section` (a titled
region), `DescriptionList` (label and value pairs), `CodeBlock` (preformatted
text with a copy button), `AppLink` (a link to one of the app's pages, a
platform route or an external site, without reloading the platform),
`StatusLine` (one announced line of status with an icon) and `Can` (renders its
children only for a user who holds a permission).

New `/hooks` export `useAsync(loader, deps)`: loading, error and data state with
`reload`, ignoring a response that arrives after a newer request or unmount.

These require a platform released in 2026-12 or later: an app that imports them
must be released after the platform.

### Connections

- A failed Remove keeps the table and reports the failure above it.
- Row buttons name the connection they act on.
- A test result is shown in full, with its details in a disclosure, and is
  announced when it arrives.
- The disabled "Integrate via OAuth" button is replaced by a visible note.
- Write controls follow the user's permissions: Edit and Remove need
  `credential:write`, Test and provider onboarding need `apps:write`. Without
  them the control is absent or disabled with a visible reason. When
  permissions cannot be read, controls stay available; the platform enforces
  the permission either way.

### Access Servers

New subpath `@veltrixsecops/app-sdk/access-servers` exporting
`AccessServersManager`, the Access Servers page the two Splunk apps each
carried a copy of. An app passes its id, name, server types and defaults.

### Housekeeping

- `ui/index.tsx` and `connections/index.tsx` are split into one module per
  component; the exports are unchanged.
- `AppClientModule.sidebarItems` is deprecated. The platform never read it.

## 3.15.0 — 2026-12-02

### Connections: the missing-environment case is explained

With no environment in the organization, the Add connection and connect
dialogs showed an empty picker and a disabled Save with no way forward.
`ConnectionsManager` now shows a notice that names the prerequisite and links
to the Environments page. The notice is exported from the connections module
as `EnvironmentRequiredNotice` (`subject` prop) for pages that build their own
form, such as Access Servers.

### Shared Overview and Setup Guide pages

New `/ui` exports `AppOverview` and `SetupGuide`. Both are rendered by the
platform, which knows the tenant's own state. `AppOverview` takes the app's
description as children and shows setup progress, the pipeline at a glance and
the configuration types as links. `SetupGuide` takes steps as data; a step can
link to the app page where it is carried out (`action.page`) and is ticked once
the tenant reaches the milestone it names (`completes`). The platform adds the
list of what the app manages from the manifest.

These require a platform released in 2026-12 or later: an app that imports them
must be released after the platform.

### Host contract test

`client/__tests__/host-contract.test.ts` pins every runtime export of `/hooks`
and `/client`. App bundles resolve those imports to the host runtime, so a new
export must be added to the host before it ships here.

## 3.14.0 — 2026-11-09

### One connect button per onboarding provider

An app may declare `connection.onboarding` as a list (one entry per provider:
an AWS account AND an Azure subscription for the same app). The manifest type
accepts both shapes. `ConnectionsManager` renders one connect button per
descriptor (new `onboardings` prop, else `/apps/enabled`'s
`connection.onboardings`, else the single `onboarding`) and names the provider
on `startOnboarding`. New client helpers: `fetchAppOnboardings`,
`onboardingsOf`.

### Onboarded connections become deploy targets

A connection created through onboarding used to be a credential only. The
manager now registers its component (hostname = the connection endpoint,
linked to the credential and environment) after a pending flow completes and
when the provider's redirect brings the page back, typed by the descriptor's
new `componentType` (falls back to the page's `componentType`). Manifest
descriptors also gain `capture.endpoint` and per-step scope setting names for
role assignments (`subscriptionSetting`, `resourceGroupSetting`,
`workspaceSetting`).

## 3.13.0 — 2026-11-09

### Pending (polled) connection onboarding

Some providers have no consent page that redirects back to the platform — an
AWS account is connected by creating an IAM role the platform runner can
assume. `startOnboarding` may now return a `pending` descriptor (`state`,
instructions, CLI commands, `openInNewTab`, poll interval, expiry) next to an
`authorizeUrl` that may be empty. `ConnectionsManager` handles it end to end:
it opens the hosted page in a new tab when there is one, shows the
`OnboardingPendingPanel` (instructions, copyable commands, live status) and
polls the new `completeOnboarding(appId, state)` helper through
`useOnboardingCompletion` until the platform verifies the step, then reloads
the list. Redirect-style providers are unchanged.

The connect dialog uses the manifest's new `connection.onboarding.description`
and labels the up-front inputs from the app's setting declarations
(`requiredSettingLabels` in the `/enabled` payload) instead of showing raw
keys. Manifest types gain the `oauth2-auth-code` and `aws-assume-role` params
(`roleName`, `managedPolicyArns`, `accountIdSetting`).

## 3.12.0 — 2026-11-09

### `platform.cloudIdentities` on the manifest

An app that needs the platform to hold a cloud identity on its behalf (a
platform worker assumes customer roles with it; first use: the cloud-governance
runner) declares the clouds in `manifest.platform.cloudIdentities`, e.g.
`['aws']`. While such an app is installed, the platform shows platform admins a
"Runner identity" setting for that cloud under Cloud Integrations › Settings;
without one, the setting does not exist. The app never receives the credential.

## 3.11.0 — 2026-11-08

### Optional `db` on pipeline handler contexts

`PipelineContext` (and so validate/deploy/rollback/healthCheck/driftDetect/
getStatus) and `OptionsProviderContext` gain an optional `db:
PlatformDatabaseClient`, the same app-scoped client hooks and routes already
receive. An app whose configuration types persist state in the app's own
tables (first use: cloud-governance) reads it when present and degrades
explicitly when the host has not injected it. Hosts that do not yet inject it
are unaffected.

## 3.10.0 — 2026-11-08

### `AppProvisioningContext` and `PlatformDatabaseClient.transaction`

Apps that provision cloud infrastructure get two host seams. `ctx.provisioning`
(on route and event contexts) exposes `assertAllowed`, `reserveNetwork`,
`lookupNetwork` and `releaseNetwork`, so an app never reaches billing or the
network allocator directly. `db.transaction(work)` runs app SQL atomically under
the app's own permissions; it is optional because older hosts lack it, so guard
on it and fail with 503 rather than run a lifecycle step non-atomically.

`AppEventContext` now carries `customerId`, `events` and `provisioning` so an
event hook can perform the same operations as a route.

### BYOL console: readiness gate and one-operation-at-a-time

The Plan modal calls `GET <apiBase>/:id/readiness` when it opens and disables
Apply with the returned reason when the app says no. A 404 means the app has no
gate. Deploy, Re-provision, Edit, Destroy and Delete are disabled while a run is
in flight; Stop and Restart are disabled until an app implements them.

## 3.9.1 — 2026-10-03

Bundled Connections and BYOL pages delegate platform API calls to the host's
typed capabilities. Standalone clients retain their fetch fallback. Generic
app fetch remains restricted to permitted routes.

## 3.9.0 — 2026-09-16

### `HealthCheckResult.score` — the scale is 0–100, and now says so

`score` carried no contract at all: just `score: number`. The catalog split
roughly in half between a percentage and a fraction, and the fraction half was
wrong in a way nothing in the type could reveal. The platform stores the value
verbatim on the deployment and the console renders it as `<score>%`,
colour-banded at 80 and 50 — so an app returning `passed / checks.length`
reported a perfectly healthy deployment as **1%, in red**.

The field now documents 0–100 and carries the expression to use:

```ts
score: checks.length ? Math.round((passed / checks.length) * 100) : 0
```

Forty-five apps have been rescaled to match.

### `DriftResult.checked` — say "I could not look"

`DriftResult` was `{ hasDrift, diffs }` and nothing else, so a handler whose
vendor exposes no way to read a resource back had exactly one thing it could
return: `hasDrift: false`.

That is a POSITIVE assurance, and the platform acts on it. Its drift detector
treats "no drift" as in sync and marks any outstanding drift record for that
component resolved, with `resolvedAction: 'drift_cleared'`. So a handler that
could not look was telling the platform it had looked and found nothing — and
real drift recorded by other means was cleared on the next scheduled run.

Set `checked: false` when you genuinely cannot determine drift. The platform
then records nothing and clears nothing, leaving the component's drift state
untouched. Omit the field when you did check: absent means checked, so every
existing handler keeps its current meaning.

If your handler's comment says it "always reports no drift to avoid false
positives", it wants this field.

Adopted across the catalog: 358 handlers in 36 apps returned a bare
`hasDrift: false` when they had no credential, when the client could not be
built, or when the vendor refused the read. Those now say `checked: false`, and
`veltrix validate` rejects the bare form so it cannot come back.

## 3.8.0 — 2026-09-16

Type and documentation corrections only — no runtime code changed. Both entries
describe platform behaviour that had already shipped and that this package was
still describing the old way. Nothing was removed from a type, so existing app
code continues to compile.

A minor rather than a patch because the contract these types describe changed
materially, and the notes are worth reading before the next app update.

### `AppRouteContext.resolveConnection` — `customerId` is no longer the tenant selector

The documentation said the call was "scoped to `customerId` (the tenant
boundary)", which invited an app to choose which tenant's connection it read.

The platform now takes the tenant from the **verified request context** and
ignores the value passed here. A value that disagrees with the request tenant is
logged and the call returns `null`, rather than being honoured silently, so a
genuine app bug stays visible instead of turning into a cross-tenant read.

The parameter is kept for backward compatibility — pass the tenant the route is
already serving. There is no supported way for an app to read another tenant's
credential.

### `PlatformDatabaseClient` now describes the scoped handle apps actually get

It claimed to be "the platform's Prisma client", with model delegates reachable
by name. It is a handle bound to the app and the current tenant:

- **Platform model delegates are absent** — not guarded, absent. `db.user`,
  `db.credential` and `db.$transaction` do not exist, so there is no handle
  through which to reach platform data. The one exception is a deprecated
  `db.appInstallation` shim pinned to this app and tenant, kept because every
  catalog app called it. Prefer `getInstallation()`.
- **`$queryRawUnsafe` and `$executeRawUnsafe` remain**, and every statement runs
  through an ownership check, with the app's own least-privilege Postgres role
  and a `search_path` pinned to the app's schema. "Unsafe" means what it means in
  Prisma: you are interpolating. Prefer the `query` / `execute` tagged templates
  in new code, which parameterise for you.
- **`resolveConnection` is present only when the manifest declares
  `credential:read`.** Without that declaration the platform does not attach it
  and the property is `undefined` at runtime, so check before calling.

The index signature is retained so existing app code still compiles, but anything
reached through it other than `appInstallation` is `undefined` at runtime. It
will be removed in the next major version.
