// =============================================================================
// Splunk Cloud Platform App — Client Entry Point
//
// Registers the app's pages and sidebar items. The platform dynamically
// loads this module when the app is enabled for a customer.
// =============================================================================

import React from 'react'

const OverviewPage = React.lazy(() => import('./pages/OverviewPage'))
const SetupGuidePage = React.lazy(() => import('./pages/SetupGuidePage'))
const AccessServersPage = React.lazy(() => import('./pages/AccessServersPage'))
const ConnectionsPage = React.lazy(() => import('./pages/ConnectionsPage'))
const OperationsPage = React.lazy(() => import('./pages/OperationsPage'))

export default {
  id: 'splunk-cloud',
  pages: {
    OverviewPage,
    SetupGuidePage,
    AccessServersPage,
    ConnectionsPage,
    OperationsPage,
  },
}
