---
artifact_id: execution-p03-number-verified
artifact_kind: execution-doc
change_ref: core-react-roadmap
source_spec: .sdcorejs/specs/react/2026-12-15-05-16-core-react-roadmap.md
source_plan: .sdcorejs/plans/react/2026-12-15-05-16-core-react-roadmap.md
commit_policy: with-change
owner: sdcorejs-execute-plan
---
# Development checkpoint · P03-NUMBER-VERIFIED

| Field | Value |
| --- | --- |
| Phase | P03 |
| Milestone | P03-NUMBER-VERIFIED |
| Tasks | P03-017 |
| Date | 2026-12-16 UTC |
| Branch | codex/core-react-roadmap |
| Previous Git HEAD | 4d7b463087943b05ef4200297e88b2ea2e22810c |
| Angular inventory | 4aa403a16790db3d544f3b005d49a7f01788a25b |

## Completed work

Closed the numeric editor review. Printable keys respect grouping, sign and precision before insertion. Invalid composition retains trailing zeroes. A new model or edit policy retires stale input. The ref reports the IDs, display states, regex and actual focus. Static labels support a custom renderer.

## Changed files

Changed SdInputNumber, the numeric adapter and public types, guide, editing tests, inline budget example, Chromium and package probes. Updated Angular comparison records, differences and the phase and master plans.

## Architecture decisions

Keep a draft with the original display and model context for each composition. Ignore superseded IME input. Restore exact text on rejection. Preserve native modifier shortcuts. Compare the current display against the v19 pattern before automatic regrouping. Parent rewrites do not emit a change.

## Verification

Five new editing checks initially failed. Two more reproduced a lost decimal suffix and a stale composing input. All now pass. Compared 18 patterns, 136782 printable key decisions, 588 paste actions and 128 condition choices with isolated Angular 19.2.21 at the inventory revision. No differences in those matrices. Scoped lint, typecheck, build, 90 focused unit tests, 22 live parity tests, 28 Chromium cases and the 57-entry package consumer passed. Corrected an escaping error in the SSR consumer assertion before the final run.

## Remaining work and known issues

React suppresses unchanged numeric callbacks and leaves native shortcuts available. Explicit clears mark an edited field dirty, filter clears retain the prior dirty flag. Inline conditions remain accessible. Tests simulate composition and clipboard events without a physical IME or OS clipboard. Numbers use JavaScript precision.

## Next task

P03-018 is already complete. Continue P03-019 with shared form models and their public entry points. Revisit P03-006 and P03-023 before closing Forms.

## Recovery

Read AGENTS.md, the master plan and phase file, then compare this record with Git history and the parity manifest. Confirm the remote with git ls-remote and the checkpoint commit with git log -- docs/roadmap/checkpoints/P03-NUMBER-VERIFIED.md. Follow the next task above. Restore the locked workspace with npm ci when present and rerun affected checks before further changes.
