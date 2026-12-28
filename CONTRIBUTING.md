# Contributing a feature

Work in the existing checkout. Read [AGENTS.md](AGENTS.md), [the current milestone](docs/roadmap/MASTER-PLAN.md) and [the original brief](docs/roadmap/MASTER-PROMPT.md). Work on the branch that the milestone names, now `codex/core-react-roadmap`, and never on `main`. Preserve other work. Keep the Angular and Utils checkouts read-only.

## From source to package

1. Identify the canonical Angular entry, selector, aliases, defaults, inherited methods and roles in [the inventory](docs/parity/angular-inventory.json). Inspect its actual source, template, Sass, tests, docs and showcase. Record the revision and its dependency edges. Prefer public utility exports for shared behavior.
2. Write a contract matrix in the feature guide. Compare the [operator](projects/sdcorejs-react/components/operator/sd-operator.md) and [input](projects/sdcorejs-react/forms/input/sd-input.md) examples. Record unsupported behavior before implementing. Specify parent and user updates, clear semantics, event ordering, async cancellation, ref methods, keyboard access and focus.
3. Put strict types and implementations under `projects/sdcorejs-react/<category>/<feature>/src`. Keep vendor mapping internal. Export the feature through index.ts, the category, the root public API and the package export map. Use explicit .js suffixes in TypeScript relative imports. Include component Sass in sd-core.scss. Vite derives entries from the package map.
4. Add co-located specs with type examples, behavior and interaction checks. Add a live example to [showcase/src](showcase/src) importing the public package. Register the route in main.tsx. Add a real [browser workflow](e2e/showcase.spec.ts). Keep documentation in [the index](docs/component-index.md).
5. Update the manifest and comparison matrix using [the synchronization workflow](docs/conventions/angular-sync-workflow.md). Only raise a baseline for a fully verified declaration. Preserve all other rows.
6. Review changed files and public declarations, add an execution record and a recovery checkpoint, and update phase counts. Under current delivery authorization, stage only reviewed paths, screen the staged changes and verify origin after each push.

## Checks

```sh
npm ci
npm test -- forms/input
npm run typecheck
npm run lint
npm run format:check
npm run build
npm run test:consumer
npm run parity:check -- --offline
npm run test:e2e
```

Use `npm run verify` for the integrated sequence. It does not publish. The packed consumer installs from a temporary directory and may require registry access for dependencies. Keep generated files, test output and local secrets out of Git. Use English conventional commit subjects and preserve the MIT notices.
