---
approval_source: "delegated-session-scope"
approved_at: "2026-12-15T05:16:51.866Z"
approved_by: null
architecture_gate:
  required: true
artifact_id: "spec-core-react-roadmap-r1"
artifact_kind: "spec"
change_ref: "core-react-roadmap"
commit_policy: "with-change"
contract_id: "core-react-roadmap"
document_review_performed: false
execution_host_repository_id: "sdcorejs/sdcorejs-reactjs"
instruction_reference: "docs/roadmap/MASTER-PROMPT.md sections 4, 9 and 33, scoped implementation of phases 01 to 09"
integration_owner_repository_id: "sdcorejs/sdcorejs-reactjs"
owner: "sdcorejs-spec"
owner_module_id: null
owner_repository_id: "sdcorejs/sdcorejs-reactjs"
owner_repository_role: "library"
parent_references: []
parent_repository_id: null
repository_relative_path: ".sdcorejs/specs/react/2026-12-15-05-16-core-react-roadmap.md"
requirement_id: "core-react-01-09"
schema_version: 1
source_plan: "none"
source_revision: "e64f98d2b39a84cb6c019419d4ead42d0ba58d93"
source_spec: "none"
stack_profile: "react-vite"
supersedes: null
track: "react"
approval_hash: "sha256:v1:b52d443fb2c4991d2a556731b3fe98818006717be74a1cef5f8c834fce4fa89f"
approved_spec_hash: "sha256:v1:b52d443fb2c4991d2a556731b3fe98818006717be74a1cef5f8c834fce4fa89f"
---
# Core React requirements

Deliver @sdcorejs/react and a separate public showcase, based on the complete Angular v19 inventory. Preserve aliases, defaults, nullability, validation, event order and models. Keep Ant Design internal. Use docs/roadmap/MASTER-PROMPT.md parts 06–10 as the normative feature, acceptance and reporting contract. Each symbol needs a traceable owner and explicit gaps. Every phase requires evidence and recovery. No publishing, production deployments, destructive Git operations or reference changes.

Architecture review is required for public API, distribution, state isolation, data loading and application services. Scope risks include stale baselines, runtime leakage, event duplication and accessibility. Exercise installed consumers, behavior and keyboard interactions before acceptance.
