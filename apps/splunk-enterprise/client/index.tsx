// =============================================================================
// Splunk Enterprise App — Client Entry Point
//
// Registers the app's pages and sidebar items. The platform dynamically
// loads this module when the app is enabled for a customer.
// =============================================================================

import React from 'react'

const OverviewPage = React.lazy(() => import('./pages/OverviewPage'))
const SetupGuidePage = React.lazy(() => import('./pages/SetupGuidePage'))
const AccessServersPage = React.lazy(() => import('./pages/AccessServersPage'))
const ConnectionsPage = React.lazy(() => import('./pages/ConnectionsPage'))
const BYOLPage = React.lazy(() => import('./pages/BYOLPage'))
const UpgradesPage = React.lazy(() => import('./pages/UpgradesPage'))
const LicensePage = React.lazy(() => import('./pages/LicensePage'))
const ActivatePage = React.lazy(() => import('./pages/ActivatePage'))

export default {
  id: 'splunk-enterprise',
  pages: {
    OverviewPage,
    SetupGuidePage,
    AccessServersPage,
    ConnectionsPage,
    BYOLPage,
    UpgradesPage,
    LicensePage,
    ActivatePage,
  },
}
