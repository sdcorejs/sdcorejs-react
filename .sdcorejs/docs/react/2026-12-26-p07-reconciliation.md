---
artifact_id: execution-p07-reconciliation
artifact_kind: execution-doc
change_ref: react-remaining-port
source_spec: .sdcorejs/specs/react/2026-12-15-05-16-core-react-roadmap.md
source_plan: .sdcorejs/plans/react/2026-12-22-remaining-port.md
commit_policy: with-change
owner: sdcorejs-execute-plan
---
# Development checkpoint · P07-RECONCILIATION

| Field | Value |
| --- | --- |
| Phase | P07 |
| Milestone | P07-004, the last check of the roadmap |
| Tasks | P07-004, P07-031, P07-035, P07-038, P07-039, and the open reviews of P03 to P06 |
| Date | 2026-12-26 UTC |
| Branch | codex/core-react-roadmap |
| Previous Git HEAD | 64e6c9e (batch 7) |
| Angular commit compared | 085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144 |
| Angular inventory | 085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144 (unchanged) |

## Completed work

- Six new files of the [side-by-side comparison](../../../scripts/parity/README.md#compare-side-by-side) run the older components: `display`, `fields`, `query`, `pdf`, `models` and `keycloak`. One mount shows any of them by its name.
- The declarations of all partial symbols were compared with Angular. 111 are the same. The others differ on purpose, with a reason in the manifest.
- The manifest has no planned symbol any more. An entry can now say which properties React leaves out and why, with `leftOutProperties` and `leftOutEvents`. The check refuses a name without a reason.
- The reads for an export say `isExported: true`, as in Angular. This was missing.
- The comparison and the browser tests found these faults in React, and they are repaired:
  - `SdPreviewPdf` told a page twice while the pages scroll, offered no original of a broken file that was given as bytes, and lost letters typed right after Ctrl+F.
  - A single choice of `SdSelect` jumped to the top of a short list.
  - `applySelection()` and `cancel()` of `SdTreeSelect` lost the focus.
  - `SdQueryBar`: `invalidFields()` and `addFilter()` work with fields, `clearAll()` from code applies nothing, and an empty chip that stays says "All" or "Select value".
  - `SdCard`: a number card says that its value did not load, its arrow is an icon, and a loading card has no empty heading. It also shrank to a line where cards fit their content.
- The browser test of the approvals counted grey rows and pressed a key before the screen had changed. It waits now.
- The sample server of the comparison closes every connection, since Chrome itself repeats a 408 on a used one.

## Compared with Angular

| File | Equal steps | Accepted differences |
| --- | --- | --- |
| `access` | 168 | 5 |
| `api` | 153 | 8 |
| `builder` | 362 | 4 |
| `chat` | 140 | 26 |
| `components` | 310 | 116 |
| `contract` | 4,974 | 4 |
| `display` | 245 | 27 |
| `excel` | 207 | 1 |
| `explorer` | 44 | 1 |
| `exports` | 169 | 8 |
| `fields` | 167 | 57 |
| `files` | 57 | 5 |
| `form` | 111 | 13 |
| `generic` | 286 | 7 |
| `keycloak` | 27 | 0 |
| `layout` | 10,965 | 182 |
| `links` | 31 | 0 |
| `models` | 68 | 7 |
| `page` | 58 | 8 |
| `patterns` | 113 | 2 |
| `pdf` | 27 | 46 |
| `picture` | 141 | 18 |
| `planning` | 465 | 33 |
| `printing` | 89 | 6 |
| `query` | 37 | 38 |
| `storage` | 227 | 0 |
| `table` | 178 | 16 |
| `tabs` | 50 | 11 |
| `tree` | 93 | 5 |
| `views` | 200 | 5 |
| `work` | 100 | 0 |
| `writing` | 210 | 14 |
| All 275 scenarios | 20,472 | 673 |

No difference without a reason is left. Some scenarios stopped or answered too early while the computer was fully loaded, and ran again to the end. The [known differences](../../../docs/parity/known-differences.md) list what was accepted.

## Result

| Status in the manifest | Symbols |
| --- | --- |
| Verified | 1,093 |
| Angular only, with a reason | 387 |
| Partial | 2, `SdTable` and `SdTree`, until the owner accepts their review |

## Verification

| Check | Result |
| --- | --- |
| Unit tests, Node 24 | 3,225 tests in 262 files pass on the final state, from a fresh installation |
| Packed library in a fresh application | passes |
| Browser tests, desktop and mobile | 502 tests: 477 pass and 23 do not apply to the size of the screen. Two did not see their page in time while the computer was fully loaded, and passed twice when they ran again alone |
| Lint, format, types, build | pass |
| Parity, offline and against Angular `085d4788d` | 1,093 verified baselines, no errors, no changes in the inventory |
| Screenshots | query bar and number card, desktop and phone, light and dark |

Not tested: a real Keycloak server, React Router, a real map or AI service, a printer, screen readers, Safari, Firefox and touch on a real phone.

## Found by CI while the batches were merged

The batches from 2 on had only run on one computer before. CI found the following on 2026-12-27, and each repair went to `main` with its batch:

- `package-lock.json` missed the entry of the showcase and the peer dependencies for Tiptap since batch 6, so `npm ci` refused it. The earlier checks here used packages that were installed already. No version changed.
- `SdPreviewPdf` lost letters typed right after Ctrl+F. The repair of this step went to batch 2.
- Seven unit tests looked at a dialog that was still fading in.
- Five browser tests went on before the page was ready: the reset of the table settings, two saves of the image editor within 300 ms, the last row of a long `SdSelect`, a tap on a calendar that still scrolled, and the keys of the approval screen. The reasons for the first and the third are assumptions: they did not show again on a local computer.
- A run reached the limit of 25 minutes. The owner allowed 45.

## Recovery

This completes the roadmap apart from what the owner decides: the review of the table and the tree, the merge of the batches and the release of 1.0.0. To port later Angular changes, diff `085d4788d..HEAD` in the Angular repository.
