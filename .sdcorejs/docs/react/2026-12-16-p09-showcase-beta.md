---
artifact_id: execution-p09-showcase-beta
artifact_kind: execution-doc
change_ref: core-react-roadmap
source_spec: .sdcorejs/specs/react/2026-12-15-05-16-core-react-roadmap.md
source_plan: .sdcorejs/plans/react/2026-12-15-05-16-core-react-roadmap.md
commit_policy: with-change
owner: sdcorejs-execute-plan
---
# Development checkpoint · P09-SHOWCASE-BETA

| Field | Value |
| --- | --- |
| Phase | P09 |
| Milestone | P09-SHOWCASE-BETA |
| Tasks | P09-002 · requested beta preview |
| Date | 2026-12-16 UTC |
| Branch | codex/core-react-roadmap |
| Previous Git HEAD | c97fa60aa574e2c34ef7fed9144942f363b80419 |
| Angular inventory | 4aa403a16790db3d544f3b005d49a7f01788a25b |

## Completed work

Prepared the @sdcorejs/react 0.1.0-beta.0 showcase for GitHub Pages. The package version drives the visible desktop and mobile label and the local installation instructions. The published site is limited to the static showcase.

## Changed files

Updated the package and workspace versions, lockfile, Vite base and metadata, application header, start guide, empty .nojekyll marker, Pages regression, READMEs, changelog and release documentation. No public component contract changed.

## Architecture decisions

Use relative asset URLs and fragment navigation. A separately authorized static deployment uses the root of gh-pages and records the source SHA. The development workflow and default branch stay unchanged. This deployment grants no npm release or stable API approval.

## Verification

Clean npm ci, typecheck, lint, formatting, all 611 unit tests, both builds, the 57-entry React 19.3.1 packed consumer including SSR and types, and offline parity passed. Both new Chromium Pages cases passed. The production site also passed a static server smoke test at 320, 390, 820 and 1366 pixels covering the interactive button, dark theme, setup guide, lazy booking form, refresh and customer table. The first probe reloaded during chunk transfer. Waiting for the form to render before refreshing removed those aborted requests. All 18 HTML references resolve inside the 30-file output.

## Remaining work and known issues

The integration returned HTTP 403 for creating Pages via the REST API. Check the branch deployment, actual Pages status and public URL independently. This pre-deployment record does not assert a live site, hosted checks or a completed release audit. P09-005 remains open.

## Next task

Confirm the source and artifact SHAs, verification jobs and hosted routes as described in docs/release.md. For development resume P03-021 from P03-RADIO-VERIFIED. Keep the existing parity baselines.

## Recovery

Read AGENTS.md, the master plan and phase file, then compare this record with Git history and the parity manifest. Confirm the remote with git ls-remote and the checkpoint commit with git log -- docs/roadmap/checkpoints/P09-SHOWCASE-BETA.md. Follow the next task above. Restore the locked workspace with npm ci when present and rerun affected checks before further changes.
