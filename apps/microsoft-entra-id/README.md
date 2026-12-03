# Microsoft Entra ID

Manage Entra configuration through Microsoft Graph and the Veltrix Configuration Canvas. The manifest declares 64 configuration types, covering Conditional Access, directory resources, tenant policies, applications, external identities, branding, and identity governance. Each type supplies validation, deployment, rollback, health, status, and drift handlers. See [manifest.yaml](manifest.yaml) for the current inventory and [IMPROVEMENT-PLAN.md](IMPROVEMENT-PLAN.md) for the prioritized roadmap.

**Coverage:** this is selected Entra configuration management, not complete Entra administration. The [feature coverage audit](FEATURE-COVERAGE.md) maps existing, partial, missing and integration-dependent functionality across Entra ID and the wider Entra family.

The app also supplies **40 confirmed administrative actions** and **31 read-only reports** on dedicated Operations and Reports pages.

The in-app **Setup Guide** walks through registration, consent, credentials, verification, first deployment, and troubleshooting. This README also provides setup instructions for operators working from the repository.

## Prerequisites

- A test Entra tenant and an administrator authorized to consent to the selected Microsoft Graph application permissions. Manual connections also require access to app registrations.
- Veltrix access to app settings, credentials, Connections, and the Configuration Canvas.
- Outbound HTTPS from the handler runtime to `login.microsoftonline.com` and `graph.microsoft.com`. No SSH or ZTNA connection is required.
- Appropriate feature licenses. Conditional Access requires Entra ID P1; risk-based policies require P2. Governance features have separate licensing requirements. See [Microsoft licensing requirements](https://learn.microsoft.com/en-us/entra/identity/conditional-access/overview#license-requirements).

The client uses Graph `v1.0`. Microsoft OAuth onboarding uses the platform identity broker; manual connections can use client secrets or certificate assertions. Microsoft cloud settings select allowlisted global, US Government, DoD, or China hosts. Individual feature availability still depends on the cloud. The connection endpoint cannot override these hosts. See [authentication and tenant targeting](AUTHENTICATION.md) for credential formats, broker requirements, and migration instructions.

## Connect using Microsoft OAuth

1. Open **Connections > Integrate with Microsoft (OAuth)**, name the connection, and select its environment.
2. Sign in on Microsoft's page with an active **Global Administrator** or **Privileged Role Administrator** account. Veltrix verifies the Microsoft OpenID Connect token and directory role, then sends you to consent in that same directory.
3. Review and approve the connector's permissions on Microsoft. Return to Veltrix and run **Test**. The connection's tenant and cloud are captured automatically; no customer client secret or installation-wide Tenant ID is required.
4. Select that connection's `entra-tenant` target in the canvas, or use it in Operations/Reports. Each connection retains its own directory binding. Existing manual tenant settings and saved connections remain available.

A platform administrator must complete the [connector setup](AUTHENTICATION.md#platform-connector-setup) once. If it is missing, the dialog reports that integration is unavailable and asks you to contact the platform administrator. The connector registration determines the actual permission grant shown by Microsoft; adding a capability can require additional permissions and renewed consent. Test verifies organization/read access, not every write or license.

OAuth authorizes Graph access for background administration; OpenID Connect verifies the connecting administrator. This connection flow does not change Veltrix account sign-in or enable delegated-only Graph features. The platform retains its central connector credential encrypted; customer connections carry no secret.

## Register and authorize a manual application

1. In the [Entra admin center](https://entra.microsoft.com), find **App registrations**, select **New registration**, and choose accounts in this organizational directory only. This server-to-server flow needs no redirect URI.
2. Copy **Application (client) ID** and **Directory (tenant) ID** from Overview.
3. Under **API permissions > Add a permission > Microsoft Graph > Application permissions**, add only the permissions for the features you will use. Delegated permissions do not authorize this app's client-credentials flow.
4. Have an authorized administrator grant consent for the intended tenant. Confirm the permissions show as granted.
5. Under **Certificates & secrets**, create a client secret. Copy its **Value** immediately, not its Secret ID. Record its expiry and a rotation owner.

### Select permissions by feature

Start with `Organization.Read.All` for the current connection test. For Conditional Access authoring, add `Policy.Read.All` and `Policy.ReadWrite.ConditionalAccess`; add `Group.Read.All`, `User.Read.All`, `RoleManagement.Read.Directory`, and `Application.Read.All` only for the group, user, role, and application references you use. Group management needs `Group.ReadWrite.All` instead of group read alone.

The in-app guide and the generated table below use the same registry for all 64 types. Optional reference permissions apply only to fields and assignment operations you use; some write permissions also authorize reads. Select the combination appropriate to each operation: consult the [Graph permission reference](https://learn.microsoft.com/en-us/graph/permissions-reference) and each endpoint's Application permission requirements for your selected operations, related resources, and pickers. Do not grant all profiles or broad directory write access merely to pass Test. [Conditional Access creation requirements](https://learn.microsoft.com/en-us/graph/api/conditionalaccessroot-post-policies?view=graph-rest-1.0) document its permission combination.

**Terms of Use is a current capability limitation.** The manifest exposes agreement management, but its deploy handler first lists agreements. Microsoft documents that [listing agreements](https://learn.microsoft.com/en-us/graph/api/termsofusecontainer-list-agreements?view=graph-rest-1.0) does not support application permissions. This flow therefore cannot complete agreement management, and the picker can fail. Manage agreements in Entra and supply an existing agreement ID in Conditional Access grant controls. Additional application permissions do not fix the unsupported listing.

## Configure Veltrix

| Location | Field | Value |
| --- | --- | --- |
| App settings | Tenant ID (`tenant_id`) | Directory (tenant) ID; a verified domain is also accepted by the client |
| Credential | Username / Application (client) ID | Application ID, not the app registration object ID |
| Credential | Password / Client secret | Client secret **Value**, not Secret ID |
| Connections | Endpoint, if requested | `https://graph.microsoft.com` (informational) |
| App settings | Request Timeout (`request_timeout_seconds`) | Default 30 seconds per request |

Tenant ID is the installation fallback. **Per-connection tenant overrides** (`connection_tenants`) binds a credential ID to its own `tenantId` and optional `cloud`; an unmapped credential retains the fallback. Invalid mappings fail closed. Keep credentials and targets aligned with their effective tenant.

1. Save a connection on **Connections** and attach the credential. The shared connection manager registers an `entra-tenant` deployment target.
2. Choose **Test**. Confirm the displayed tenant name, tenant ID, and client ID.
3. Set **Configuration types to test** (`readiness_features`) to comma-separated IDs, such as `groups,conditional-access-policies`, then run Test for additional read-only feature probes. Open the relevant pickers and validate a test configuration.

**What Test proves:** the handler acquires a token and reads `/organization?$select=id,displayName`. Test verifies the returned organization identity and any selected feature read endpoints. It reports denied and unsupported features separately. It does not verify write access, conditional picker permissions, licensing, or full deployment readiness.

Scoped readiness probes need explicit targets. For example, set `readiness_features` to `application-federated-credentials` and `readiness_targets` to `{"application-federated-credentials":{"parentId":"APPLICATION-OBJECT-GUID"}}`. Existing-object probes also require `resourceId` when prompted. These settings contain IDs, never secrets.

## Operations and reports

Open **Operations**, select the saved connection, select an action, and enter its target IDs and parameters. The page shows the required Graph application permission. Grant the corresponding Veltrix resource write/delete permission separately; without it the page shows a read-only notice instead of the Run button. Before anything is sent, a confirmation dialog names the action, its target, the connection and the consequence. Permanently deleting a directory object also asks for the object ID to be typed a second time, because nothing can restore it. These are immediate administrative actions: configuration rollback does not undo invitations, risk remediation, session revocation, provisioning execution or permanent deletion. Inspect the target tenant before confirming.

Open **Reports** and select the same connection to inspect users/devices, licenses, domain DNS proof, deleted objects, sign-in/audit/provisioning logs, user risk, governance requests and provisioning status. Scoped reports require explicit resource IDs. Audit windows default to 24 hours and cannot exceed 90 days. Reports show at most 200 records, 25 to a page, with an explicit truncation notice; they are not a complete export. Nested values are summarized in the table, and each row's Details view shows the whole record. Permission failures remain errors. Submitted requests can finish asynchronously; inspect their request/job state before retrying.

For domain onboarding, add the domain, read its DNS verification records, publish the proof in your DNS provider, then verify. For provisioning, read available templates, create a job, inspect its schema, apply reviewed mappings, then start. Provisioning credentials and agent installation require separate supported integration. For catalog onboarding, the app also needs permissions on the underlying group, application or SharePoint resource.

## Author the new configuration types

The added canvas types use a typed resource boundary with an allowlisted **Managed properties** JSON object. Set the parent ID for nested resources and the resource ID for existing users, devices, applications, synchronization jobs and tenant settings. The canvas provides the supported field list and a sample. Profile types update existing objects; they do not create accounts or devices.

Only specified fields are compared and updated. Nested objects preserve unspecified siblings; explicit arrays replace their managed collection. Removing an item does not delete a resource. Use an explicit operation where provided. Creating an app-role assignment or access-package role scope is immutable: replace it through a separate new assignment and explicit revocation. Provisioning schema PUT replaces the declared schema collections, so export and review mappings first.

License types manage **direct** assignments. Supply explicit SKU IDs and disabled service plans from the license reports. User assignments inherited from groups remain unchanged. An explicit empty list revokes direct assignments. Group licensing and dynamic membership propagate asynchronously; a successful request does not prove every member was processed. Custom attribute allowed values cannot be deleted by Graph: creation rollback deactivates them and reports the retained object.

## Make the first deployment

1. Select the intended `entra-tenant` target explicitly in the Configuration Canvas.
2. Deploy prerequisites before dependants: groups, named locations, and custom strengths before Conditional Access policies; catalogs before access packages and assignment policies.
3. Use picker-selected IDs where possible. Display names need not be unique. Cloud-app targets store application IDs (`appId`); service-principal references store directory object IDs (`id`).
4. For Conditional Access, choose a pilot group and explicit applications, retain `report-only`, and select tested emergency-access exclusions. Targeting defaults are intentionally blank.
5. Run validation, review warnings, and deploy. Check the resulting objects in Entra, then run health and drift checks. Health reports endpoint reachability separately from managed-field comparison using the per-type drift handler. Missing, changed, unreadable, ambiguous, and incomplete resources cannot produce a fully verified healthy result. Without desired resources, the result is connectivity only.
6. Inspect report-only sign-in results in Entra before deliberately selecting Enabled. Review Security Defaults compatibility before changing either control.

Report-only is a default, not a forced deployment mode: an explicitly enabled policy is enforced on deployment. Tenant-wide enabled policies require the canvas enforcement acknowledgement; deploy checks that Security Defaults is readable and disabled before writing. Validation reports effective state, targeting, and exclusions for review. A configured exclusion does not prove emergency access works.

Review rollback limits before production changes. The external identity-provider handler cannot restore a prior write-only secret; created custom attribute sets cannot be deleted. These unresolved remnants cause rollback to report failure rather than full restoration. Restore PATCH 404 is a failure; deleting an already absent newly created resource remains idempotent. Agreement operations are gated as unsupported. Keep an independent recovery procedure for irreversible or write-only changes.

## Troubleshooting

| Symptom | Next action |
| --- | --- |
| Missing usable credential | Check Tenant ID, credential username, and secret value are all present. |
| Token failure / status 0 | Read the returned message. Check tenant/client pairing, secret expiry, Value versus Secret ID, DNS, and outbound HTTPS. Status 0 also represents token acquisition errors. |
| Graph 401 or 403 | Check Application permissions and consent for the failing endpoint. `/organization` needs `Organization.Read.All`; a later feature can require additional permissions. Confirm licensing and app-only API support. |
| Test passes but picker or deploy fails | Check the specific resource permissions and referenced objects. Test checks only organization access. |
| Empty picker or unresolved name | Confirm tenant, search text, read permissions, and resource existence. Prefer IDs over ambiguous names. Terms of Use listing is unsupported with this flow. |
| Deploy target unavailable | Save the connection, verify its `entra-tenant` target and credential, and select the target in the canvas. |
| HTTP 429 / timeout | Reduce concurrent work. The client retries 429 once, waiting at most 20 seconds. Check live state before retrying a partial deployment. Adjust the per-request timeout after checking connectivity. |

To rotate credentials, create a replacement secret, update the saved credential, test organization access and a selected feature, then remove the old secret. Store secrets in the credential vault and omit them from logs, screenshots, and canvas fields.

## Development checks

From the repository root, with dependencies already installed:

```powershell
node scripts/validate-app.mjs apps/microsoft-entra-id
node scripts/test-apps.mjs microsoft-entra-id
npm --prefix apps/microsoft-entra-id run typecheck
node scripts/handler-coverage.mjs microsoft-entra-id
npm --prefix apps/microsoft-entra-id run check:client
npm --prefix apps/microsoft-entra-id run check:capabilities
```

The main TypeScript configuration includes the client. Run `check:client` to bundle and exercise the six setup tabs and overview, and `check:capabilities` to detect documentation drift. The default CI TypeScript check includes client pages. Tests use fake HTTP responses; validate real permissions and licensing in a sandbox tenant before release. Follow [CONTRIBUTING.md](../../CONTRIBUTING.md), keep manifest/package versions aligned, and update [CHANGELOG.md](CHANGELOG.md) with every release.

## Configuration type permission reference

This table is generated from [the capability registry](lib/capabilities.ts). Read and write columns list application permission profiles, with additional reference/assignment permissions conditional on the fields used. Grant only the operations required. Microsoft licensing is independent of consent; each registry entry links to licensing guidance. Terms of Use agreement management remains unavailable under app-only authentication.

<!-- capabilities:start -->
| Configuration type | Read | Write | Optional references and assignments | Rollback / support |
| --- | --- | --- | --- | --- |
| conditional-access-policies | Policy.Read.All | Policy.ReadWrite.ConditionalAccess | Application.Read.All; Group.Read.All; Policy.Read.All; RoleManagement.Read.Directory; User.Read.All | Managed fields only; see deployment review |
| named-locations | Policy.Read.All | Policy.ReadWrite.ConditionalAccess | None | Managed fields only; see deployment review |
| groups | Group.Read.All | Group.ReadWrite.All | Application.Read.All; Device.Read.All; Group.Read.All; User.Read.All | Managed fields only; see deployment review |
| administrative-units | AdministrativeUnit.Read.All | AdministrativeUnit.ReadWrite.All | Device.Read.All; Group.Read.All; User.Read.All | Managed fields only; see deployment review |
| authentication-strength-policies | Policy.Read.All | Policy.ReadWrite.ConditionalAccess | None | Managed fields only; see deployment review |
| token-lifetime-policies | Policy.Read.All | Policy.ReadWrite.ApplicationConfiguration | Application.Read.All; application/service-principal assignments: Application.ReadWrite.All | Managed fields only; see deployment review |
| claims-mapping-policies | Policy.Read.All | Policy.ReadWrite.ApplicationConfiguration | Application.Read.All; application/service-principal assignments: Application.ReadWrite.All | Managed fields only; see deployment review |
| directory-role-definitions | RoleManagement.Read.Directory | RoleManagement.ReadWrite.Directory | None | Managed fields only; see deployment review |
| authentication-context-class-references | Policy.Read.All | Policy.ReadWrite.ConditionalAccess | None | Managed fields only; see deployment review |
| authorization-policy | Policy.Read.All | Policy.ReadWrite.Authorization | Policy.Read.PermissionGrant | Managed fields only; see deployment review |
| identity-security-defaults | Policy.Read.All | Policy.ReadWrite.SecurityDefaults | None | Managed fields only; see deployment review |
| token-issuance-policies | Policy.Read.All | Policy.ReadWrite.ApplicationConfiguration | Application.Read.All; application/service-principal assignments: Application.ReadWrite.All | Managed fields only; see deployment review |
| home-realm-discovery-policies | Policy.Read.All | Policy.ReadWrite.ApplicationConfiguration | Application.Read.All; application/service-principal assignments: Application.ReadWrite.All | Managed fields only; see deployment review |
| activity-based-timeout-policies | Policy.Read.All | Policy.ReadWrite.ApplicationConfiguration | None | Managed fields only; see deployment review |
| admin-consent-request-policy | Policy.Read.All | Policy.ReadWrite.ConsentRequest | None | Managed fields only; see deployment review |
| app-management-policies | Policy.Read.All | Policy.ReadWrite.ApplicationConfiguration | Application.Read.All; application/service-principal assignments: Application.ReadWrite.All | Managed fields only; see deployment review |
| authentication-methods-policy | Policy.Read.AuthenticationMethod | Policy.ReadWrite.AuthenticationMethod | None | Managed fields only; see deployment review |
| cross-tenant-access-partners | Policy.Read.All | Policy.ReadWrite.CrossTenantAccess | None | Managed fields only; see deployment review |
| permission-grant-policies | Policy.Read.PermissionGrant | Policy.ReadWrite.PermissionGrant | None | Managed fields only; see deployment review |
| feature-rollout-policies | Policy.Read.All | Policy.ReadWrite.FeatureRollout | Group.Read.All | Managed fields only; see deployment review |
| group-settings | Directory.Read.All | Directory.ReadWrite.All | Directory.Read.All | Managed fields only; see deployment review |
| custom-security-attribute-sets | CustomSecAttributeDefinition.Read.All | CustomSecAttributeDefinition.ReadWrite.All | None | Created attribute sets cannot be deleted. |
| custom-security-attribute-definitions | CustomSecAttributeDefinition.Read.All | CustomSecAttributeDefinition.ReadWrite.All | None | Created definitions are deprecated, not deleted. Immutable schema changes cannot be reversed. |
| entitlement-access-package-catalogs | EntitlementManagement.Read.All | EntitlementManagement.ReadWrite.All | None | Managed fields only; see deployment review |
| authentication-flows-policy | Policy.Read.All | Policy.ReadWrite.AuthenticationFlows | None | Managed fields only; see deployment review |
| external-identity-providers | IdentityProvider.Read.All | IdentityProvider.ReadWrite.All | None | Prior write-only client secrets cannot be recovered. |
| oauth2-permission-grants | Directory.Read.All | DelegatedPermissionGrant.ReadWrite.All | Application.Read.All; User.Read.All | Managed fields only; see deployment review |
| user-flow-attributes | IdentityUserFlow.Read.All | IdentityUserFlow.ReadWrite.All | None | Managed fields only; see deployment review |
| b2x-user-flows | IdentityUserFlow.Read.All | IdentityUserFlow.ReadWrite.All | IdentityProvider.Read.All; IdentityUserFlow.Read.All | User flow creation properties cannot be updated in place. |
| entitlement-connected-organizations | EntitlementManagement.Read.All | EntitlementManagement.ReadWrite.All | None | Managed fields only; see deployment review |
| entitlement-access-packages | EntitlementManagement.Read.All | EntitlementManagement.ReadWrite.All | EntitlementManagement.Read.All | Managed fields only; see deployment review |
| entitlement-assignment-policies | EntitlementManagement.Read.All | EntitlementManagement.ReadWrite.All | Application.Read.All; EntitlementManagement.Read.All; Group.Read.All; User.Read.All | Managed fields only; see deployment review |
| access-review-definitions | AccessReview.Read.All | AccessReview.ReadWrite.All | Application.Read.All; EntitlementManagement.Read.All; Group.Read.All; RoleManagement.Read.Directory; User.Read.All | Managed fields only; see deployment review |
| lifecycle-workflows | LifecycleWorkflows.Read.All | LifecycleWorkflows.ReadWrite.All | LifecycleWorkflows.Read.All | Managed fields only; see deployment review |
| organizational-branding | Organization.Read.All, OrganizationalBranding.Read.All | OrganizationalBranding.ReadWrite.All | None | Managed fields only; see deployment review |
| pim-role-management-policies | RoleManagementPolicy.Read.Directory | RoleManagementPolicy.ReadWrite.Directory | RoleManagement.Read.Directory | Managed fields only; see deployment review |
| directory-role-assignments | RoleManagement.Read.Directory | RoleManagement.ReadWrite.Directory | AdministrativeUnit.Read.All; Application.Read.All; Group.Read.All; RoleManagement.Read.Directory; User.Read.All | Managed fields only; see deployment review |
| pim-role-eligibility | RoleEligibilitySchedule.Read.Directory | RoleEligibilitySchedule.ReadWrite.Directory | AdministrativeUnit.Read.All; Application.Read.All; Group.Read.All; RoleManagement.Read.Directory; User.Read.All | Reversal submits an asynchronous PIM request; verify the resulting schedule. |
| applications | Application.Read.All | Application.ReadWrite.All | Application.Read.All; User.Read.All | Managed fields only; see deployment review |
| service-principals | Application.Read.All | Application.ReadWrite.All | Application.Read.All; User.Read.All | Managed fields only; see deployment review |
| terms-of-use-agreements | Unsupported | Unsupported | None | Graph agreement listing does not support application permissions. Manage agreements in Entra and reference existing agreement IDs in Conditional Access. |
| cross-tenant-access-default | Policy.Read.All | Policy.ReadWrite.CrossTenantAccess | None | Managed fields only; see deployment review |
| directory-user-profiles | User.Read.All | User.ReadWrite.All, User.EnableDisableAccount.All | None | Manages existing objects only. No account or device creation/deletion is performed. |
| directory-device-profiles | Device.Read.All | Device.ReadWrite.All | None | Manages existing objects only. No account or device creation/deletion is performed. |
| domain-federation-configurations | Domain.Read.All | Domain.ReadWrite.All | None | Removing a canvas item does not delete the remote resource. Revoke resources through explicit operations. |
| application-federated-credentials | Application.Read.All | Application.ReadWrite.All | None | Removing a canvas item does not delete the remote resource. Revoke resources through explicit operations. |
| service-principal-app-role-assignments | Application.Read.All | AppRoleAssignment.ReadWrite.All, Application.Read.All | None | Removing a canvas item does not delete the remote resource. Revoke resources through explicit operations. |
| user-custom-security-attributes | CustomSecAttributeAssignment.Read.All | CustomSecAttributeAssignment.ReadWrite.All | None | Manages existing objects only. No account or device creation/deletion is performed. |
| service-principal-custom-security-attributes | CustomSecAttributeAssignment.Read.All | CustomSecAttributeAssignment.ReadWrite.All | None | Manages existing objects only. No account or device creation/deletion is performed. |
| lifecycle-custom-task-extensions | LifecycleWorkflows.Read.All | LifecycleWorkflows.ReadWrite.All | None | Removing a canvas item does not delete the remote resource. Revoke resources through explicit operations. |
| provisioning-job-schemas | Synchronization.Read.All | Synchronization.ReadWrite.All | None | Manages existing objects only. No account or device creation/deletion is performed. |
| application-api-settings | Application.Read.All | Application.ReadWrite.All | None | Manages existing objects only. No account or device creation/deletion is performed. |
| enterprise-application-sso | Application.Read.All | Application.ReadWrite.All | None | Manages existing objects only. No account or device creation/deletion is performed. |
| authentication-registration-policy | Policy.Read.AuthenticationMethod | Policy.ReadWrite.AuthenticationMethod | None | Manages existing objects only. No account or device creation/deletion is performed. |
| on-premises-synchronization | OnPremDirectorySynchronization.Read.All | OnPremDirectorySynchronization.ReadWrite.All | None | Manages existing objects only. No account or device creation/deletion is performed. |
| cross-tenant-identity-synchronization | Policy.Read.All | Policy.ReadWrite.CrossTenantAccess | None | Manages existing objects only. No account or device creation/deletion is performed. |
| dynamic-security-groups | Group.Read.All | Group.ReadWrite.All | None | Removing a canvas item does not delete the remote resource. Revoke resources through explicit operations. |
| microsoft365-groups | Group.Read.All | Group.ReadWrite.All | None | Removing a canvas item does not delete the remote resource. Revoke resources through explicit operations. |
| role-assignable-groups | Group.Read.All | Group.ReadWrite.All, RoleManagement.ReadWrite.Directory | None | Removing a canvas item does not delete the remote resource. Revoke resources through explicit operations. |
| custom-security-attribute-allowed-values | CustomSecAttributeDefinition.Read.All | CustomSecAttributeDefinition.ReadWrite.All | None | Created allowed values cannot be deleted; rollback deactivates them and reports the remaining object. |
| multitenant-organization-settings | MultiTenantOrganization.Read.All | MultiTenantOrganization.ReadWrite.All | None | Manages existing objects only. No account or device creation/deletion is performed. |
| entitlement-resource-role-scopes | EntitlementManagement.Read.All | EntitlementManagement.ReadWrite.All | None | Removing a canvas item does not delete the remote resource. Revoke resources through explicit operations. |
| user-license-assignments | LicenseAssignment.Read.All, User.Read.All | LicenseAssignment.ReadWrite.All | None | Changes reconcile direct assignments; inherited user licenses are preserved. Propagation is asynchronous. |
| group-license-assignments | LicenseAssignment.Read.All, Group.Read.All | LicenseAssignment.ReadWrite.All | None | Changes reconcile direct assignments; inherited user licenses are preserved. Propagation is asynchronous. |
<!-- capabilities:end -->
