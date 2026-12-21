# Development checkpoint · P09-RELEASE-1.0.0

[Execution, evidence and recovery](../../../.sdcorejs/docs/react/2026-12-21-p09-release-1-0-0.md)

On 2026-12-21 the owner renamed the repository from `sdcorejs/sdcorejs-reactjs` to `sdcorejs/sdcorejs-react` and asked to prepare CI/CD for publishing `@sdcorejs/react` 1.0.0. The package version is now 1.0.0, and `CHANGELOG.md` has a 1.0.0 section. The new [Publish to npm](../../../.github/workflows/publish-npm.yml) workflow publishes when a maintainer pushes the tag `v1.0.0` from a commit on `main`. The [release guide](../../release.md) lists the one-time npm and GitHub setup. The showcase moved to [sdcorejs.github.io/sdcorejs-react/](https://sdcorejs.github.io/sdcorejs-react/). Its deployed build still shows 0.1.0-beta.0 until the next deployment.

Next action — Merge into `main`, complete the one-time setup in the release guide, then push the tag. P09-005 remains open. Leave the table, query bar and query builder until the owner has finished them in the Angular package.
