# Beta showcase and release preparation

The `0.1.0-beta.0` showcase demonstrates the current API. The package remains **unpublished on npm**. The development and review workflows have read-only repository access. A successful run does not authorize a release.

## GitHub Pages

The project URL is [sdcorejs.github.io/sdcorejs-reactjs/](https://sdcorejs.github.io/sdcorejs-reactjs/). The site uses fragment routes such as [#start](https://sdcorejs.github.io/sdcorejs-reactjs/#start) and [#button](https://sdcorejs.github.io/sdcorejs-reactjs/#button). Vite emits relative URLs so assets stay under the repository path.

1. Verify the source revision on `codex/core-react-roadmap`. Run `npm ci` and `npm run verify`. The [Pages tests](../e2e/pages.spec.ts) mount the production build at the project path on desktop and mobile.
2. A separate, authorized deployment copies only `showcase/dist/` to the root of `gh-pages`. Keep the empty `.nojekyll` file, HTML, logo, JS and CSS. Exclude source maps, archives and configuration files. Record the source SHA in the deployment commit. Preserve prior deployments in branch history.
3. In repository Settings → Pages, the publishing source for this method is **Deploy from a branch** with `gh-pages` and `/ (root)`. Confirm the deployed SHA in Pages, then load the project URL, the installation guide and an interactive demo. Verify the version and theme after reloading.

After a deployment, include `[check-pages]` in the verification commit message to run the read-only public check on the development branch. The check uses Chromium to visit the fixed project URL on desktop and mobile, confirm HTTP 200, the package version, logo and tarball name, reload the button demo, click the button, switch themes and load the training form. To run the same check locally after building, use `SDCOREJS_PAGES_LIVE=1 npm run test:e2e -- e2e/pages.spec.ts` from a network with access to the site. Ordinary test runs use local files. The same check verifies date, time and customer action geometry, the scan demo, the separate address label and a single search focus indicator.

Pushing development commits alone does not update Pages. To roll back with approval, verify the previous artifact and restore it with a new deployment commit.

## Development verification

Use Node.js 24, npm 11 and a clean checkout of the exact commit. On Windows, keep LF line endings in that copy, for example with `git -c core.autocrlf=false archive`, because `prettier --check` rejects CRLF. Confirm Chromium is available. Run `npm ci`, `npm run verify`, `npm run test:coverage` and `npm audit --omit=dev`. Run `npm run parity:check -- --live` separately with the trusted Angular checkout. Review the generated declarations, CSS, version, package exports, license, changelog, peer ranges and every new dependency. The consumer verifies SSR, positive and negative TypeScript examples, all import paths, absence of Angular and an isolated utility bundle. Record browser widths and any untested environments.

## Inspect the archive

```sh
npm pack -w @sdcorejs/react --dry-run
npm pack -w @sdcorejs/react
tar -tzf sdcorejs-react-0.1.0-beta.0.tgz
```

The tarball should contain package.json, README.md, LICENSE, ESM, source maps, declarations and the compiled stylesheet. Review all files before distributing. Keep README.npm.md identical to the package README.md. Check package behavior from an independent consumer. Never use the unpublished name as evidence of a registry release.

## Separate release decision

The manual preparation workflow requires the exact expected commit and an explicit confirmation. Its release-review environment is a separate place for maintainers to require reviewers. A repository administrator must verify the actual review rules before relying on that environment. The job only tests and inspects a dry run. It never publishes, merges, tags, deploys or uploads the package.

Obtain separate authorization for any release. Resolve or explicitly scope compatibility gaps, verify the supported React and Ant Design matrix, review migrations and consult [the readiness record](roadmap/PHASE-09-RELEASE.md). Recheck the immutable candidate SHA immediately before any approved operation. If verification fails, preserve the candidate and its logs, repair in a new commit and repeat all checks.

## React version coverage

After `npm run build:lib`, run `npm run test:consumer` for the locked workspace versions and `npm run test:consumer -- --react-floor` for React, React DOM and their declarations at 19.0.0. Each run installs the packed archive in a temporary project and checks import paths, typed usage, static server rendering and removal of UI code from a pure import. These probes cover Ant Design 6.7.4. The full browser suite uses the workspace versions. A consumer result does not establish browser support for every version in a peer range.

## Hosted checks

[Verify React](../.github/workflows/verify.yml) runs on pushes to the development branch, pull requests and a manual dispatch. It checks out without persisted credentials, requests only contents read access, installs the lockfile, installs Chromium and runs `npm run verify`. Check the exact head SHA and the run conclusion under GitHub Actions. A local passing suite and a confirmed remote SHA do not establish a passing hosted run.

[Inspect release candidate](../.github/workflows/prepare-release.yml) has only a manual trigger. It checks the boolean approval and expected commit SHA before using the release-review environment. It also runs the minimum React consumer, coverage, production audit and dry run. Dispatch in GitHub requires a workflow present on the default branch, so an unmerged development workflow may not be available in the Actions UI. No default-branch change or environment protection setting is applied by this repository change.
