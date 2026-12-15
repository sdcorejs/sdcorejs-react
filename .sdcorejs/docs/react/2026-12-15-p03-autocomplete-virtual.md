---
artifact_id: execution-p03-autocomplete-virtual
artifact_kind: execution-doc
change_ref: core-react-roadmap
source_spec: .sdcorejs/specs/react/2026-12-15-05-16-core-react-roadmap.md
source_plan: .sdcorejs/plans/react/2026-12-15-05-16-core-react-roadmap.md
commit_policy: with-change
owner: sdcorejs-execute-plan
---
# Development checkpoint · P03-AUTOCOMPLETE-VIRTUAL

| Field | Value |
| --- | --- |
| Phase | P03 |
| Milestone | P03-AUTOCOMPLETE-VIRTUAL |
| Tasks | P03-006 |
| Date | 2026-12-15 UTC |
| Branch | codex/core-react-roadmap |
| Previous Git HEAD | eafb1c0cf51bc790a2489c3e33551e171d1c81ec |
| Angular inventory | 4aa403a16790db3d544f3b005d49a7f01788a25b |

## Completed work

Autocomplete virtual lists now expose a bounded set of accessible options. The first Down reaches row zero, Up wraps to the last row, disabled rows cannot commit and query edits reset the cursor. A showcase example offers 10,000 products.

## Changed files

VirtualOptions and styles under forms/select, autocomplete adapter, guide, tests, product lookup, browser checks, parity matrix and roadmap.

## Architecture decisions

Use the public Ant popupRender slot. Keep the editor focus and collision handling in Ant, resolve the list id from the combobox ARIA relation and render six rows plus a buffer. Position and set size describe the full filtered set. Invoke custom renderers only for mounted rows. The ordinary list retains its 100-row local cap.

## Verification

Two of three new tests failed on the previous implementation. It invoked renderItem 20,000 times during initial render and focus. The new regression check requires fewer than 100 calls. All 50 selection tests passed. Verified strict typecheck, scoped ESLint, formatting, live parity, builds and the 57-entry packed consumer. Four desktop and mobile Playwright runs verified composition and virtual keyboard behavior including actual 40 px rows, scroll position, disabled choices, focus, pointer selection, overflow and axe.

## Remaining work and known issues

Virtualization bounds the rendered rows. Data indexing and filtering still process the source array. Keep P03-006 partial pending inline and template review.

## Next task

Continue P03-023. Check open and closed navigation, PageDown, disabled rows, multi-selection, Ctrl+A and offscreen labels after empty and rejected VALUE reads.

## Recovery

Read AGENTS.md, the master plan and phase file, then compare this record with Git history and the parity manifest. Confirm the remote with git ls-remote and the checkpoint commit with git log -- docs/roadmap/checkpoints/P03-AUTOCOMPLETE-VIRTUAL.md. Follow the next task above. Restore the locked workspace with npm ci when present and rerun affected checks before further changes.
