---
artifact_id: execution-p03-calendar-field
artifact_kind: execution-doc
change_ref: core-react-roadmap
source_spec: .sdcorejs/specs/react/2026-12-15-05-16-core-react-roadmap.md
source_plan: .sdcorejs/plans/react/2026-12-15-05-16-core-react-roadmap.md
commit_policy: with-change
owner: sdcorejs-execute-plan
---
# Development checkpoint · P03-CALENDAR-FIELD

| Field | Value |
| --- | --- |
| Phase | P03 |
| Milestone | P03-CALENDAR-FIELD |
| Tasks | P03-009 |
| Date | 2026-12-16 UTC |
| Branch | codex/core-react-roadmap |
| Previous Git HEAD | f60f2f17df585f58949d2f45ccd392904ba4f206 |
| Angular inventory | 4aa403a16790db3d544f3b005d49a7f01788a25b |

## Completed work

Open the multi-day picker from the input, toggle or overflow action. Fold only while closed. Name chips by their full dates, support keyboard previews and keep validation quiet during selection. Restore focus on Done and Escape and preserve outside click targets.

## Changed files

Chip calendar editor, panel, types, interaction tests, styles and guide. Shared field layout, group lesson showcase, browser scenarios, consumer probes, parity and roadmap.

## Architecture decisions

Use the existing native popover technique for the top layer and a positioned fallback. Keep the panel in the field subtree. Read actual viewport room and cap the panel rather than covering the anchor. A readonly combobox and dedicated icon button both expose the open dialog. Full date names use the provider locale.

## Verification

Verify React 49691898078 passed at 925775e. The first focused suite exposed the missing field contract. Chromium then found a disallowed expanded attribute on a generic textbox and a 419 px dialog overlapping the wrapped anchor on mobile. The combobox and viewport cap passed all six affected tests, followed by 14 desktop and mobile cases with axe, including the previous chip flows. Passed 34 unit checks, typecheck, scoped lint, formatting, both builds, 57 packed imports with SSR and types on React 19.3.1 and live verification with 11 calendar tests.

## Remaining work and known issues

The former labelled button is now a readonly combobox plus an icon button. See the migration note in the guide. Date model transfer, display patterns and the month and year panels are still open.

## Next task

Compare P03-009 normalized field values and model-facing registration across empty, imported and transformed dates. Then implement the shared period navigation contract.

## Recovery

Read AGENTS.md, the master plan and phase file, then compare this record with Git history and the parity manifest. Confirm the remote with git ls-remote and the checkpoint commit with git log -- docs/roadmap/checkpoints/P03-CALENDAR-FIELD.md. Follow the next task above. Restore the locked workspace with npm ci when present and rerun affected checks before further changes.
