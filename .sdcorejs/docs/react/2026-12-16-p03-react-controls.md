---
artifact_id: execution-p03-react-controls
artifact_kind: execution-doc
change_ref: core-react-roadmap
source_spec: .sdcorejs/specs/react/2026-12-15-05-16-core-react-roadmap.md
source_plan: .sdcorejs/plans/react/2026-12-15-05-16-core-react-roadmap.md
commit_policy: with-change
owner: sdcorejs-execute-plan
---
# Development checkpoint · P03-REACT-CONTROLS

| Field | Value |
| --- | --- |
| Phase | P03 |
| Milestone | P03-REACT-CONTROLS |
| Tasks | P03 shared forms and P04-009, P04-015, P04-017, P04-020 |
| Date | 2026-12-16 UTC |
| Branch | codex/core-react-roadmap |
| Previous Git HEAD | 4fc269248d82e05632282aa4f05579e075d7d313 |
| Angular inventory | 4aa403a16790db3d544f3b005d49a7f01788a25b |

## Completed work

Established the React presentation policy. Match Angular v19 in layout, public API and observable behavior. Use Ant Design defaults in React. Ordinary editors keep a separate linked label. Search input focus encloses the icon and text once. The operator has room for both glyphs. Note dialogs use a trailing close control without an accent rule.

## Changed files

The shared label, native fields, custom editors, search, calendar, chip, badge picker, button, operator, modal, drawer, theme adapter and showcase are covered. AGENTS.md, docs/conventions/react-controls.md and the component docs describe the policy. Browser regressions live in e2e/visual-controls.spec.ts, e2e/feedback.spec.ts and e2e/pages.spec.ts.

## Architecture decisions

The form and button contracts stay intact. Legacy labelPlacement and floatLabel values remain accepted. Inline controls retain their accessible names. Ant provides button shape and primary interactions. SD sizes and semantic colors remain configurable. The showcase reset has lower cascade priority than component styles. The tooltip uses light text on Ant's dark spotlight in both modes. Angular and utils remain read-only. This visual review changes no verification baselines.

## Verification

The new label tests failed before the change. The final npm run verify passed typecheck, lint, formatting, 613 Vitest tests, both builds, packed consumer, offline parity and 148 Chromium cases. A separate React 19.0 consumer, live Angular inventory comparison and production dependency audit passed. The mounted project path loaded at 320, 390, 820 and 1366 CSS pixels. A separate sweep covered 47 routes at 1366 and 390 in light and dark modes, with no horizontal document overflow, route errors or detected axe violations in the selected WCAG A and AA checks.

The sdcorejs-design and sdcorejs-review pass used the built app and real Chromium interactions. On #table and #search-field, Tab and Shift+Tab move the indicator between the clear button and the full search frame. On #operator, an ordinary address and a long address keep the label above the editor. The two glyphs fit a 43 px trigger, with 6 px minimum inset. A focused operator had a tooltip over its label with a 1.59 to 1 contrast ratio in dark mode. The new tooltip opens below the trigger with an 8.24 to 1 dark-mode contrast ratio. On #button, check rest, hover, keyboard, held press, loading and disabled. On #input, check read-only and invalid focus. On #modal and #side-drawer, the trailing close control restores focus and the label stays above the filled field. The showcase originally overlaid long values on the operator and date range controls at 320 and 390 px. A separate grid row now keeps a 14 px gap. Reopened affected routes after corrections. Raw captures remain local.

## Remaining work and known issues

Checks use Chromium and emulated phone viewports. Device hardware, Safari and Firefox have separate coverage needs. The package identity is @sdcorejs/react. The target GitHub slug is sdcorejs/sdcorejs-react for repository ID 1220483318. The static showcase update is independently authorized after checks. This checkpoint creates no npm release, tag or merge.

## Next task

Resume P03-021 from the scan-input and radio checkpoints, using the React control review checklist.

## Recovery

Read AGENTS.md, the master plan and phase file, then compare this record with Git history and the parity manifest. Confirm the remote with git ls-remote and the checkpoint commit with git log -- docs/roadmap/checkpoints/P03-REACT-CONTROLS.md. Follow the next task above. Restore the locked workspace with npm ci when present and rerun affected checks before further changes.
