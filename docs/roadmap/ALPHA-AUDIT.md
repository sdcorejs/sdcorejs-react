# Core React alpha verification

## Text input · 2026-12-16

[ca63008](https://github.com/sdcorejs/sdcorejs-reactjs/commit/ca63008515eeab943c60c516f3e06def3d65cbb5) passed [Verify React](https://github.com/sdcorejs/sdcorejs-reactjs/actions/runs/49708196086). All 600 files in a separate installation matched the Git tree before npm ci and npm run verify. The results below apply to this commit.

| Check | Result |
| --- | --- |
| Application and library | 549 Vitest tests in 73 files. 118 Playwright cases across desktop and emulated mobile Chromium. 47 routes in both themes at two sizes passed 188 checks for WCAG 2.0 and 2.1 A and AA axe violations, uncaught exceptions, failed local responses and horizontal overflow. |
| Package | Two independent builds yielded identical archives with 360 files, 734,166 bytes compressed and 3,132,078 bytes unpacked. SHA-256 `96b30cc307307d6725f0941b09eb754e823b5ae43c5a5cb3121e713a31ca9242`. The stylesheet is 58,058 bytes and 10,126 bytes gzipped. |
| Consumer | React 19.0.0 and 19.3.1 with Ant Design 6.7.4 passed type, import and SSR tests. All 57 export targets including CSS exist. npm audit --omit=dev returned zero known findings for production dependencies. |
| Showcase | The index references 17 scripts, preloads and styles totaling 2,057,542 bytes or 517,753 when individually compressed with gzip level 6. This excludes later route chunks. |
| Reference | All 450 initial states, 232 action sequences and 68,419 mask comparisons passed. See the [input guide](../../projects/sdcorejs-react/forms/input/sd-input.md#interaction-audit) for the isolated peers and state transitions covered. |

When upgrading, check automation selectors for the prefixed input and condition IDs. A masked field can stay untouched after blur. Use form.markAllAsTouched() when displaying errors at submit. A change that only removes surrounding whitespace leaves a pristine value pristine. The ref reports actual focus after the browser moves it.

## Form controls · 2026-12-16

The integration at [4bf19cb](https://github.com/sdcorejs/sdcorejs-reactjs/commit/4bf19cba6cab164a453bddb188d658e0f464d904) passed [Verify React](https://github.com/sdcorejs/sdcorejs-reactjs/actions/runs/49704975425). See the [forms review](PHASE-03-FORMS.md) and [differences](../parity/known-differences.md) for the scope of each verified contract.

| Check | Result |
| --- | --- |
| Clean installation | All 589 tracked files matched the Git tree. npm ci and npm run verify passed, including 536 Vitest cases in 72 files and 110 Playwright cases across desktop and emulated mobile Chromium. |
| Consumer | Types, imports and server rendering passed on React 19.0.0 and 19.3.1 with Ant Design 6.7.4 across 57 package entries including CSS. |
| Showcase | Visited 47 routes at 1366 × 940 and 390 × 844 in both themes. All 188 initial views passed axe WCAG 2.0 and 2.1 A and AA checks with no uncaught page exceptions, local response errors or horizontal overflow. Physical keyboards, device-native pickers and other browser engines still need review. |

### Upgrading the date fields

- Update tests that find the calendar chip field by a single button. It now has a read-only combobox and a toggle or overflow count. The calendar supports common localized day formats. Check [format differences](../../projects/sdcorejs-react/forms/chip-calendar/sd-chip-calendar.md) before migrating custom patterns.
- A valid day commits immediately in SdDate. In SdDateRange, Escape preserves a pending start. A changed selection emits one complete pair per action. The close callback can also run when the selection is unchanged.
- SdDatetime holds edits until confirmation. A missing hour during the spring clock change advances with the local clock. To read the registered model, use the named form entry. The input ref exposes display text.

## Retry integration and color measurements · 2026-12-15

The package in [8d89483](https://github.com/sdcorejs/sdcorejs-reactjs/commit/8d89483b64b72f7dfc34a4c43b1ef8e7a41f0b01) has 57 import paths including CSS. The subsequent [test correction](checkpoints/P09-POPUP-AUDIT.md) changes the timing of accessibility measurements and adds a check of the open list. The package code is unchanged.

| Check | Result |
| --- | --- |
| Clean workspace | All 520 tracked files matched the Git tree at 8d89483. A clean installation passed 428 Vitest cases in 65 files. Coverage reached 92.08% lines, 89.30% statements, 89.88% functions and 82.78% branches. |
| Package | Two tarballs from independent builds matched byte for byte. Each contains 350 files, 690,833 bytes compressed, 2,971,035 unpacked. CSS measures 51,659 bytes or 9,097 with gzip. SHA-256 of the archive is `c112f905ec3caf078959a96585f30af85d4cb4f44e71e768953fa74a77f7b200`. |
| Consumers | Types, SSR and public imports passed with React 19.0.0 and 19.3.1, Ant Design 6.7.4 and Utils 1.3.2. Both npm audits reported zero known findings. A pure utility bundled to 216 bytes. |
| Showcase | The index references 17 files totaling 2,006,998 bytes or 504,775 compressed individually with gzip level 6. This excludes further route chunks. There are 47 routes. All 94 initial desktop and mobile visits passed the WCAG 2.0 and 2.1 A and AA checks without page errors, failed local responses or horizontal overflow. |
| Additional interaction checks | Twelve retry sequences using pointer, touch, Escape and Shift + Tab on select and autocomplete preserved the model and returned focus. See [selection tests](../../projects/sdcorejs-react/forms/select/src/selection-retry.spec.tsx) for query and value failures. |

The [original run](https://github.com/sdcorejs/sdcorejs-reactjs/actions/runs/49499592600) reported contrast failures during the closing animation on both viewports. The clean browser run passed 65 of 66 cases, with the same failure on mobile. The popup had already reported its closed state while its opacity was still changing. The [browser suite](../../e2e/showcase.spec.ts) now checks the fully open popup, waits for its dismissal and measures settled colors with the original axe rules. Four repeated runs per viewport passed. Consult Verify React for the commit containing the test correction for the complete rerun.

The library still has 58 verified symbol baselines. Full component parity and release readiness remain open.

## Selection integration · 2026-12-15

All 516 tracked files in a separate installation matched [a970877](https://github.com/sdcorejs/sdcorejs-reactjs/commit/a97087737abf6363b73f11e420d6e9a3466d0410). Both the independent npm ci and npm run verify sequence and [GitHub verification](https://github.com/sdcorejs/sdcorejs-reactjs/actions/runs/49497876595) passed. No permission changes were needed for the optional watcher script. The later [retry change](checkpoints/P03-READ-RETRY.md) has separate evidence.

| Check | Verified at a970877 |
| --- | --- |
| Automated tests | 418 Vitest cases in 64 files and 64 Chromium cases on desktop and mobile. V8 coverage reached 91.97% lines, 89.22% statements, 89.81% functions and 82.63% branches. |
| Public package | Two independent archives matched byte for byte. Both had 349 files, 688,744 bytes compressed and 2,964,108 unpacked. Both npm audits returned zero known findings. |
| Consumer | The two React 19.0.0 and 19.3.1 installations with Ant Design 6.7.4 passed type and SSR probes for 57 paths including CSS. A single pure utility bundled to 216 bytes. |
| Navigation and accessibility | 47 initial routes in light desktop and dark mobile settings. All 94 visits passed the WCAG 2.0 and 2.1 A and AA axe checks with no uncaught exceptions, failed local responses or viewport overflow. Hardware and other engines remain untested. |
| Compatibility | Three footer types were compared in both directions. The built presets matched 108 reference cases. Of 1,462 symbols, 58 are verified, 226 partial, 1,162 planned and 16 Angular-specific. The library has 395 root exports and 56 code paths. |

## Search and accessibility review · 2026-12-15

The [search adapter revision](https://github.com/sdcorejs/sdcorejs-reactjs/commit/5bef3017b9f829419fcc37677423738b60ffd1e7) passed [Verify React](https://github.com/sdcorejs/sdcorejs-reactjs/actions/runs/49492984760). A separate installation matched all 503 files in that Git tree before the checks. The following results apply to that package. The subsequent changes affect the showcase, browser tests and documentation.

| Check | Result |
| --- | --- |
| Clean installation | npm ci and npm run verify passed on Node 24.22.3 with npm 11.19.1. The optional watcher script remains unapproved. No permissions changed. |
| Tests | 395 Vitest cases in 61 files. Line coverage 91.94%, statements 89.11%, functions 89.68%, branches 82.18%. 56 Chromium cases at desktop and mobile sizes. |
| Consumer | React 19.0.0 and 19.3.1 with Ant Design 6.7.4. Checked declarations, rejection cases, SSR and 57 import paths including CSS. A pure utility import compiled to 216–219 bytes. |
| Packaging | Both independently built archives matched byte for byte. 346 files, 682,944 bytes compressed, 2,943,295 unpacked. The SD stylesheet is 51,465 bytes, 9,072 with gzip. Both npm audits reported zero known findings. |
| Angular | 118 entry points and 1,462 symbols at 81176b46. 55 verified, 228 partial, 1,163 planned, 16 Angular-specific. 56 React code paths and 393 root exports. Of 105 components, 3 have verified baselines, 36 are partial, 65 planned and 1 Angular-specific. |
| Direct comparisons | 900 label cases, 1,200 inline text states and 360 search states, plus dedicated event checks. The [reproduction guide](../../scripts/parity/README.md) describes mask, clock, calendar and detector probes. The [serializer difference](../../projects/sdcorejs-react/utilities/data-state/README.md) remains open. |

A separate check opened all 47 showcase routes in light mode at 1366 × 940 and dark mode at 390 × 844. All 94 pages had content, no uncaught page errors or failed local responses and no horizontal viewport overflow. Automated axe checks for WCAG 2.0 and 2.1 A and AA flagged links on the Angular and parity pages and text contrast on the dark theme preview. The fixes underline links in paragraphs and use the higher-contrast black or white text color for each custom primary color. Two new [regression cases](../../e2e/showcase.spec.ts) passed. Rechecking all 94 route and viewport pairs found no violations under those tags. This covers the initial rendered states. Physical assistive devices, scanner hardware, other browser engines and every interaction state still need assessment.

The updated showcase index references 17 scripts, preloads and styles totaling 2,000,261 bytes, 503,704 when compressed separately with gzip level 6. Dynamic route chunks are outside that count. All five catalogs still load eagerly. The remaining work is in the [master plan](MASTER-PLAN.md). Release readiness is open.

## Earlier audit at 16624fb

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

## Outstanding work at the initial alpha

Of 105 Angular components, one standalone label is verified, 29 are partial and 75 remain planned. The other 15 verified symbols are utility and clock contracts. Verify every remaining API, event, dependency and behavior at its own SHA. Follow the [known differences](../parity/known-differences.md) and [synchronization process](../conventions/angular-sync-workflow.md). The product examples use local state. They establish no backend, authorization or production persistence guarantee.

This initial alpha has no prior stable release in this repository. Existing development adopters should verify controlled callback timing, locale loading, persistence boundaries and secondary imports with every upgrade. Firefox, WebKit, device-native pickers and a broader peer-version matrix remain open for release review. No publication, deployment, tag or merge is part of this audit.
