---
artifact_id: execution-p03-scan-camera
artifact_kind: execution-doc
change_ref: core-react-roadmap
source_spec: .sdcorejs/specs/react/2026-12-15-05-16-core-react-roadmap.md
source_plan: .sdcorejs/plans/react/2026-12-15-05-16-core-react-roadmap.md
commit_policy: with-change
owner: sdcorejs-execute-plan
---
# Development checkpoint · P03-SCAN-CAMERA

| Field | Value |
| --- | --- |
| Phase | P03 |
| Milestone | P03-SCAN-CAMERA |
| Tasks | P03-021 scan input camera, keyboard and cancellation |
| Date | 2026-12-16 UTC |
| Branch | codex/core-react-roadmap |
| Previous Git HEAD | 156d9424c70e01250de24fe1348b3c589cbc4778 |
| Angular inventory | 4aa403a16790db3d544f3b005d49a7f01788a25b |

## Completed work

Improved scan input cancellation, keyboard handling and camera support detection. Ant actions use the shared keyboard outline. Kept the control partial pending hardware checks.

## Changed files

The scan module, camera tests, scan guide, e2e/scan-input.spec.ts, angular parity, known differences and Forms roadmap cover this scope.

## Architecture decisions

Compared the unchanged v19 scan module between 81176b46ae4ce4642163adc8b62b9a67483c4be8 and 4aa403a16790db3d544f3b005d49a7f01788a25b. See the [source and behavior matrix](https://github.com/sdcorejs/sdcorejs-react/blob/782ef04/projects/sdcorejs-react/forms/scan-input/sd-scan-input.md#camera-and-keyboard-checks). Probe failures report unsupported. Permission errors originate in device access. Foreground checks take precedence over a late background answer. An early close restores the ref target even if a dialog has yet to appear. Native entry avoids automatic capitalization and correction. Ant buttons retain their own hover and pressed appearance.

## Verification

Before the change three camera regressions failed. Browser checks caught missing keyboard attributes and a low-contrast button indicator. After the change npm run verify passed type checking, lint, formatting, 618 tests, builds, packed consumer, offline parity and 152 Chromium cases. The React 19.0 consumer checked 57 entry points, types and SSR. A separate sweep checked 47 pages on desktop and phone with both themes. No document overflow, browser errors or selected axe violations were detected in 188 checks. Live reference inventory comparison passed. The v19 detector script matched 15 declarations, 13 formats and 102 scenarios.

Applied sdcorejs-design and sdcorejs-review on /#scan-input with short and long codes, desktop 1366 and mobile 390 in both themes. Reviewed rest, hover, held press, Tab and Shift+Tab, selected mode, accepted and rejected feedback. The button indicator against the field surface went from 2.25 to 6.29 in light mode and 2.08 to 10.92 in dark mode. The sdcorejs-agent UI check passed with 52 browser captures and a stylesheet review. A separate local Chromium consumer supplied a simulated decoder and canvas video. In both themes at 320, 390 and 1366 px, checked switching, Escape to input and camera-only trigger, manual entry, denied access and stopped video tracks. The camera dialog originally clipped the first action outline. Added inline room for the full outline and rechecked its geometry and screenshots. The public showcase remains camera-off.

A read-only P03-022 check on /#segmented constrained the track to 130 px and tested ten horizontal navigation steps across LTR and RTL at each of 320, 390 and 1366 px in both themes. All 60 preserved the visible outline and document scroll position. Vertical navigation, multiple selection and form state need their own review.

The preceding UI review shipped from 156d9424c70e01250de24fe1348b3c589cbc4778 to gh-pages b077d985baaae7202319370f98cd9e455909ec98. All 30 files matched the GitHub artifact. Verify React 49726100717 passed 148 browser cases plus two live Pages cases. Deployment 8590572663 succeeded. These results apply to that revision only.

## Remaining work and known issues

Physical scanners, camera hardware, sound and vibration remain unverified. Real Safari and Firefox are outside the Chromium checks. No component baseline promotion or npm publication. GitHub repository ID 1220483318 still resolves to sdcorejs/sdcorejs-reactjs at comparison time. The requested rename to sdcorejs/sdcorejs-react needs repository administration write access, which the integration lacks. Preserve @sdcorejs/react and check the canonical name before refreshing links.

## Next task

Review P03-022 segmented against v19, then P03-023 select. Track scan device verification separately.

## Recovery

Read AGENTS.md, the master plan and phase file, then compare this record with Git history and the parity manifest. Confirm the remote with git ls-remote and the checkpoint commit with git log -- docs/roadmap/checkpoints/P03-SCAN-CAMERA.md. Follow the next task above. Restore the locked workspace with npm ci when present and rerun affected checks before further changes.
