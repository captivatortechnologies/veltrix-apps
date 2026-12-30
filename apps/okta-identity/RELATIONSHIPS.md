# Okta relationship and access controls

## Review a deployment

1. Open the app overview and expand **Relationships & impact**. Choose the target environment.
2. Choose **Discover** to read the connected Okta org. The list shows matches against saved configuration keys or captured deployment IDs. Use **Review import** where supported. Saving creates a draft. Check the live object again before approval. Object renames between discovery and first deployment may change matching.
3. Use **@** or **/** in a supported object field. A live result stores the Okta ID. A configuration result stores `canvas:<uuid>`. These references follow the same configuration across environments. Each prerequisite must have a single recorded ID in the selected environment for validation and deployment. Deploy the parent before validating a new child. Multi-object parents require choosing a specific live ID.
4. Open **Deployment plan**. Check the ordered list of prerequisites, affected configurations and target. Select the checkbox only after independent review. The button submits approved changes sequentially using the ordinary pipeline. Closing the panel stops subsequent submissions. A failed or timed-out step stops the sequence. Check the pipeline before retrying.
5. Roll back dependent configurations before their prerequisites. A first direct assignment or scope grant can be undone only with an intact creation record. Existing links are preserved. Direct assignment rollback refuses inherited access and assignments replaced since deployment.

## Limits

- Only known saved links are included. Manually pasted IDs, external changes, active rules created outside Veltrix and IDs embedded in custom JSON may require manual inspection. A zero block count does not imply that validation, approval, vendor permissions or licensing checks passed.
- Discovery is limited to ten vendor pages and indicates partial results. It requires the app, configuration and credential permissions and a single connected org in the selected environment. Device and API token views show metadata only.
- Group Push supports staging an inactive link to an existing downstream group. It checks for an assignment conflict and preserves the downstream group during rollback. A provisioning-enabled app and a real destination group are required. This does not enable SCIM provisioning.
- Custom role assignments use resource set bindings. Direct app scope grants accept read-only Okta scopes only. These still grant access and require review.
- Application policies and profile enrollment use **Policies**. Apply scoping in the rules or app association. Identity provider routing policy inventory is read-only.
- Do not enter a private key or client secret in canvas JSON. Use secure connection storage. New OIDC deployments retain only public client IDs.
- Sensitive organization operations remain outside this rollout, including token revocation, device lifecycle actions, client secret rotation, outbound provisioning, mail template changes and changes to organization-wide controls.

## Authentication for operators

Existing PKCE clients can keep their organization-read scope. Automatic renewal remains enabled by `OKTA_CONNECTOR_AUTO_REFRESH=true`. Renewing additional scopes needs both an exact `OKTA_CONNECTOR_SCOPES` list and `OKTA_CONNECTOR_RENEW_SCOPED_GRANTS=true`. An operator must configure Okta consent first. Reconnect using an independently authorized connection for broader access. The integration rejects unexpected token scopes.

For unattended operation, register a separate service application in Okta. Grant only the reviewed scopes and roles. Keep its RSA private key in a protected server-side file, available to the API and workers. Link a dedicated connection with the service client ID as its username, and the exact HTTPS org origin as its endpoint. Set these variables separately for each host.

| Variable | Value |
| --- | --- |
| OKTA_SERVICE_CUSTOMER_ID | Tenant UUID |
| OKTA_SERVICE_TOOL_ID | Tenant's Okta tool UUID |
| OKTA_SERVICE_CREDENTIAL_ID | Dedicated connection UUID |
| OKTA_SERVICE_ISSUER | Canonical HTTPS Okta org origin |
| OKTA_SERVICE_CLIENT_ID | Service client ID |
| OKTA_SERVICE_KEY_ID | Registered signing key ID |
| OKTA_SERVICE_PRIVATE_KEY_FILE | Absolute path to protected RSA PEM, at least 2048 bits |
| OKTA_SERVICE_SCOPES | Space-separated approved scopes |

Only the exact bound connection uses the service grant. Grant failure stops authentication. Signing uses a short-lived RS256 client assertion. Access tokens stay in memory and renew on use. Restart both API and worker processes after changing the binding or key.

[Okta service app setup](https://developer.okta.com/docs/guides/api-security/) · [Okta policies](https://developer.okta.com/docs/api/openapi/okta-management/management/tags/policy) · [Group Push mappings](https://developer.okta.com/docs/api/openapi/okta-management/management/tags/grouppushmapping/grouppushmapping)
