---
allowed_paths:
  - "projects/sdcorejs-react/**"
  - "showcase/**"
  - "scripts/**"
  - "docs/**"
  - ".sdcorejs/**"
  - ".agents/skills/**"
  - ".github/workflows/**"
  - "e2e/**"
  - "*.md"
  - "*.json"
  - "*.js"
  - "*.ts"
  - ".gitignore"
  - ".prettierignore"
  - ".prettierrc"
approval_source: "delegated-session-scope"
approved_architecture_hash: "sha256:v1:cf0d553b92d9045e883d8b5adb70c12024b007c8a8211303338a8048a844a5ab"
approved_architecture_reference:
  approval_hash: "sha256:v1:cf0d553b92d9045e883d8b5adb70c12024b007c8a8211303338a8048a844a5ab"
  artifact_id: "architecture-core-react-roadmap-r1"
  artifact_kind: "architecture"
  repository_id: "sdcorejs/sdcorejs-reactjs"
  repository_relative_path: ".sdcorejs/architecture/react/2026-12-15-05-16-core-react-roadmap.md"
  revision: "e64f98d2b39a84cb6c019419d4ead42d0ba58d93"
approved_at: "2026-12-15T05:16:51.866Z"
approved_by: null
approved_spec_hash: "sha256:v1:b52d443fb2c4991d2a556731b3fe98818006717be74a1cef5f8c834fce4fa89f"
approved_spec_reference:
  approval_hash: "sha256:v1:b52d443fb2c4991d2a556731b3fe98818006717be74a1cef5f8c834fce4fa89f"
  artifact_id: "spec-core-react-roadmap-r1"
  artifact_kind: "spec"
  repository_id: "sdcorejs/sdcorejs-reactjs"
  repository_relative_path: ".sdcorejs/specs/react/2026-12-15-05-16-core-react-roadmap.md"
  revision: "e64f98d2b39a84cb6c019419d4ead42d0ba58d93"
architecture_gate:
  required: true
artifact_id: "plan-core-react-roadmap-r1"
artifact_kind: "plan"
change_ref: "core-react-roadmap"
commit_policy: "with-change"
contract_id: "core-react-roadmap"
dependency_changes:
  approval_required: false
  required: true
dependency_order:
  - "provider"
  - "button"
  - "input"
  - "controls"
  - "data"
  - "services"
  - "layout"
  - "selection"
  - "sync"
document_review_performed: false
env_changes:
  required: false
execution_host_repository_id: "sdcorejs/sdcorejs-reactjs"
execution_policy: "auto"
gitlink_updates_in_scope: false
instruction_reference: "docs/roadmap/MASTER-PROMPT.md sections 4, 9 and 33, scoped implementation of phases 01 to 09"
integration_owner_repository_id: "sdcorejs/sdcorejs-reactjs"
owner: "sdcorejs-plan"
owner_module_id: null
owner_repository_id: "sdcorejs/sdcorejs-reactjs"
owner_repository_role: "library"
parallel_candidates:
  allowed: true
  units:
    -
      allowed_paths:
        - "projects/sdcorejs-react/core/**"
        - "projects/sdcorejs-react/configurations/**"
        - "projects/sdcorejs-react/assets/**"
        - "projects/sdcorejs-react/i18n/**"
      depends_on: []
      estimated_cost: 4
      id: "provider"
    -
      allowed_paths:
        - "projects/sdcorejs-react/components/button/**"
      depends_on: []
      estimated_cost: 4
      id: "button"
    -
      allowed_paths:
        - "projects/sdcorejs-react/forms/input/**"
        - "projects/sdcorejs-react/forms/models/**"
      depends_on: []
      estimated_cost: 4
      id: "input"
    -
      allowed_paths:
        - "projects/sdcorejs-react/forms/checkbox/**"
        - "projects/sdcorejs-react/forms/switch/**"
        - "projects/sdcorejs-react/forms/radio/**"
        - "projects/sdcorejs-react/forms/segmented/**"
      depends_on:
        - "input"
      estimated_cost: 4
      id: "controls"
    -
      allowed_paths:
        - "projects/sdcorejs-react/components/table/**"
        - "projects/sdcorejs-react/components/tree/**"
      depends_on:
        - "services"
        - "controls"
      estimated_cost: 4
      id: "data"
    -
      allowed_paths:
        - "projects/sdcorejs-react/services/**"
      depends_on:
        - "provider"
      estimated_cost: 4
      id: "services"
    -
      allowed_paths:
        - "projects/sdcorejs-react/components/avatar/**"
        - "projects/sdcorejs-react/components/badge/**"
        - "projects/sdcorejs-react/components/card/**"
        - "projects/sdcorejs-react/components/highlight/**"
        - "projects/sdcorejs-react/components/inform/**"
        - "projects/sdcorejs-react/components/data-state/**"
      depends_on:
        - "button"
      estimated_cost: 4
      id: "layout"
    -
      allowed_paths:
        - "projects/sdcorejs-react/forms/select/**"
        - "projects/sdcorejs-react/forms/autocomplete/**"
        - "projects/sdcorejs-react/forms/textarea/**"
        - "projects/sdcorejs-react/forms/input-number/**"
        - "projects/sdcorejs-react/forms/input-color/**"
      depends_on:
        - "input"
      estimated_cost: 4
      id: "selection"
    -
      allowed_paths:
        - "scripts/parity/**"
      depends_on: []
      estimated_cost: 4
      id: "sync"
parent_references:
  -
    approval_hash: "sha256:v1:cf0d553b92d9045e883d8b5adb70c12024b007c8a8211303338a8048a844a5ab"
    artifact_id: "architecture-core-react-roadmap-r1"
    artifact_kind: "architecture"
    repository_id: "sdcorejs/sdcorejs-reactjs"
    repository_relative_path: ".sdcorejs/architecture/react/2026-12-15-05-16-core-react-roadmap.md"
    revision: "e64f98d2b39a84cb6c019419d4ead42d0ba58d93"
parent_repository_id: null
phase_count: 9
prohibited_paths:
  - ".env*"
  - ".git/**"
  - "node_modules/**"
repository_relative_path: ".sdcorejs/plans/react/2026-12-15-05-16-core-react-roadmap.md"
repository_revision_baseline:
  -
    repository_id: "sdcorejs/sdcorejs-reactjs"
    revision: "e64f98d2b39a84cb6c019419d4ead42d0ba58d93"
requirement_id: "core-react-01-09"
schema_version: 1
source_architecture: ".sdcorejs/architecture/react/2026-12-15-05-16-core-react-roadmap.md"
source_plan: "none"
source_revision: "e64f98d2b39a84cb6c019419d4ead42d0ba58d93"
source_spec: ".sdcorejs/specs/react/2026-12-15-05-16-core-react-roadmap.md"
stack_profile: "react-vite"
supersedes: null
target_root_kind: "target-project"
task_count: 167
track: "react"
approval_hash: "sha256:v1:12660a15a483602d3663499890f7ba8d066aa1359efc3eec91855556de0ec56d"
approved_plan_hash: "sha256:v1:12660a15a483602d3663499890f7ba8d066aa1359efc3eec91855556de0ec56d"
---
# Core React delivery plan

Work only in sdcorejs/sdcorejs-reactjs. Use package-local tests and docs for each feature, projects/sdcorejs-react for runtime, showcase for consumption, scripts for automation and docs for evidence. Follow docs/roadmap/MASTER-PROMPT.md §§9–18 and 25–31 for integration and recovery. Preserve every existing test and user change.

## P01 Environment

Pin the source and make the first Cloud session reproducible. Depends on Cloud snapshot and read access.

- P01-001 — Validate tools, skills and repository access
- P01-002 — Scan public exports, classify symbols and trace entry dependencies
- P01-003 — Freeze scoped decisions and create the nine-phase recovery map
- P01-004 — Verify the planning checkpoint on GitHub

Match the TypeScript scan against the independent Cloud probe. Verify remote SHA and restore steps.

## P02 Foundation

Ship an installable library and interactive reference controls. Depends on P01.

- P02-001 — Initialize private npm workspaces, strict types, verification and ESM packaging
- P02-002 — Scoped configuration, provider and hooks
- P02-003 — Theme variables, sizing, typography and token overrides
- P02-004 — Typed messages, interpolation, fallback and five Ant locales
- P02-005 — Controlled validation and field state
- P02-006 — SdButton defaults, busy guard, throttle, icon slots and keyboard
- P02-007 — SdInput label, parent model, clear, focus, validation and events
- P02-008 — Public showcase, documentation, API playground and comparison
- P02-009 — Pack, install independently, verify SSR, browser and build

Clean install, strict consumer compile and SSR, build, unit, keyboard, mobile and axe. Verify provider isolation, callback order, parent updates and throttle.

## P03 Forms

Deliver registered, accessible controls with one event per edit. Depends on P02.

- P03-001 — Registration, form policy, touched, dirty and reset
- P03-002 — Custom and asynchronous validators, cancellation and errors
- P03-003 — Input mask, operators, inline, advanced input and templates
- P03-004 — Integrate a multi-field form and validate all selection and date flows
- P03-005 — Port and verify forms
- P03-006 — Port and verify forms/autocomplete
- P03-007 — Port and verify forms/checkbox
- P03-008 — Port and verify forms/chip
- P03-009 — Port and verify forms/chip-calendar
- P03-010 — Port and verify forms/date
- P03-011 — Port and verify forms/date-range
- P03-012 — Port and verify forms/datetime
- P03-013 — Port and verify forms/directives
- P03-014 — Port and verify forms/inline-text
- P03-015 — Port and verify forms/input
- P03-016 — Port and verify forms/input-color
- P03-017 — Port and verify forms/input-number
- P03-018 — Port and verify forms/label
- P03-019 — Port and verify forms/models
- P03-020 — Port and verify forms/radio
- P03-021 — Port and verify forms/scan-input
- P03-022 — Port and verify forms/segmented
- P03-023 — Port and verify forms/select
- P03-024 — Port and verify forms/switch
- P03-025 — Port and verify forms/textarea
- P03-026 — Port and verify forms/time
- P03-027 — Port and verify forms/time-range
- P03-028 — Port and verify forms/tree-select

Exercise a real multi-field form, touched, dirty, reset, async races, static and inline modes. Include each control in docs, showcase, type and interaction tests.

## P04 Components

Reproduce presentation, navigation, layout and overlays. Depends on P03.

- P04-001 — Button actions, indicator and menu keyboard navigation
- P04-002 — Overlay focus, responsive layout, navigation and feedback integration
- P04-003 — Port and verify components
- P04-004 — Port and verify components/anchor
- P04-005 — Port and verify components/autoid-inspector
- P04-006 — Port and verify components/avatar
- P04-007 — Port and verify components/badge
- P04-008 — Port and verify components/breadcrumb
- P04-009 — Port and verify components/button
- P04-010 — Port and verify components/card
- P04-011 — Port and verify components/data-state
- P04-012 — Port and verify components/highlight
- P04-013 — Port and verify components/inform
- P04-014 — Port and verify components/job-progress
- P04-015 — Port and verify components/modal
- P04-016 — Port and verify components/modal-resizable
- P04-017 — Port and verify components/operator
- P04-018 — Port and verify components/quick-action
- P04-019 — Port and verify components/section
- P04-020 — Port and verify components/side-drawer
- P04-021 — Port and verify components/splitter
- P04-022 — Port and verify components/stepper
- P04-023 — Port and verify components/tab
- P04-024 — Port and verify components/tab-router
- P04-025 — Port and verify components/view
- P04-026 — Port and verify components/view-tabs
- P04-027 — Port and verify components/window

Exercise responsive and dark mode stories, keyboard, dismissal, focus restoration and translated names. Verify typed inputs, events and edge cases.

## P05 Services

Provide per-application services and framework-independent utilities. Depends on P04.

- P05-001 — Provider lifecycle and API error boundary
- P05-002 — Retry, timeout, interceptors, cancellation, loading
- P05-003 — Cache invalidation, persistence, graph serialization and restoration
- P05-004 — Bind notification, loading, unsaved changes and viewport to UI
- P05-005 — Port and verify directives
- P05-006 — Port and verify handlers
- P05-007 — Port and verify interceptors
- P05-008 — Port and verify pipes
- P05-009 — Port and verify services
- P05-010 — Port and verify services/api
- P05-011 — Port and verify services/cache
- P05-012 — Port and verify services/confirm
- P05-013 — Port and verify services/date-time
- P05-014 — Port and verify services/excel
- P05-015 — Port and verify services/loading
- P05-016 — Port and verify services/notify
- P05-017 — Port and verify services/persistence
- P05-018 — Port and verify services/query-params
- P05-019 — Port and verify services/storage
- P05-020 — Port and verify services/task
- P05-021 — Port and verify services/unsaved-changes
- P05-022 — Port and verify services/viewport
- P05-023 — Port and verify utilities
- P05-024 — Port and verify utilities/data-state
- P05-025 — Port and verify utilities/extensions
- P05-026 — Port and verify utilities/models
- P05-027 — Port and verify utilities/read-state
- P05-028 — Port and verify utilities/theme

Unit test restoration, version and expiry, failures, abort and timer cleanup. Integrate with provider and components using fixture requests.

## P06 Data

Build typed local and remote enterprise data workflows. Depends on P05.

- P06-001 — Freeze table, tree and query dependency and API matrices
- P06-002 — Table models, columns and local rendering
- P06-003 — Page, sort, filter and remote data races
- P06-004 — Selection, headers, custom cells, row actions and status
- P06-005 — Column resize, reorder, visibility, fixing and persistence
- P06-006 — Tree rows, grouping, aggregates and editing
- P06-007 — Import, export, performance, responsive and mobile
- P06-008 — Tree selection, expansion, checks, lazy and custom nodes
- P06-009 — Query groups, operators, validation and serialization
- P06-010 — Entity picker, advanced tree select and remote lookup
- P06-011 — File workflows, Excel and audit integration
- P06-012 — Port and verify components/audit-diff
- P06-013 — Port and verify components/file-explorer
- P06-014 — Port and verify components/import-excel
- P06-015 — Port and verify components/query-bar
- P06-016 — Port and verify components/query-builder
- P06-017 — Port and verify components/table
- P06-018 — Port and verify components/tree
- P06-019 — Port and verify components/upload-file
- P06-020 — Port and verify forms/entity-picker

Check typed generics, query state, stale and failed requests, selection after paging, large fixtures, keyboard and mobile. Profile large lists and test persisted state.

## P07 Patterns

Demonstrate working business flows and evaluate advanced modules. Depends on P06.

- P07-001 — Customer and product search, create, update and master-detail with fixture records
- P07-002 — Modal, drawer, validation, notification and unsaved flows
- P07-003 — License and dependency decisions for advanced modules
- P07-004 — Reconcile all public symbols and residual backlog
- P07-005 — Implement pattern detail
- P07-006 — Implement pattern drawer
- P07-007 — Implement pattern flow
- P07-008 — Implement pattern form
- P07-009 — Implement pattern header-actions
- P07-010 — Implement pattern list
- P07-011 — Implement pattern record-360
- P07-012 — Implement pattern relation
- P07-013 — Implement pattern select
- P07-014 — Implement pattern split
- P07-015 — Implement pattern states
- P07-016 — Port and verify components/ai-chat
- P07-017 — Port and verify components/api-contract-builder
- P07-018 — Port and verify components/barcode
- P07-019 — Port and verify components/calendar
- P07-020 — Port and verify components/ckeditor-styles
- P07-021 — Port and verify components/code-editor
- P07-022 — Port and verify components/dispatch-board
- P07-023 — Port and verify components/editor
- P07-024 — Port and verify components/editor-engine
- P07-025 — Port and verify components/form-generic
- P07-026 — Port and verify components/image-editor
- P07-027 — Port and verify components/kanban
- P07-028 — Port and verify components/map-panel
- P07-029 — Port and verify components/mini-editor
- P07-030 — Port and verify components/org-chart
- P07-031 — Port and verify components/preview
- P07-032 — Port and verify components/print-sheet
- P07-033 — Port and verify components/scheduler
- P07-034 — Port and verify components/timeline
- P07-035 — Port and verify modules
- P07-036 — Port and verify modules/auth
- P07-037 — Port and verify modules/generic
- P07-038 — Port and verify modules/icon
- P07-039 — Port and verify modules/keycloak
- P07-040 — Port and verify modules/layout
- P07-041 — Port and verify modules/pattern
- P07-042 — Port and verify modules/permission

Run local customer and product CRUD, permission, error, empty, loading, cancel and unsaved paths in a browser. Reconcile every symbol with the manifest.

## P08 Sync

Detect Angular drift without rewriting verified history. Depends on P07.

- P08-001 — Validate per-symbol compatibility and baseline semantics
- P08-002 — Read-only inventory, report, check, diff and verify with fixtures
- P08-003 — Check five project skills, references and discovery
- P08-004 — Document sync and rehearse a scoped update

Fixture-test new, removed, renamed and shared symbols. Run offline CI and a live comparison separately. Reject invalid mappings.

## P09 Release

Establish reproducible release evidence. Depends on P08.

- P09-001 — Contributor, usage, migration, Cloud and release guides
- P09-002 — Responsive searchable showcase audit
- P09-003 — Clean CI, consumer, tree shaking, accessibility, memory and bundle audit
- P09-004 — GitHub Actions and manually gated release preparation
- P09-005 — Final inventory comparison and readiness report

Run clean verification, consumer, SSR, compatibility matrix, coverage, axe and package audit. Report residual risks and obtain separate publication authorization.
