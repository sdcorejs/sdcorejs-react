---
artifact_id: execution-p09-pages-visual-language
artifact_kind: execution-doc
change_ref: core-react-roadmap
source_spec: .sdcorejs/specs/react/2026-12-15-05-16-core-react-roadmap.md
source_plan: .sdcorejs/plans/react/2026-12-15-05-16-core-react-roadmap.md
commit_policy: with-change
owner: sdcorejs-execute-plan
---
# Development checkpoint · P09-PAGES-VISUAL-LANGUAGE

| Field | Value |
| --- | --- |
| Phase | P09 |
| Milestone | P09-PAGES-VISUAL-LANGUAGE |
| Tasks | P09-002 and P09-004 · showcase update |
| Date | 2026-12-18 UTC |
| Branch | codex/core-react-roadmap |
| Previous Git HEAD | 24b3c69fb0152850a5d131834e61f1a7c6a5ee87 |
| Angular inventory | 4aa403a16790db3d544f3b005d49a7f01788a25b |

## Completed work

The owner asked for this deployment on 2026-12-18. Merging the work into `main` had not changed the public site, because Pages serves the `gh-pages` branch and only a separate deployment commit updates it.

Deployed the [showcase](https://sdcorejs.github.io/sdcorejs-reactjs/) from `main` at c7eb43d76c16b106bed03edf11f0315f7881c9dc, the merge of pull request 2. That commit has the same tree as 24b3c69fb0152850a5d131834e61f1a7c6a5ee87 on this branch, which passed Verify React. The static branch commit is 3c2c7ba262b80e595a8b38c2a250954a4708d8eb. [Pages run 50255179803](https://github.com/sdcorejs/sdcorejs-reactjs/actions/runs/50255179803) built, reported and deployed it.

The previous deployment, c01233855dac06e04d9c8924c2cb264f9938b4d9, came from 36b47d959b77b83c72dba14f193d47e605a3c4d8, before the visual language. The public site now shows the SD visual language, the layout components of P04 and the services of P05. The package version is still 0.1.0-beta.0.

## Changed files

`gh-pages` holds the 63 files of `showcase/dist`: the page, 33 scripts, 3 stylesheets, the logo, 24 IBM Plex Sans font files and `.nojekyll`. It has no source maps. Compared with the previous deployment, 56 files were added, 23 removed, 3 renamed and 1 changed. The commit was a fast-forward, so earlier deployments stay in the branch history.

On this branch, this follow-up adds the checkpoint and this record, points the master plan, the release phase and the visual language handoff at them, and adds a note on line endings to the [release guide](../../../docs/release.md#development-verification). The library, the showcase source, `main` and the release branches are unchanged.

## Verification

The source was exported from Git with `core.autocrlf=false` into an empty folder, and `npm ci --offline` restored the locked dependencies from the local cache. With Node.js 24.22.1, `npm run verify` passed: typecheck, lint, formatting, 909 unit tests in 111 files, both builds, the consumer probe with React 19.3.1 and Ant Design 6.7.4, the offline parity check, and 223 Chromium tests. One mobile test was skipped by design, because a touch screen has no hover. The Pages test passed on desktop and mobile against the local project mount. The browser was Chromium headless shell 1243 through `CHROMIUM_PATH`, because the shell that Playwright 1.66.0 expects was not installed.

Each staged file on `gh-pages` was byte-identical to the build output. After the Pages run, all 62 served files on the public site were byte-identical to the build, and `.nojekyll` is not served. The public Pages test, run with `SDCOREJS_PAGES_LIVE=1`, passed on desktop and mobile.

A first export kept the Windows CRLF line endings, and `prettier --check` failed on 529 files. That was an export problem, not a source problem. The second export used LF and passed.

## Later deployment

Later the same day the owner chose a soft focus ring for text editors, and asked to deploy it. The site now serves deef0be64e2cdaecd0fe7f3f64ef1c6c05bcd444 on this branch through the static branch commit 24cb396dd8e6f974967151ef7a229103409ef8a9. [Pages run 50274347570](https://github.com/sdcorejs/sdcorejs-reactjs/actions/runs/50274347570) built, reported and deployed it. That source is not on `main` yet.

`npm run verify` passed on a clean LF copy of the source with Node.js 24.22.1: 909 unit tests and 227 Chromium tests, with the same skipped touch test. [Verify React](https://github.com/sdcorejs/sdcorejs-reactjs/actions/runs/50271702625) passed on the source commit. The deployment changed 19 of the 63 files. All 62 served files on the public site were byte-identical to the build, and the public Pages test, which now expects the soft ring on the table search, passed on desktop and mobile.

## Remaining work and known issues

This deployment did not run `npm run test:coverage`, `npm audit --omit=dev`, the React 19.0.0 consumer probe or the live parity check. It did not test other browsers. The public check in Verify React passed in [run 50256642978](https://github.com/sdcorejs/sdcorejs-reactjs/actions/runs/50256642978) on the push of this record. No npm release, tag or further merge was requested. P09-005 remains open.

## Next task

Add scenarios for the display components, the modal and the side drawer. Then decide on router support for the tab router and the view tabs. Start the table, query bar and query builder only after the owner confirms that the Angular version is final. A further showcase update needs another explicit request.

## Recovery

Read AGENTS.md, the master plan and the phase files, then compare this record with Git history. Confirm the deployed commit with `git ls-remote origin refs/heads/gh-pages` and the latest Pages build in the repository settings. To roll back, verify the previous build and restore it with a new deployment commit, as the [release guide](../../../docs/release.md#github-pages) describes.
