---
artifact_id: execution-react-visual-language
artifact_kind: execution-doc
change_ref: react-visual-language
source_spec: .sdcorejs/specs/react/2026-12-16-visual-language.md
source_plan: .sdcorejs/plans/react/2026-12-16-visual-language.md
commit_policy: with-change
owner: sdcorejs-execute-plan
---
# Development checkpoint · VISUAL-LANGUAGE

| Field | Value |
| --- | --- |
| Phase | P03, P04 and P07 surfaces, presentation only |
| Milestone | VISUAL-LANGUAGE |
| Approval | Delegated session scope. The owner approved the proposal canvas and asked for its implementation. The spec, plan and this record were not reviewed by the owner. |
| Date | 2026-12-16 |
| Branch | feat/react-visual-language, from main |
| Previous Git HEAD | 36b47d959b77b83c72dba14f193d47e605a3c4d8 |
| Angular inventory | 4aa403a16790db3d544f3b005d49a7f01788a25b |

## Completed work

Replaced the Ant Design default look with the SD visual language and fixed the interaction problems from a review of 37 components. Added an anchored popup panel, a table filter bar with quick search, actions for selected rows and phone cards. Updated the showcase and its customer and product workflows.

## Changed files

Rules in `AGENTS.md`, `docs/conventions/react-controls.md` and `docs/architecture/theme-architecture.md`. Tokens in `assets/theme.ts`, `assets/scss/sd-core.scss`, `core/antd.ts` and `core/provider.tsx`. New internal modules: `components/popup`, `components/table/src/table-query-bar.tsx`, `components/table/src/table-cards.tsx` and `forms/time/src/time-panel.tsx`. Component styles, texts in five locales, component documents, unit and browser tests, and the showcase. See `CHANGELOG.md` for the changes an application can notice.

## Architecture decisions

- Ant Design stays internal. The provider passes values rather than CSS variables to Ant, because its popups render in the body.
- `PopupPanel` uses the native popover top layer and stays in the DOM of its field, so focus, form ownership and theme scope keep working.
- Table options reuse Angular names where they exist: `filter.mode`, `quickSearch`, `selector.actions`, `mobile.template`. All of them are opt-in.
- The library ships no font. The showcase alone depends on `@fontsource/ibm-plex-sans` 5.3.1.
- `light-dark()` is not used in library CSS. The build tool rewrites it to a value that is invalid without a `color-scheme` on an ancestor.
- Label and chip help renders in the nearest popover or provider root. The body would put it outside the page landmarks, and the field could clip it.

## Verification

Run on Windows 11 with Node.js 26.13.0, outside the supported 20, 22 and 24 range of `@sdcorejs/utils`.

| Check | Result |
| --- | --- |
| Typecheck, lint | Passed, no warnings |
| Formatting | Passed with `--end-of-line auto`. The plain script reports CRLF from the Windows checkout, as it did before the change. |
| Unit tests | 80 files, 639 tests passed with a 60 s timeout per test. Before the change: 77 files, 620 tests. |
| Library and showcase build | Passed |
| Chromium end to end | 172 of 172 passed at 1366 × 940 and 390 × 844 with touch |
| Packed consumer | Passed with React 19.3.1, including SSR and types |
| Offline parity | No changes, no errors |
| Screenshots | 47 routes in light at 1366 px and dark at 390 px without console errors or horizontal overflow. Popups and main flows viewed in light and dark. |

Browser expectations changed where the requested appearance or flow changed: sizes, radii, outlines in place of shadows, the palette, the record workflow and the single date range frame. The tests also found four regressions that were fixed in the code: lost focus after clearing the quick search, an operator tooltip over its label, help text outside the landmarks, and a small chip field that grew to 32 px.

## Later changes

On 2026-12-18 the owner found the focus ring of text editors too heavy and chose the soft ring. The edge of a focused editor turns primary inside a 3 px ring at 20 %. An invalid editor keeps its error edge, and its error ring deepens from 18 % to 32 % while it has focus. Buttons and choices keep the 2 px outline with a 2 px gap.

## Remaining work and known issues

- Checkbox squares measure 14, 16 and 20 px. Angular uses 14, 18 and 22 px.
- Saved table filters, column configuration and the remaining Angular table features stay unported.
- Firefox, Safari, physical devices and screen readers were not tested.
- Parity baselines were not regenerated. The offline check compares the inventory, not the appearance.

## Next task

Follow the [handoff](../../handoffs/react/2026-12-16-visual-language-handoff.md). The owner reviews the showcase on desktop and phone before a pull request into main. For development resume P03-021 from P03-RADIO-VERIFIED.

## Recovery

Read AGENTS.md, the spec and plan above, then compare this record with the working tree. Fetch and switch to `feat/react-visual-language`. Find this commit with `git log -1 --format=%H -- docs/roadmap/checkpoints/VISUAL-LANGUAGE.md`. Run `npm ci`, because the showcase has a new dependency.
