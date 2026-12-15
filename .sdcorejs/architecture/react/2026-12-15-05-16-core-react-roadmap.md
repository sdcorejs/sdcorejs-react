---
approval_source: "delegated-session-scope"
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
artifact_id: "architecture-core-react-roadmap-r1"
artifact_kind: "architecture"
change_ref: "core-react-roadmap"
commit_policy: "with-change"
contract_id: "core-react-roadmap"
document_review_performed: false
execution_host_repository_id: "sdcorejs/sdcorejs-reactjs"
instruction_reference: "docs/roadmap/MASTER-PROMPT.md sections 4, 9 and 33, scoped implementation of phases 01 to 09"
integration_owner_repository_id: "sdcorejs/sdcorejs-reactjs"
owner: "sdcorejs-architecture"
owner_module_id: null
owner_repository_id: "sdcorejs/sdcorejs-reactjs"
owner_repository_role: "library"
parent_references:
  -
    approval_hash: "sha256:v1:b52d443fb2c4991d2a556731b3fe98818006717be74a1cef5f8c834fce4fa89f"
    artifact_id: "spec-core-react-roadmap-r1"
    artifact_kind: "spec"
    repository_id: "sdcorejs/sdcorejs-reactjs"
    repository_relative_path: ".sdcorejs/specs/react/2026-12-15-05-16-core-react-roadmap.md"
    revision: "e64f98d2b39a84cb6c019419d4ead42d0ba58d93"
parent_repository_id: null
repository_relative_path: ".sdcorejs/architecture/react/2026-12-15-05-16-core-react-roadmap.md"
requirement_id: "core-react-01-09"
schema_version: 1
source_plan: "none"
source_revision: "e64f98d2b39a84cb6c019419d4ead42d0ba58d93"
source_spec: ".sdcorejs/specs/react/2026-12-15-05-16-core-react-roadmap.md"
stack_profile: "react-vite"
supersedes: null
track: "react"
approval_hash: "sha256:v1:cf0d553b92d9045e883d8b5adb70c12024b007c8a8211303338a8048a844a5ab"
---
# Overview

Use one strict React library behind SD-owned public types. Angular v19 defines behavior. Consumers import the root, category or feature. React components map to Ant Design internally. Keep hooks and services per provider. See decisions/001-boundaries.md.

# Project structure

The private root coordinates npm. projects/sdcorejs-react owns runtime, declarations and assets. showcase consumes its public package. scripts owns consumer and sync probes. The sibling checkouts are never build inputs. Review the lockfile with every dependency change.

# Component architecture

Start at the secondary index, inspect the class, template, styles, inherited defaults and tests. Separate props from vendor mappings. A feature owns its markdown, index and src tests. Expose only named methods through typed refs. Clean up timers and restore keyboard focus on dismissal.

# Form architecture

The caller owns model. Parent updates are silent. A user edit emits model change before the SD callback. An explicit clear sets null and emits cleared last. Track touched and dirty independently, link label, hint and visible error to a stable ID and cancel obsolete async work. Viewed mode is static, inline remains editable. Reconcile exact clear and blur rules per control.

# Service architecture

Instantiate services per provider. Abort requests on cancellation and discard late responses even if the transport ignores abort. Keep storage adapters optional for SSR. Version records and specify expiry, invalidation and graph restoration before persisting. Test with fake time and fixture transports.

# Configuration

Preserve language, number format and timeZone from configurations/src/sd-core.configuration.ts. Merge derived defaults without modifying props. React context replaces the injection token. See parity for unresolved locale persistence and service behavior.

# Theme architecture

Supply semantic CSS variables within provider boundaries. Map values into ConfigProvider tokens. Component CSS must also work without a global reset. Test light and dark, overrides and nested roots. Use the Angular theme references for contrast and sizing.

# Package distribution

Emit ESM with external peer dependencies, sourcemaps and declarations. Publish only documented entries and opt-in CSS. Import one provider module across entry points. Test both root and subpath imports from the installed tarball. Check for undeclared imports, private aliases and Angular runtime dependencies.

# 001 boundaries

Decision 001 · Use one canonical React implementation. React context permits isolated roots and SSR. Vendor props and service implementations remain private to ease upgrades. Angular Material and imports from sibling repositories are excluded. Use @sdcorejs/utils subpaths for shared semantics. A separate source tree per React major would multiply drift. Revisit compatibility when the peer matrix shows a real incompatibility.
