# Releases

[Publish to npm](../.github/workflows/publish-npm.yml) publishes `@sdcorejs/react` when a maintainer pushes the tag `v<version>` from a commit on `main`. Version 1.0.0 is prepared in the manifests and the changelog. It is not on npm until that tag is pushed. Agents never push a release tag, publish or deploy without the owner's explicit request.

## Set up once, before 1.0.0

1. On npm, the account that releases needs publish rights for the `@sdcorejs` scope and two-factor authentication.
2. npm can set up trusted publishing only for a package that already exists. For the first release only, create a granular access token on npmjs.com with read and write access to `@sdcorejs/react` or the `@sdcorejs` packages and a short expiry. Allow it to publish without a one-time password if npm asks. Save it as the secret `NPM_TOKEN` of the GitHub environment `npm` (Settings → Environments → npm → Environment secrets). Never put the token in a file, a commit or a prompt.
3. In Settings → Environments → `npm`, add required reviewers and allow only tags that match `v*`. The first run creates the environment without protection if it does not exist yet.
4. After 1.0.0 is on npm, revoke the token on npm and delete the `NPM_TOKEN` secret. The workflow warns while it publishes with a token.
5. Right before the next release, open the package settings on npmjs.com, Trusted publishing, GitHub Actions, and enter organization `sdcorejs`, repository `sdcorejs-react`, workflow `publish-npm.yml` and environment `npm`. Every field is case-sensitive. npm expires a new configuration that has not published within two days. Then, under Publishing access, require two-factor authentication and disallow tokens. `repository.url` in the package manifest must stay `git+https://github.com/sdcorejs/sdcorejs-react.git`.

## Release a version

1. On a branch, set `version` in `projects/sdcorejs-react/package.json` and the `@sdcorejs/react` dependency in `showcase/package.json`, run `npm install --package-lock-only`, and add a `## <version>` section to `CHANGELOG.md`. `node scripts/release.mjs plan` checks the three files without publishing.
2. Merge into `main` and wait for Verify React to pass on the merge commit.
3. Optional: in Actions → Publish to npm → Run workflow, choose `main` and keep `dry_run`. The run performs every check below, packs the archive and runs `npm publish --dry-run`.
4. Tag the verified commit and push the tag:

```sh
git tag -a v1.0.0 -m "v1.0.0" <commit on main>
git push origin v1.0.0
```

The workflow then:

- checks that the tag matches the package version, the showcase dependency and a changelog section, and that the commit is on `main`;
- runs `npm ci`, Chromium installation, `npm run verify`, the consumer at React 19.0.0, `npm run test:coverage` and `npm audit --omit=dev`;
- packs the archive once and keeps it with its SHA-256 checksum and the changelog section for 30 days;
- waits for approval of the `npm` environment, checks the checksum and publishes that archive with provenance. A stable version gets the dist-tag `latest`. A prerelease gets its first word, such as `beta` or `rc`;
- confirms that npm serves the same integrity, then creates the GitHub release with the notes, the archive and the checksum.

A failed job can be run again. When npm already has the version with the same archive, the publish step succeeds without publishing. A different archive fails. npm never accepts a version twice, so repair a published mistake with a new patch version. To start over from the tag, run the workflow on the tag with `dry_run` cleared.

After a release, deploy the showcase as below so its header and installation command show the new version, then push a commit with `[check-pages]`.

## GitHub Pages

The project URL is [sdcorejs.github.io/sdcorejs-react/](https://sdcorejs.github.io/sdcorejs-react/). The earlier path under `sdcorejs-reactjs` returns 404 since the repository rename. The site uses fragment routes such as [#start](https://sdcorejs.github.io/sdcorejs-react/#start) and [#button](https://sdcorejs.github.io/sdcorejs-react/#button). Vite emits relative URLs so assets stay under the repository path.

1. Verify the source revision on `codex/core-react-roadmap`. Run `npm ci` and `npm run verify`. The [Pages tests](../e2e/pages.spec.ts) mount the production build at the project path on desktop and mobile.
2. A separate, authorized deployment copies only `showcase/dist/` to the root of `gh-pages`. Keep the empty `.nojekyll` file, HTML, logo, JS and CSS. Exclude source maps, archives and configuration files. Record the source SHA in the deployment commit. Preserve prior deployments in branch history.
3. In repository Settings → Pages, the publishing source for this method is **Deploy from a branch** with `gh-pages` and `/ (root)`. Confirm the deployed SHA in Pages, then load the project URL, the installation guide and an interactive demo. Verify the version and theme after reloading.

After a deployment, include `[check-pages]` in the verification commit message to run the read-only public check on the development branch. The check uses Chromium to visit the fixed project URL on desktop and mobile, confirm HTTP 200, the package version, logo and npm installation command, reload the button demo, click the button, switch themes and load the training form. To run the same check locally after building, use `SDCOREJS_PAGES_LIVE=1 npm run test:e2e -- e2e/pages.spec.ts` from a network with access to the site. Ordinary test runs use local files. The same check verifies date, time and customer action geometry, the scan demo, the separate address label and a single search focus indicator.

Pushing development commits alone does not update Pages. To roll back with approval, verify the previous artifact and restore it with a new deployment commit.

## Development verification

Use Node.js 24, npm 11 and a clean checkout of the exact commit. On Windows, keep LF line endings in that copy, for example with `git -c core.autocrlf=false archive`, because `prettier --check` rejects CRLF. Confirm Chromium is available. Run `npm ci`, `npm run verify`, `npm run test:coverage` and `npm audit --omit=dev`. Run `npm run parity:check -- --live` separately with the trusted Angular checkout. Review the generated declarations, CSS, version, package exports, license, changelog, peer ranges and every new dependency. The consumer verifies SSR, positive and negative TypeScript examples, all import paths, absence of Angular and an isolated utility bundle. Record browser widths and any untested environments.

## Inspect the archive

```sh
npm pack -w @sdcorejs/react --dry-run
npm pack -w @sdcorejs/react
tar -tzf sdcorejs-react-1.0.0.tgz
```

The tarball should contain package.json, README.md, LICENSE, ESM, source maps, declarations and the compiled stylesheet. Keep README.npm.md identical to the package README.md, which npm shows on the package page.

## React version coverage

After `npm run build:lib`, run `npm run test:consumer` for the locked workspace versions and `npm run test:consumer -- --react-floor` for React, React DOM and their declarations at 19.0.0. Each run installs the packed archive in a temporary project and checks import paths, typed usage, static server rendering and removal of UI code from a pure import. These probes cover Ant Design 6.7.4. The full browser suite uses the workspace versions. A consumer result does not establish browser support for every version in a peer range.

## Hosted checks

[Verify React](../.github/workflows/verify.yml) runs on pushes to `main` and the development branch, on pull requests and on a manual dispatch. It checks out without persisted credentials, requests only contents read access, installs the lockfile and Chromium and runs `npm run verify`. Check the exact head SHA and the run conclusion under GitHub Actions.

[Publish to npm](../.github/workflows/publish-npm.yml) reads the repository only while it verifies and packs. Only the publish job can request an OIDC token, and only after the `npm` environment allows it. Only the release job can write the repository, to create the GitHub release. The workflow runs only in this repository.

[Inspect release candidate](../.github/workflows/prepare-release.yml) is the earlier manual inspection. It runs the same checks for an exact commit behind the `release-review` environment and never publishes.
