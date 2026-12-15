# Core React alpha verification

This is a development audit of [16624fb](https://github.com/sdcorejs/sdcorejs-reactjs/commit/16624fb2cfb0839495df8e3cfe253dff96fde9b3) plus the [route cleanup scenario](../../e2e/cleanup.spec.ts). The library version is 0.1.0-alpha.0. The next development work is tracked in the [master plan](MASTER-PLAN.md). The current surface is unsuitable for a general compatibility claim or publication.

## Reproduced locally

Use Node 24.22.3, npm 11.19.1, the lockfile and Chromium 156.0.8078.79. Run the commands in the [release guide](../release.md). The clean check uses a separate folder containing only the selected repository files. The historical comparison requires the pinned Git object in the Angular checkout. CI uses offline parity.

| Check | Result |
| --- | --- |
| Install and build | Clean npm ci, strict TypeScript, ESLint, Prettier, declaration build, compiled styles and Vite production builds passed. npm reported the optional @parcel/watcher installation script. No dependency permission changes were needed. |
| Unit and integration | 245 Vitest cases across 48 files. V8 coverage was 90.82% lines, 87.84% statements, 88.70% functions and 80.37% branches. |
| Browser and accessibility | 15 scenarios ran at 1366 × 940 and 390 × 844 in Chromium, including sampled axe checks, keyboard use, validation, async failures, focus recovery, localized text, navigation and both local business examples. Both sizes also passed the route cleanup scenario below. |
| Consumer | Installed the archive separately with React and React DOM 19.0.0 and 19.3.1 using the corresponding declaration versions, with Ant Design 6.7.4. Strict positive and negative TypeScript cases, server rendering, 47 package paths including CSS and absence of Angular packages passed. |
| Dependency review | npm audit and npm audit --omit=dev returned zero known findings on this lockfile. A passing audit cannot establish absence of vulnerabilities. |
| Source comparison | 118 Angular entry points, 1,462 path and name pairs, 46 React code entry points and 330 root exports. The live comparison found no snapshot drift. See [manifest](../parity/angular-baseline.json) and [component comparisons](../parity/component-parity.md). |

## Packaging and cost

The dry run listed 268 archive entries, 586,348 compressed bytes and 2,581,523 unpacked bytes. The SD stylesheet is 38,519 bytes, about 7,143 gzipped. The isolated sdIsEmpty consumer emitted 216–219 bytes with no Ant Design UI or translation catalog code. Importing a real control includes additional dependencies. The pure helper measurement is specific to that import.

The showcase index referenced 15 script, preload and style files totaling 1,828,311 bytes, about 454,554 bytes compressed separately with gzip level 6. The largest individual JavaScript chunk was about 253 kB. These are static build measurements, excluding additional route chunks, network headers and browser caching. All five language catalogs still load eagerly with the provider. Evaluate optional locale loading and reference-table splitting before expanding the catalog.

## Resource cleanup

- Reviewed focus and search timers, validation cancellation, provider replacement, per-owner API cancellation, request timeout cleanup, form unregistration, button and notice ResizeObservers, network recovery handlers, and modal navigation listeners.
- StrictMode tests cover the form registry, service scope, table, operator and overlay behavior. The [browser regression](../../e2e/cleanup.spec.ts) changes hash routes while a menu, time picker and tooltip are open. Four cycles per viewport leave no matching DOM overlays, no body scroll lock and no page exceptions. The next keyboard interaction succeeds without a page reload.
- Search results are cached by the active loader and checksum. A long-lived, high-cardinality search can retain many entries. Changing the source or checksum releases the previous cache. Late results are discarded. User-supplied transports can continue background work if they ignore cancellation. No long-duration heap profile or physical assistive-device test was performed.

## Outstanding work

Of 105 Angular components, one standalone label is verified, 29 are partial and 75 remain planned. The other 15 verified symbols are utility and clock contracts. Verify every remaining API, event, dependency and behavior at its own SHA. Follow the [known differences](../parity/known-differences.md) and [synchronization process](../conventions/angular-sync-workflow.md). The product examples use local state. They establish no backend, authorization or production persistence guarantee.

This initial alpha has no prior stable release in this repository. Existing development adopters should verify controlled callback timing, locale loading, persistence boundaries and secondary imports with every upgrade. Firefox, WebKit, device-native pickers and a broader peer-version matrix remain open for release review. No publication, deployment, tag or merge is part of this audit.
