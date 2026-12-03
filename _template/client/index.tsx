// =============================================================================
// App client entry point.
//
// Export one component per page declared in manifest.yaml
// (`client.pages[].component`). The platform renders everything around them:
// the app header, navigation, permission gating, loading and error states.
// Your components render the page body only.
//
// Build page bodies from '@veltrixsecops/app-sdk/ui' so they follow the
// tenant's theme and your app's branding. Do not use inline styles, HTML tables
// or browser dialogs (`window.confirm`); the validator rejects browser dialogs.
// =============================================================================

import React from 'react'

const OverviewPage = React.lazy(() => import('./pages/OverviewPage'))
const SetupGuidePage = React.lazy(() => import('./pages/SetupGuidePage'))
const ConnectionsPage = React.lazy(() => import('./pages/ConnectionsPage'))

export default {
  id: 'my-app',
  pages: { OverviewPage, SetupGuidePage, ConnectionsPage },
}
