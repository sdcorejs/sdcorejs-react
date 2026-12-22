# Angular comparison tools

Run from the React root with locked dependencies installed. These commands never fetch, change either checkout, edit the manifest or promote a baseline. Verification runs the project's tests and propagates failures.

| Command | Result |
| --- | --- |
| `npm run parity:inventory -- --live` | JSON containing canonical v19 exports, entry dependencies, assets, pattern files and the React package's public source exports and callable parameters |
| `npm run parity:report -- --offline` | Counts for implementation, API, behavior and verified baselines plus mapped rows and their remaining gaps |
| `npm run parity:check -- --offline` | CI validation using [the snapshot](../../docs/parity/angular-inventory.json), [the decisions](../../docs/parity/angular-baseline.json), roadmap tasks, public React source and evidence files |
| `npm run parity:check -- --live` | Repeat validation and detect additions, removals, changed entry membership, direct bindings, signatures including visible transforms and defaults, selectors and methods at local Angular HEAD |
| `npm run parity:diff -- HEAD~1` | Compare each verified SHA or its explicitly labeled inventory fallback to a local Angular commit. Omit the argument for HEAD. Paths include both sides of renames, tests, docs and files outside v19. Only canonical sources and shared configuration drive affected entries, symbols, tasks and tests |
| `npm run parity:verify -- --offline sdIsEmpty` | Validate and run Vitest for the named Angular symbol. A React feature path also works. Omit the filter for all mapped tests. An empty selection fails |

Use `node scripts/parity/cli.mjs check --offline` for JSON without npm's command banner. Use explicit modes in CI. The default scans a sibling `../sdcorejs-angular` checkout when present and labels the result offline otherwise. Set `SDCOREJS_ANGULAR` to select a different local checkout. Live mode requires the v19 path confirmed by Angular AGENTS.md and clean canonical sources. Diff always requires local Git history. Missing commits fail. No command establishes remote freshness.

## Compare side by side

The folder [side-by-side](side-by-side) builds one page with the Angular library and one with the React library. It runs the same steps on both and compares what a user, a screen reader and the calling code get.

```sh
npm run build:lib
node scripts/parity/side-by-side/build.mjs
node scripts/parity/side-by-side/helpers.mjs
node scripts/parity/side-by-side/run.mjs
node scripts/parity/side-by-side/types.mjs P05
```

| File | Compares |
| --- | --- |
| `helpers.mjs` | Text, URL, HTML, format and read state functions with many inputs |
| `run.mjs` | The [scenarios](side-by-side/scenarios) for requests, storage, tasks, page services, components, the table, links, Excel files and other exports |
| `types.mjs` | The text of exported types and constants. It lists what is written in another way. Read that list yourself |

`run.mjs components tabs` runs one file and the scenarios whose name contains the word. `SHOW=40` prints more differences. The run fails when an answer differs and no `accept` rule gives the reason. After a change in React repeat `npm run build:lib` and `build.mjs react`.

The tool needs a sibling Angular checkout with installed packages, or `SDCOREJS_ANGULAR`. It never writes there. It extracts the revision of the manifest into a work folder and links that folder to the installed packages. Set `SDCOREJS_PARITY_WORK` to choose the folder and `CHROMIUM_PATH` to use an installed browser.

> Remove the `node_modules` link in the work folder before you delete the folder. Otherwise the delete can follow the link into the Angular checkout. On Windows use `rmdir` for the link.

The steps run in one browser on one computer. They do not cover touch, other browsers or screen readers. The display components, the side drawer and most form controls have no scenario yet.

## Updating a mapping

Match Angular path and exported name. Keep the roadmap task. Set `reactPath` to a public subpath relative to `projects/sdcorejs-react` and optionally `reactName` for a renamed export. `reactProperties` maps an Angular property or event to its React name. `reactSubpathOnly` marks an export that must stay out of the root entry, because it needs an optional package. Include nonempty package-relative `.spec.ts` or `.spec.tsx` file paths in `verification`. List every property and event exactly once under implemented or missing, using Angular aliases. A model creates a change event. The checker looks for corresponding public React properties and callable `onX` handlers. An `sdX` event maps to `onX`, except DOM names such as `sdChange`, which keep `onSdChange`. Verify intentional differences in the source contract and tests.

Implementation may be Planned, Angular-only, Partial, Implemented or Verified. Record API and behavior independently as Pending, Partial or Verified. Only Verified rows carry a full Angular SHA and must have both axes verified. A passing static check or focused test run does not authorize this change. Review each baseline separately after the full integration checks.

## Limits

The snapshot captures statically visible declarations. A rename appears as removal and addition. Inspect inherited APIs, dynamically configured aliases, shared type definitions, validation, defaults, lifecycle, accessibility and event timing by hand. Source exports need separate packed-consumer checks. Offline checks cannot establish that a commit exists. Historical diff lists file impact using the recorded dependency graph, including transitive consumers. New graph edges, dynamic imports and relative cross-entry references require manual review. Inspect source and test diffs even if the exported signatures have not changed.

## Reproduce the clock comparisons

Run `npm run build:lib` and then the two commands below from the React root. These optional checks require the reviewed Angular Git objects and execute only the three framework-independent TypeScript sources at the fixed revision in [compare-time.mjs](compare-time.mjs). Review the canonical code and its imports before changing that revision.

```sh
TZ=Asia/Ho_Chi_Minh node scripts/parity/compare-time.mjs
TZ=America/Los_Angeles node scripts/parity/compare-time.mjs
```

The script compares the non-import TypeScript syntax trees and then runs the pinned reference against the built React exports. It redirects the adapter and range imports to the same reference time module. It exercises a full day, malformed values, Date round trips and endpoint combinations under five sets of constraints. It leaves both checkouts unchanged. An independent package consumer verifies the type declarations. Verify browser behavior separately.

## Reproduce the mask comparisons

Run `npm run build:lib` and `node scripts/parity/compare-mask.mjs` with the reviewed Angular checkout available. The [script](compare-mask.mjs) reads the pinned, import-free input-mask source directly from Git. It executes the Angular adapter and the built React adapter against the same corpus of partial entries, formatted pastes, middle edits, custom tokens, literal prefixes and UTF-16 selection positions. It checks five presets and eleven custom patterns. Review the source in full before updating the fixed revision. The check never executes code from an arbitrary checkout or user-supplied commit.

Run `npm run test:consumer` to verify all eleven public mask exports with strict declarations, rejected types and SSR. Browser input and focus require the separate showcase checks.

## Reproduce the multi-date comparisons

Run `npm run build:lib`, then execute the [calendar comparison](compare-calendar.mjs) from the React root.

```sh
TZ=Asia/Ho_Chi_Minh node scripts/parity/compare-calendar.mjs
TZ=America/Los_Angeles node scripts/parity/compare-calendar.mjs
```

The check compares four exported Angular type aliases against the emitted React declarations using the TypeScript printer. It reads two reviewed calendar and temporal helpers from the pinned Angular Git object. The comparison uses one date-time service implementation and tests rendered day keys under six provider settings for single values, mixed lists and reversed lists. Both slots are checked. The preview gets unique normalized keys in original order, the static view gets a chronologically sorted copy. The existing date-time service review covers the zone conversion itself. Keep the Angular revision pinned until both sources and imports have been reviewed.

## Reproduce the scan comparisons

Run `npm run build:lib` followed by `node scripts/parity/compare-scan.mjs` with the pinned Angular Git objects available. The [comparison](compare-scan.mjs) reads the exported declarations, format constant and default detector factory from the reviewed source. It uses in-memory detector implementations for unavailable, unsupported, partially supported, fully supported and error cases. It requests no device access. The component tests cover media lifecycle and scan ordering separately.

## Reproduce the select footer comparison

Run `npm run build:lib` and `node scripts/parity/compare-select-footer.mjs`. The [script](compare-select-footer.mjs) reads the three footer types from a pinned Git object and compares them with the built public declarations in a strict in-memory TypeScript program. It then extracts only the reviewed preset method from the same revision. Compare server-rendered output for 108 combinations of search text, result lists, selected items and visibility modes. Run `npm run parity:verify -- SdSelectFooterActionDirective` for user callbacks, asynchronous decisions and stale results.
