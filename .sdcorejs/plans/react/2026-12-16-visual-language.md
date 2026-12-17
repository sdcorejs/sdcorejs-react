---
artifact_id: "plan-react-visual-language-r1"
artifact_kind: "plan"
approval_source: "delegated-session-scope"
approved_by: null
change_ref: "react-visual-language"
commit_policy: "with-change"
document_review_performed: false
owner: "sdcorejs-plan"
source_revision: "36b47d959b77b83c72dba14f193d47e605a3c4d8"
source_spec: ".sdcorejs/specs/react/2026-12-16-visual-language.md"
track: "react"
---
# Plan · SD visual language

1. Update `AGENTS.md`, `docs/conventions/react-controls.md` and `docs/architecture/theme-architecture.md` so the rules describe the new language.
2. Change `assets/theme.ts`, `assets/scss/sd-core.scss`, `core/antd.ts` and `core/provider.tsx`, with provider tests for palette, contrast and Ant values.
3. Restyle the simple components: button, input, label, search field, select, switch, radio, checkbox, segmented, color, highlight, data state, inform, badge, card and inline text.
4. Add `components/popup` as the shared anchored panel and move the calendar, time, tree selection and badge pickers to it.
5. Rework operator, modal and drawer footers, chip, avatar group, date range and scan input.
6. Extend `SdTable` with a filter bar, quick search, bulk actions and phone cards.
7. Update the showcase, its sample applications and the component documents.
8. Run typecheck, lint, formatting, unit, build, consumer, offline parity and browser checks. Compare screenshots on desktop and phone in light and dark with the proposal.

Commit, push, pull request, deployment and release need separate authority.
