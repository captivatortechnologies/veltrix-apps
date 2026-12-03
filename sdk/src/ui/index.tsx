// ========================================================================
// @veltrixsecops/app-sdk/ui — the platform's shared component library,
// exposed to app client bundles.
//
// App pages import these instead of hand-rolling raw HTML, so pages render
// themed inside the Veltrix design system (dark/light + tenant branding via
// `var(--vx-*)`), consistent with the rest of the portal, and externalized —
// zero bundle bloat, one React instance. This completes the "predictable
// shell, flexible body" contract: the platform owns the components; apps
// compose their page body from them.
//
// RUNTIME: every export here reads its real implementation off the host at
// render time — globalThis.__VELTRIX_APP_RUNTIME__.ui.<Name>, populated by
// the platform from components/shared/* (see
// client/src/appRuntime/installHostRuntime.ts). At packaging time the CLI's
// client bundler (and the platform's on-demand esbuild bundle routes) shim
// the '@veltrixsecops/app-sdk/ui' specifier straight to that `ui` bag, so
// this module's own render-time lookup only actually executes in
// non-bundled contexts: local dev, unit tests, a bare `tsc --noEmit`, or
// Storybook.
//
// FALLBACK CONTRACT: outside the platform (host runtime absent, or an older
// host that predates a given component) every export here renders a
// minimal, accessible, unstyled fallback instead of throwing — an app page
// under test or local dev keeps working, just without platform theming.
// Never throw on render.
//
// TYPE FIDELITY: prop types are copied from the platform's real components
// in client/src/components/shared (see the ADR at
// _ai_tasks/ui-package/2026-07-10/02_sdk_ui_subpath.md) so app-author
// typechecking matches what actually renders inside Veltrix. Heavy composite
// widgets (ConfigurationCanvas, VersionControl, Pipeline) stay out of scope —
// they carry platform coupling a later phase may expose read-only versions
// of; see the ADR's "Non-goals" section.
//
// EXPORTS: Button, Badge, Card (+ CardHeader/CardBody/CardFooter), Input,
// Textarea, Checkbox, Select, SearchBox, Pagination, FilterBar, SortSelect,
// FormField, Tabs, EmptyState, Skeleton (+ SkeletonText/SkeletonCard),
// Tooltip, Spinner, DataTable, StatsCard, FormDialog, Modal, Alert,
// MultiSelect, useToast, useConfirmDialog, AppOverview, SetupGuide.
//
// useToast / useConfirmDialog are included because the platform's root
// App.tsx mounts ToastProvider/ConfirmationDialogProvider around the ENTIRE
// tree (including every app page, since app pages render inside the host's
// own React instance) — so the real context-backed hooks resolve correctly
// from app code with no extra wiring. Outside the platform they degrade to a
// safe, non-throwing fallback (see each hook's docs below) rather than
// crashing or silently doing nothing.
// ========================================================================

export * from './components/Button'
export * from './components/Badge'
export * from './components/Card'
export * from './components/inputs'
export * from './components/Select'
export * from './components/SearchBox'
export * from './components/Pagination'
export * from './components/FilterBar'
export * from './components/SortSelect'
export * from './components/FormField'
export * from './components/Tabs'
export * from './components/EmptyState'
export * from './components/Skeleton'
export * from './components/Tooltip'
export * from './components/Spinner'
export * from './components/DataTable'
export * from './components/StatsCard'
export * from './components/FormDialog'
export * from './components/Modal'
export * from './components/Alert'
export * from './components/MultiSelect'
export * from './components/toast'
export * from './components/confirm'

export { AppOverview, SetupGuide } from './app-pages'
export type { AppOverviewProps, SetupGuideProps, SetupGuideStep, SetupMilestone } from './app-pages'
export { PageHeader, Section, DescriptionList, CodeBlock, AppLink, StatusLine, Can } from './primitives'
export type {
  PageHeaderProps,
  SectionProps,
  DescriptionListItem,
  DescriptionListProps,
  CodeBlockProps,
  AppLinkProps,
  StatusLineProps,
  StatusLineTone,
  CanProps,
} from './primitives'
