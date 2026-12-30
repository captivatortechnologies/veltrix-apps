# Veltrix Community Apps

The official app repository for the [Veltrix Security-as-Code platform](https://github.com/captivatortechnologies/veltrix-community).

A **Veltrix app** packages everything needed to manage one security tool's configuration as code: pipeline handlers (validate → deploy → rollback → health-check → drift-detect → status), canvas templates, database migrations, lifecycle hooks, and optional UI pages. Apps in this repository are reviewed, packaged by CI, and installable from the Veltrix marketplace.

> The Veltrix platform runs two ways: a hosted SaaS, and a free, self-hostable open-source **Community Edition** ([veltrix-community](https://github.com/captivatortechnologies/veltrix-community), Apache-2.0). Apps in this repository install on either — entirely through the platform UI; release packages ship with server-side handlers precompiled to JavaScript so they load at runtime on both hosted and self-hosted instances.

## Available apps

The **[`apps/`](apps/) directory is the authoritative, always-current list** — browse it for every app, or consume the published marketplace catalog:

```
https://captivatortechnologies.github.io/veltrix-apps/catalog.json
```

Current coverage spans these categories (see [`apps/`](apps/) for the full, up-to-date set):

| Category | Apps |
|---|---|
| **SIEM** | Splunk Enterprise, Splunk Cloud, Microsoft Sentinel, Elastic Security, IBM QRadar, Google SecOps |
| **EDR** | CrowdStrike Falcon, Microsoft Defender for Endpoint, Microsoft Intune, SentinelOne, Carbon Black |
| **SOAR** | Cortex XSOAR, Splunk SOAR |
| **IAM** | Okta, Microsoft Entra ID, HashiCorp Vault, CyberArk, Cisco Duo, SailPoint |
| **Network** | Cloudflare, Palo Alto Panorama, FortiManager, Zscaler, Netskope, Proofpoint |
| **Cloud Security** | Wiz, Prisma Cloud |
| **Compliance / VM** | Tenable, Qualys, Rapid7, Snyk, Mimecast |

Don't see your tool? Open an app request in the issue tracker, or [build one yourself](#building-an-app).

### See how each app works

Every app ships a **[`DATAFLOW.md`](apps/crowdstrike-edr/DATAFLOW.md)** request-flow diagram — how a request routes through the platform, the app, and the vendor API to completion — rendered inline on GitHub. The **interactive versions are hosted together** at:

```
https://captivatortechnologies.github.io/veltrix-apps/dataflow/
```

Step through each app's Deploy, Drift, Rollback, and Test-connection flows, including the RBAC permission checks, the human approval gate, environment-scoped credentials, and the dev → staging → production promotion path.

## Installing an app

Apps are installed from the **Apps** page of your Veltrix instance — either directly from the marketplace catalog or by URL using a release asset from this repository:

```
https://github.com/captivatortechnologies/veltrix-apps/releases/download/<app-id>-v<version>/<app-id>.zip
```

The marketplace catalog consumed by Veltrix instances is published at:

```
https://captivatortechnologies.github.io/veltrix-apps/catalog.json
```

## Building an app

1. Copy [`_template/`](_template/) to `apps/<your-app-id>/` (lowercase, hyphens).
2. Edit `manifest.yaml` — your app's contract with the platform.
3. Implement the six pipeline handlers against [`@veltrixsecops/app-sdk`](https://www.npmjs.com/package/@veltrixsecops/app-sdk).
4. Validate locally:
   ```bash
   npm ci
   node scripts/validate-app.mjs apps/<your-app-id>
   ```
5. Develop live against your own tenant with the [Veltrix CLI](cli/)'s sandbox dev loop (`veltrix dev`) — see [CONTRIBUTING.md](CONTRIBUTING.md#develop-against-your-tenant-sandbox-dev-loop).
6. Open a pull request — see [CONTRIBUTING.md](CONTRIBUTING.md) for the full guide and review criteria.

## Local lifecycle checks

Run `npm run check:lifecycle` from the repository root to exercise the catalog with isolated inputs and simulated failures. Set `LIFECYCLE_RESULTS` to a JSON file path to save the detailed results.

Run `npm run check:endpoints -- api-review.json` to trace offline lifecycle requests and refresh public references. Node and tar must be on PATH. Set `API_SPEC_DIR` to select a cache directory. Add `--cached` to run with existing references only. For a local SonarQube API catalog, set `SONARQUBE_ENDPOINTS` to an output file during the sandbox check and keep it set for the endpoint check.

The command fails for missing configured references, deprecated operations and routes absent from an applicable reference. Unverified routes and internal APIs are listed separately. A match checks the HTTP method and path. The trace can end at the first failed request. Review version pins, optional branches, payloads and vendor permissions separately. After a successful review, copy the same report to `client/src/pages/sandboxes/api-review.json` in Main and Community.

For live checks, use clean local installations. Each command starts its own temporary loopback server, applies sample changes, checks vendor state, rolls back and stops the server. Use a fresh Keycloak distribution without custom providers or configuration.

| Command | Prerequisites | Optional JSON output |
| --- | --- | --- |
| `npm run check:keycloak-sandbox` | Set `KEYCLOAK_DIST` to an unpacked Keycloak 26 directory. Put Java 21 and keytool on PATH. | `KEYCLOAK_RESULTS` |
| `npm run check:elastic-sandbox` | Set `ELASTICSEARCH_DIST` to an unpacked official Windows Elasticsearch 9.6 ZIP directory. Set `KIBANA_DIST` to the matching unpacked Kibana directory to include Kibana cases. Jobs blocked by licensing are reported separately. | `ELASTICSEARCH_RESULTS` |
| `npm run check:teleport-sandbox` | Use Docker with Linux containers and OpenSSL. The test starts two disposable Teleport 18.11.13 clusters. | `TELEPORT_RESULTS` |
| `npm run check:sonarqube-sandbox` | Set `SONARQUBE_DIST` to a clean unpacked SonarQube Community Build directory. Tested with 26.12 and Java 21 on Windows. | `SONARQUBE_RESULTS` |
| `npm run check:queue-recovery` | Set `PG_BIN` to the PostgreSQL bin directory, `REDIS_BIN` and `VAULT_BIN` to executables, and both `VELTRIX_MAIN_DIR` and `VELTRIX_COMMUNITY_DIR` to prepared checkouts with generated Prisma clients. Set `QUEUE_CATALOG` to the lifecycle JSON for the complete simulated recovery run. | `QUEUE_RESULTS` |
| `npm run check:vault-sandbox` | Put Vault on PATH or set `VAULT_BIN` to its executable. | `VAULT_RESULTS` |

Set `VELTRIX_MAIN_DIR` and/or `VELTRIX_COMMUNITY_DIR` to platform checkout roots with server dependencies installed to run validation, status, health and drift through each edition's isolated runner. The test scripts call app handlers directly for writes and rollback. The sandbox runner stays read-only.

### Refresh the Assurance Center

Run `npm run build:assurance -- assurance.json lifecycle.json vault.json keycloak.json sonarqube.json elastic.json` with the actual paths to the reports above. The first file is the output. The second is the required offline report. Supply each vendor report once. Omitted vendors show as offline only. Keep original file timestamps when using older reports that predate the recorded time field.

Review the output and copy it to `client/src/pages/sandboxes/assurance.json` in each edition before building. The Sandboxes page links to this snapshot. It describes local test results at the time of the runs. Retesting an active workspace sandbox runs the synced read-only handlers without replacing the snapshot. The offline report must contain a complete, passing record for every current configuration. The generator rejects incomplete or duplicate catalog entries.

## Release model

- Every merge to `main` that changes an app triggers CI to validate, package, and publish it as an **immutable release** tagged `<app-id>-v<version>` with the ZIP and its SHA-256 checksum as assets.
- Shipping a new version of an app = bump `version` in its `manifest.yaml` (CI enforces this on PRs).
- The marketplace catalog (`catalog.json`) is regenerated on every release and served via GitHub Pages.

## Repository layout

```
apps/<app-id>/     # One directory per app (manifest.yaml + handlers + ...)
_template/         # Starting point for new apps
sdk/               # @veltrixsecops/app-sdk — the typed app contract
cli/               # @veltrixsecops/cli — validate, package, login, sandbox dev loop
scripts/           # Validation + catalog generation used by CI and locally
catalog/           # Generated marketplace catalog + hosted dataflow site (committed by CI)
.github/workflows/ # PR validation, release packaging, catalog + npm publishing
```

## License

[Apache-2.0](LICENSE). Individual apps may declare their own compatible license in their manifest.

The queue suite runs a real Vault policy deployment, drift check, health failure, automatic recovery and manual rollback through each edition’s BullMQ workers. The optional catalog run uses simulated writes and health failures with real PostgreSQL and Redis queues. Two queued drift sweeps check that each configuration opens an incident and clears it after repair. Only set `QUEUE_RESULTS` when building assurance data if both catalog runs completed. Queue checks never grant vendor coverage.
