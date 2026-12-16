---
artifact_id: "spec-react-visual-language-r1"
artifact_kind: "spec"
approval_source: "delegated-session-scope"
approved_by: null
change_ref: "react-visual-language"
commit_policy: "with-change"
document_review_performed: false
owner: "sdcorejs-spec"
requirement_id: "react-visual-language"
source_revision: "36b47d959b77b83c72dba14f193d47e605a3c4d8"
source_spec: ".sdcorejs/specs/react/2026-12-15-05-16-core-react-roadmap.md"
track: "react"
---
# SD visual language for @sdcorejs/react

The product owner reviewed a proposal canvas on 2026-12-16 and asked for it to be implemented directly. The scope below comes from that proposal. The owner has not reviewed this document.

## Goal

Replace the default Ant Design look with one SD visual language, and fix the interaction problems found in a review of 37 components. Keep public names, callbacks and observable behavior.

## Rules

- `assets/theme.ts` holds the values and `docs/conventions/react-controls.md#visual-language` holds the rules.
- Text reaches 4.5:1 and control borders 3:1 in both modes. Touch targets stay at 44 px, or at their former size where a smaller one was already accepted.
- A popup opens next to its field in the top layer or the body, so no ancestor can clip it.

## Behavior that changes

| Area | Change |
| --- | --- |
| Button | Medium is the default size. |
| Modal | Named widths are fixed pixels. The footer aligns right, with an optional action on the other side. |
| Time, tree selection, badge picker | Open in an anchored panel instead of a dialog or a native time field. |
| Date range | One frame for both dates and three common periods. |
| Scan input | One frame. The keep-focus mode is a pin button. |
| Operator | The trigger names the condition. |
| Table | Number columns align right. New opt-in filter bar, quick search, bulk actions and phone cards, with Angular names where they exist. |

## Out of scope

Unported Angular features, saved table filters, column configuration, npm release, and any change to the Angular or utils repositories.

## Acceptance

Every route renders without console errors or horizontal overflow at 1366 and 390 px in light and dark. Unit, type, lint, build, consumer, parity and browser checks pass. A changed expectation must follow from the table above.
