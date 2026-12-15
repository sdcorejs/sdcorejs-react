# Alpha verification and release preparation

Current state is **unreleased**. Only the preparation steps below are automated. The workflows have read-only repository access and no publishing credentials. A successful run does not authorize a release.

## Development verification

Use Node.js 24, npm 11 and a clean checkout of the exact commit. Confirm Chromium is available. Run `npm ci`, `npm run verify`, `npm run test:coverage` and `npm audit --omit=dev`. Run `npm run parity:check -- --live` separately with the trusted Angular checkout. Review the generated declarations, CSS, version, package exports, license, changelog, peer ranges and every new dependency. The consumer verifies SSR, positive and negative TypeScript examples, all import paths, absence of Angular and an isolated utility bundle. Record browser widths and any untested environments.

## Inspect the archive

```sh
npm pack -w @sdcorejs/react --dry-run
npm pack -w @sdcorejs/react
tar -tzf sdcorejs-react-0.1.0-alpha.0.tgz
```

The tarball should contain package.json, README.md, LICENSE, ESM, source maps, declarations and the compiled stylesheet. Review all files before distributing. Keep README.npm.md identical to the package README.md. Check package behavior from an independent consumer. Never use the unpublished name as evidence of a registry release.

## Separate release decision

The manual preparation workflow requires the exact expected commit and an explicit confirmation. Its release-review environment is a separate place for maintainers to require reviewers. A repository administrator must verify the actual review rules before relying on that environment. The job only tests and inspects a dry run. It never publishes, merges, tags, deploys or uploads the package.

Obtain separate authorization for any release. Resolve or explicitly scope compatibility gaps, verify the supported React and Ant Design matrix, review migrations and consult [the readiness record](roadmap/PHASE-09-RELEASE.md). Recheck the immutable candidate SHA immediately before any approved operation. If verification fails, preserve the candidate and its logs, repair in a new commit and repeat all checks.
