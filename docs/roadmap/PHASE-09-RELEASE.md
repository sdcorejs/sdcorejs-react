# Release · P09

## Objective and scope

Establish reproducible release evidence. Follow the detailed scope in [the brief](MASTER-PROMPT.md), part 07. Use the symbol-to-task assignments in [the manifest](../parity/angular-baseline.json).

## Dependencies and Angular reference

Requires P08. Inspect All entries and tracked React counterparts at the [inventory revision](../parity/angular-inventory.json) and read the applicable secondary entry and shared dependencies before porting.

## Milestones and expected deliverables

- P09-001 — Contributor, usage, migration, Cloud and release guides
- P09-002 — Responsive searchable showcase audit
- P09-003 — Clean CI, consumer, tree shaking, accessibility, memory and bundle audit
- P09-004 — GitHub Actions and manually gated release preparation
- P09-005 — Final inventory comparison and readiness report

## Acceptance and verification

Run clean verification, consumer, SSR, compatibility matrix, coverage, axe and package audit. Report residual risks and obtain separate publication authorization. Each port includes public exports, source contract, documented differences, examples and test evidence. Use focused checks for individual tasks and full verification on integration.

## Known differences

An approved preflight does not publish a release.

## Remaining work and execution

Open work is the task list minus completed scope in [execution records](../../.sdcorejs/docs/react/) and [checkpoints](checkpoints/). See [current counts](MASTER-PLAN.md).

## Beta showcase

The [0.1.0-beta.0 checkpoint](checkpoints/P09-SHOWCASE-BETA.md) covers the separately requested static site on GitHub Pages. The [deployment guide](../release.md#github-pages) describes the artifact and public checks. This is a preview of the implemented surface. P09-005 and npm publication remain open. Resume Forms from the [radio checkpoint](checkpoints/P03-RADIO-VERIFIED.md).

The [public showcase](https://sdcorejs.github.io/sdcorejs-react/) runs the static output of [source f6f6822](https://github.com/sdcorejs/sdcorejs-react/commit/f6f6822c83d02b412b40945e94fed8a242613bef) on `main`. [Pages run 52064939915](https://github.com/sdcorejs/sdcorejs-react/actions/runs/52064939915) deployed [2b3c008](https://github.com/sdcorejs/sdcorejs-react/commit/2b3c008790ad24e1ff5714a45640c92c071bf1e1) to the project path, as recorded in the [latest deployment checkpoint](checkpoints/P09-PAGES-PORT.md). The [visual language checkpoint](checkpoints/P09-PAGES-VISUAL-LANGUAGE.md) has the deployments before it. The [first deployment checkpoint](checkpoints/P09-PAGES-DEPLOYED.md) records the artifact comparison and the optional public browser check.

## Release 1.0.0

The [last check](checkpoints/P07-RECONCILIATION.md) made the final comparison with the inventory and has the state before the release. P09-005 stays open until the owner releases 1.0.0. The [review before the release](checkpoints/P09-REVIEW-FIXES.md) led to the last repairs of the library, [of the guide site](checkpoints/P09-DOCS-FIXES.md) and of the [smaller faults](checkpoints/P09-MINOR-FIXES.md). After it the owner [settled the public names](checkpoints/P09-API-NAMES.md).

On 2026-12-21 the owner renamed the repository to `sdcorejs/sdcorejs-react` and asked to prepare CI/CD for publishing 1.0.0 on npm. The [release checkpoint](checkpoints/P09-RELEASE-1.0.0.md) records the version change, the tag-driven [Publish to npm](../../.github/workflows/publish-npm.yml) workflow and the [release guide](../release.md). The owner publishes `1.0.0-beta.0` from their own machine to create the package, then adds the trusted publisher. The workflow publishes 1.0.0 when a maintainer pushes the tag `v1.0.0` from `main`. P09-005, the final inventory comparison, remains open, and the table, query bar and query builder still wait for the Angular version.

## Alpha history

[P09 documentation](checkpoints/P09-DOCS.md) covers the development, installation, feature, migration, release and recovery guides for the implemented surface. Extend the feature index and compatibility notes with each additional port. Earlier product work and release approval remain open.

[P09 showcase](checkpoints/P09-SHOWCASE.md) checks the current routed screens, search, dark theme, localization, code views and public API tables. Shared dependencies and locale data now have independently cacheable chunks. Synchronous provider catalogs are still eagerly fetched. P09-003 remains open for cross-version and memory review.

The [clock package check](checkpoints/P08-CLOCK.md) exercises the current React version and the minimum declared React version against the packed archive. Both accept the new time props and models, reject Date and numeric endpoint misuse and server-render both components. The full interaction suite runs on the locked version.

[P09 current alpha audit](checkpoints/P09-AUDIT.md) completes the present P09-003 local review. See [measurements, scripts and limitations](ALPHA-AUDIT.md) for package size, installed compatibility, integration tests and resource lifetime. Repeat the audit whenever the scope changes. P09-004 tracks the hosted workflow separately.

[P09 workflow preparation](checkpoints/P09-CI.md) includes the workflow definitions for verification and manual dry-run inspection. Local YAML and command checks do not prove hosted execution or environment protection. Confirm the GitHub run against the pushed SHA before closing hosted verification. Keep the release gate closed.

[GitHub Actions run 49480624492](https://github.com/sdcorejs/sdcorejs-reactjs/actions/runs/49480624492) succeeded on the pushed commit `9cb1763f1c9d04d5c332bdb96231064afb9f0fe0`. Checkout, Node setup, npm ci, Playwright installation and the complete verification command passed on GitHub. This closes workflow preparation P09-004. The manual release inspection was never dispatched. P09-005 remains open.

[P09 accessibility follow-up](checkpoints/P09-ACCESSIBILITY.md) records the current package and route measurements, fixes two inline link styles and a theme contrast defect, and adds regression coverage. P09-005 remains open.

[Popup accessibility measurements](checkpoints/P09-POPUP-AUDIT.md) documents the selection regression from 8d89483 and the test repair. Continue P03-006 and P03-023. P09-005 remains open.
