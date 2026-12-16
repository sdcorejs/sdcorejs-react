---
artifact_id: execution-p09-pages-deployed
artifact_kind: execution-doc
change_ref: core-react-roadmap
source_spec: .sdcorejs/specs/react/2026-12-15-05-16-core-react-roadmap.md
source_plan: .sdcorejs/plans/react/2026-12-15-05-16-core-react-roadmap.md
commit_policy: with-change
owner: sdcorejs-execute-plan
---
# Development checkpoint · P09-PAGES-DEPLOYED

| Field | Value |
| --- | --- |
| Phase | P09 |
| Milestone | P09-PAGES-DEPLOYED |
| Tasks | P09-002 and P09-004 · beta deployment follow-up |
| Date | 2026-12-16 UTC |
| Branch | codex/core-react-roadmap |
| Previous Git HEAD | 38264d2643a52cb2ca28f9fbdab519b2ed9e832b |
| Angular inventory | 4aa403a16790db3d544f3b005d49a7f01788a25b |

## Completed work

Deployed the [0.1.0-beta.0 showcase](https://sdcorejs.github.io/sdcorejs-reactjs/) from source 38264d2643a52cb2ca28f9fbdab519b2ed9e832b using the static branch commit 602982e6d2479450edb30994bc301b8fb170a52f. [GitHub Pages](https://github.com/sdcorejs/sdcorejs-reactjs/actions/runs/49717530470) reported successful build, reporting and deployment. The site is public and requires HTTPS.

## Changed files

Only the 30 static files are on gh-pages. This follow-up extends the Pages regression, adds the opt-in public check to Verify React and records the deployment. It leaves the site content, library, main and release branches unchanged.

## Architecture decisions

The first push of the static site established the Pages source at gh-pages root. Future development pushes do not deploy it. Reuse the same Playwright checks for a local project mount and the public site. Only a marked verification push to the project development branch runs the public check in CI. The workflow keeps read-only repository permissions and has no publication step.

## Verification

The [source check](https://github.com/sdcorejs/sdcorejs-reactjs/actions/runs/49717438508) passed. Local verification passed all 611 unit and 130 Chromium tests. Both React 19.0.0 and 19.3.1 consumer probes passed with 57 entries, types and SSR. Live and offline parity checks reported no errors, with 92 verified baselines. Production dependency audit returned zero vulnerabilities. The Git trees matched and all 30 files inside GitHub Pages artifact 16962632385 were byte-identical to the tested output. The ZIP SHA-256 was 0505355c9c5209e79f140928bd80e03f3b7d9373bc2ab399f25228851bfc2869. The extended local Pages checks passed twice per viewport, plus typecheck, focused lint, formatting, workflow guards and Cloud verification.

## Remaining work and known issues

The Cloud network limits direct requests to the public host. The Pages deployment succeeded independently. For live browser evidence, check the step named Check the deployed GitHub Pages showcase in the Verify React run for this follow-up. No npm release, tag or merge was requested. P09-005 remains open.

## Next task

Resume P03-021 from P03-RADIO-VERIFIED for further library work. Consult docs/release.md for an explicitly requested showcase update.

## Recovery

Read AGENTS.md, the master plan and phase file, then compare this record with Git history and the parity manifest. Confirm the remote with git ls-remote and the checkpoint commit with git log -- docs/roadmap/checkpoints/P09-PAGES-DEPLOYED.md. Follow the next task above. Restore the locked workspace with npm ci when present and rerun affected checks before further changes.
