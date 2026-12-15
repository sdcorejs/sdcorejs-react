---
artifact_id: execution-p08-pdf-catalogs
artifact_kind: execution-doc
change_ref: core-react-roadmap
source_spec: .sdcorejs/specs/react/2026-12-15-05-16-core-react-roadmap.md
source_plan: .sdcorejs/plans/react/2026-12-15-05-16-core-react-roadmap.md
commit_policy: with-change
owner: sdcorejs-execute-plan
---
# Development checkpoint · P08-PDF-CATALOGS

| Field | Value |
| --- | --- |
| Phase | P08 |
| Milestone | P08-PDF-CATALOGS |
| Tasks | P08-004, P02-004 and P07-031 tracking |
| Date | 2026-12-15 UTC |
| Branch | codex/core-react-roadmap |
| Previous Git HEAD | 0250c68320bc256ab51b9f0d2004ec0309c9829c |
| Angular inventory | 4aa403a16790db3d544f3b005d49a7f01788a25b |

## Completed work

Compared 81176b46ae4ce4642163adc8b62b9a67483c4be8 through 4aa403a16790db3d544f3b005d49a7f01788a25b. Added two localizable PDF toolbar labels to five typed catalogs. The inventory now has 1,463 exported symbols including SdPdfTextLayer. The 105 component identities and all 58 verified source revisions stay unchanged.

## Changed files

Updated the catalog modules, React translation and consumer tests, provider guide, inventory, manifest, component tracker and phase notes.

## Architecture decisions

The two upstream commits change the PDF preview, its tokens and related documentation, plus five message files. The shared graph includes all tasks via the root. The canonical forms directory and AGENTS.md have an empty diff. Keep the optional PDF.js text layer, browser adapter, component method and styles with P07-031.

## Verification

Five new tests reproduced missing translations. All 47 catalog, provider and parity cases then passed. Parsed and compared all 8,720 literal key/value pairs. Passed typecheck, lint, formatting, library build, packed consumer including SSR and declarations, offline and live parity. Cloud and package inventories agree on all component identities and 118 entries.

## Remaining work and known issues

P07-031 remains planned. The snapshot moves the comparison anchor for unverified rows only. Progress stays at 34 of 167 tasks.

## Next task

Resume P03-006 composition and model timing, then compare virtual list keyboard behavior and offscreen label refresh in P03-006 and P03-023.

## Recovery

Read AGENTS.md, the master plan and phase file, then compare this record with Git history and the parity manifest. Confirm the remote with git ls-remote and the checkpoint commit with git log -- docs/roadmap/checkpoints/P08-PDF-CATALOGS.md. Follow the next task above. Restore the locked workspace with npm ci when present and rerun affected checks before further changes.
