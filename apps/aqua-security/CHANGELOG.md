# Changelog

All notable changes to the Aqua Security app are documented here.

## 0.2.0 — 2026-12-02

### Changed — Overview and Setup Guide use the platform's shared pages

The Overview now shows this organization's setup progress, its pipeline at a
glance and the configuration types as links, instead of static text. The Setup
Guide lists every step on one page, links each step to the page where it is
done, uses the same words as the navigation, and ticks steps as they are
completed. Requires a platform released in 2026-12 or later.

## 0.1.2 — 2026-11-11

### Added — marketplace logo

The app now ships its brand logo (`assets/logo.svg`, declared as `branding.logo`), so the marketplace card shows it before the app is installed. No behaviour change.

## 0.1.1 — 2026-09-16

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

## 0.1.0 — 2026-08-05

Initial release — nine config types spanning image/host/function/Kubernetes
assurance policies, container/host runtime policies, firewall policies,
application scopes and Enforcer Group protection configuration, over the
Aqua CSP/Enterprise Console REST API. Endpoints were confirmed against the
official `terraform-provider-aquasec` Go client (`client/*.go`) — the exact
source files are recorded in `lib/aquasec.ts`'s module doc and in each config
type's `deploy.ts`/`_shared.ts` header comment, and summarized in the
README's Coverage section.

- **Image / Host / Function / Kubernetes Assurance Policies** — one shared
  endpoint family (`/api/v2/assurance_policy/<type>`), a curated ~30-field
  subset covering identity/scope, enforcement, CVE/CVSS gates,
  malware/sensitive-data, package/license allow-denylists, CIS benchmarks,
  required/forbidden labels and an Aqua scope expression.
- **Container / Host Runtime Policies** — one shared endpoint
  (`/api/v2/runtime_policies`, `type` body field), covering drift prevention,
  executable/registry/OS-user allow-denylists, malware scanning,
  file-integrity monitoring, reverse-shell/exec controls, port blocking and
  auditing.
- **Firewall Policies** — ICMP/metadata-service blocking plus inbound/outbound
  network rules (authored as JSON, this canvas schema's escape hatch for
  genuinely nested multi-field list data) over `/api/v2/firewall_policies`.
- **Application Scopes** — image-artifact, Kubernetes-workload and
  Kubernetes-infrastructure scoping expressions over
  `/api/v2/access_management/scopes`, referenced by name from every policy
  type above.
- **Enforcer Groups** — protection-control configuration (container/host/
  network/image protections, admission control, orchestrator targeting,
  allow-lists, scheduled scan) over `/api/v1/hostsbatch`. Configuration only —
  installer/token/host-registration is out of scope (see README).

Auth is a dedicated Aqua user (id/email + password) exchanged for a session
JWT via `POST /api/v1/login`, matching the official Terraform provider's own
token-auth flow. Targets the Aqua CSP/Enterprise Console (self-hosted or
single-tenant Aqua-hosted); Aqua SaaS's multi-region tenant-resolution auth
is a documented future addition, not required for this surface.
