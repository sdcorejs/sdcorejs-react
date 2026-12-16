---
artifact_id: execution-p03-date-inline
artifact_kind: execution-doc
change_ref: core-react-roadmap
source_spec: .sdcorejs/specs/react/2026-12-15-05-16-core-react-roadmap.md
source_plan: .sdcorejs/plans/react/2026-12-15-05-16-core-react-roadmap.md
commit_policy: with-change
owner: sdcorejs-execute-plan
---
# Development checkpoint · P03-DATE-INLINE

| Field | Value |
| --- | --- |
| Phase | P03 |
| Milestone | P03-DATE-INLINE |
| Tasks | P03-010 |
| Date | 2026-12-16 UTC |
| Branch | codex/core-react-roadmap |
| Previous Git HEAD | c5686f3d76f7ca3ede676ef33de2e84a4728fabe |
| Angular inventory | 4aa403a16790db3d544f3b005d49a7f01788a25b |

## Completed work

Keep the inline date visible and open a separate calendar action with Enter, Space or the date text. Preserve links, support renderLabel, attach hidden validation and restore focus after clear and calendar selection.

## Changed files

Date field, component, Sass, tests, module guide, datetime prop exclusion, packed consumer, showcase and browser cases, manifest and roadmap.

## Architecture decisions

Use a visible button beside the display and a hidden native input for display text. The editor and form model retain their own representations. Disabled or readonly inline dates are static. The date-time picker retains the previous public props.

## Verification

Three regression scenarios failed before implementation and then passed. 96 focused unit checks, 24 Chromium cases with axe, TypeScript, ESLint, formatting, both builds and 57 consumer entries including SSR and declarations passed. Live verification matched Angular 4aa403a and passed 58 mapped checks. Browser checks target the displayed text with mouse and touch coordinates.

## Remaining work and known issues

The verified date picker scenarios use emulated devices. Inline condition changes can still hide the condition when the input locks. The whole date package remains partial.

## Next task

Review P03-010 no-data condition locking and switching back from an inline date. Check model timing and parent writes before reviewing the package.

## Recovery

Read AGENTS.md, the master plan and phase file, then compare this record with Git history and the parity manifest. Confirm the remote with git ls-remote and the checkpoint commit with git log -- docs/roadmap/checkpoints/P03-DATE-INLINE.md. Follow the next task above. Restore the locked workspace with npm ci when present and rerun affected checks before further changes.
