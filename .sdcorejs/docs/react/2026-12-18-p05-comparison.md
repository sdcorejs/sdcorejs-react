---
artifact_id: execution-p05-comparison
artifact_kind: execution-doc
change_ref: core-react-roadmap
source_spec: .sdcorejs/specs/react/2026-12-15-05-16-core-react-roadmap.md
source_plan: .sdcorejs/plans/react/2026-12-15-05-16-core-react-roadmap.md
commit_policy: with-change
owner: sdcorejs-execute-plan
---
# Development checkpoint · P05-COMPARISON

| Field | Value |
| --- | --- |
| Phase | P04 and P05 |
| Milestone | P05-COMPARISON |
| Tasks | P04-004, P04-008, P04-014, P04-018, P04-019, P04-021, P04-022, P04-023, P04-025, P04-027, P05-005 to P05-008, P05-010 to P05-012, P05-014 to P05-017, P05-019 to P05-022, P05-024 to P05-028 |
| Date | 2026-12-18 |
| Branch | codex/core-react-roadmap |
| Previous Git HEAD | 2647817b34a1ed78856fe001aa1da59cd8dbb29e |
| Angular inventory | 4aa403a16790db3d544f3b005d49a7f01788a25b |

## Completed work

A new tool builds one page with the Angular library and one with the React library, runs the same steps on both and compares the answers. See [how to run it](../../../scripts/parity/README.md#compare-side-by-side). The steps were then used to find and fix deviations in React.

The manifest went from 92 to 267 verified symbols. 20 package reviews are complete: P04-004, P04-014, P04-025, P05-005 to P05-008, P05-011, P05-012, P05-014 to P05-017, P05-019 to P05-022, P05-024, P05-026 and P05-027.

## Results

| Part | Equal | Accepted difference | Other difference |
| --- | ---: | ---: | ---: |
| Text, URL, HTML, format and read state functions | 5823 | 27 | 0 |
| Requests | 153 | 8 | 0 |
| Storage, cache and the stored text | 176 | 0 | 0 |
| Tasks and unsaved changes | 86 | 0 | 0 |
| Loading, messages, viewport, error handler, interceptors | 50 | 9 | 0 |
| Components and directives | 198 | 109 | 0 |
| Tab and anchor addresses, SdModalResizable, SdScroll | 26 | 5 | 0 |
| Excel files | 207 | 1 | 0 |
| Other exported functions and constants | 169 | 8 | 0 |

These are the numbers of the last full run. A step of the anchor that depends on the scroll position can count as equal in one run and as an accepted difference in the next.

Each accepted difference has a reason in the scenario file. The [list](../../../docs/parity/known-differences.md#found-side-by-side) says what both libraries do.

## Deviations fixed in React

- SdWindow did not take the focus when it opened, so Escape could not close it before a click inside. The panel was still hidden when it asked for the focus.
- SdStepper: `goTo` ignored `linear` and `editable`.
- SdTabGroup selected another tab when one before it was closed or added.
- SdAnchor marked the section above after a click, when that section ended exactly at the top edge. Angular has the same fault.
- SdConfirmService returned undefined for an optional question without an answer. It now returns empty text, an empty list or null, as Angular does. A radio question has a name for screen readers.
- SdExcelService wrote dates as numbers when a file had dates and other values with the same style.
- SdApiService sent no default `Accept` header, wrote a space as `+`, hid the status of a 200 response that is not JSON, did not read JSON behind the `)]}',` prefix, treated the timeout 0 as no time, and did not share requests with the same parameters in another order.
- `sdSafeHtml` removed more than Angular: the text of form controls and some media and section tags. It also kept `data-*`.
- `sdParseUrl`, `sdMatchesSecureRoute`, the text search and `getNestedValue` answered differently for values of the wrong type.

## Faults seen in Angular

They are in the published Angular source, not in this repository. Nothing was changed there.

- SdAnchor marks the section above after a click and writes it to the address.
- SdTabGroup shows another tab than `selectedIndex` after an earlier tab closes, loses the focus, and opens a disabled tab from a link.
- `sdHref` gives the router a fragment, a mail address or a script as a path.
- SdStepper changes `selectedIndex` when `linear` refuses `goTo`. `errorMessage` of a step has no effect.
- SdSplitter reports the size 0 after a panel snaps shut, and repeats reports.
- Dates in the further sheets of SdExcelService share one style and show as numbers.
- The loading status is always "Loading". A cleared message comes back with the next one.

## CI failures before this change

Three runs in a row failed: 50033200713, 50036777075 and 50120051675. All three were faults of the browser tests, not of the library. In the first two, the tooltip was measured while it still waited outside the page, and the contrast check ran while colors were fading to the dark theme. The fix in 2647817 waited for the fade in one test file only. In the third run the same fade failed in another file, on the buttons behind a question. `e2e/accessibility.ts` now waits for the whole page before every full contrast check of these files.

A repeated run of the three files with eight browsers at once showed one more weak test. "A question stays in place while the pointer is down" pressed while the dialog was still growing. It now waits until the dialog rests. With six browsers at once 48 of 48 runs pass. With fourteen at once some runs only exceed their time.

The tests of the window and the anchor had passed although both had the faults above. They now check the focus after opening and the marked section after scrolling.

## Verification

| Check | Result |
| --- | --- |
| Typecheck, ESLint, and Prettier on the changed files | Clean |
| Unit and component tests | 909 passed in 111 files |
| Packed consumer with strict types and server rendering | Passed |
| Parity manifest, offline | No changes and no errors, 267 verified baselines |
| Chrome, 1366 and 390 pixels | 223 passed, 1 skipped, because a phone has no pointer to hover with. The page service tests passed again after their last change. |
| Side-by-side comparison | No open difference in the nine parts above |

The result of GitHub Actions for this change is not part of this record.

## Remaining work and known issues

- The display components (avatar, badge, button, card, data state, highlight, inform, operator), the modal and the side drawer have not run side by side.
- The file picker and the downloads of SdUtilities were not compared. Excel files were read back by code and not opened in Microsoft Excel.
- An address with a user name and a password was left out of the committed inputs, because the secret scan refuses it. An address with a user name is included.
- The comparison ran in desktop Chrome. Firefox, Safari, touch, screen readers, a real router and a real lost connection have not been tested.
- The React theme has no color ramps such as `--sd-primary-50`. An application that uses them needs other tokens.
- P05-001 needs the error boundary integration. P05-010 stays open for the request options of HttpClient.

## Next task

Add scenarios for the display components, the modal and the side drawer. Then decide on router support for the tab router and the view tabs. Start the table, query bar and query builder only after the owner confirms that the Angular version is final.

## Recovery

Read AGENTS.md, the master plan and the phase files, then compare this record with Git history and the parity manifest. Confirm the remote with git ls-remote. Restore the workspace with npm ci and rerun the affected checks before further changes.
