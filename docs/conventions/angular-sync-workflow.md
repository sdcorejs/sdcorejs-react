# Angular sync workflow

Inspect Angular AGENTS.md at both revisions. Start at each verified row, otherwise label the inventory as a comparison only. Read git diff --find-renames for the entire range, trace shared dependencies, then inspect implementation, tests, templates and docs. Update only tested rows and verify the pushed SHA.

## Establish scope

1. Read [AGENTS.md](../../AGENTS.md), the last checkpoint, the task in [MASTER-PLAN.md](../roadmap/MASTER-PLAN.md) and the [symbol manifest](../parity/angular-baseline.json). Check the working tree and origin first. Preserve untracked user work.
2. Inspect the reference checkout with `git -C ../sdcorejs-angular status -sb` and `git -C ../sdcorejs-angular rev-parse HEAD`. Compare with `git -C ../sdcorejs-angular ls-remote origin refs/heads/main` for a freshness claim. Resolve a requested commit using `git -C ../sdcorejs-angular rev-parse --verify --end-of-options 'REF^{commit}'`. Use only a trusted local revision already present in the source checkout. A missing SHA is a blocked live comparison. Keep the Angular and Utils working trees read-only.
3. Look up **both** angularPath and name. Use the row's angularBaseline if present. If null, explicitly identify inventorySha as a historical comparison anchor. A target older than the anchor reverses additions and removals.

## Compare and implement

Run from the React root. The [CLI reference](../../scripts/parity/README.md) lists accepted modes and output limits.

```sh
npm run parity:report -- --offline
npm run parity:check -- --live
npm run parity:diff -- HEAD
npm run parity:verify -- --offline SdInput
```

Inspect files for each range with `git -C ../sdcorejs-angular diff --find-renames BASE TARGET`. Include template, SCSS, types, locale keys, tests, barrel exports, framework-independent dependencies and the showcase. The dependency graph suggests affected owners. Inspect new edges manually. Resolve current differences before proposing a new baseline. For a requested target other than Angular HEAD, inspect it using `git show` and label the actual revision that live mode scanned.

Follow the [port checklist](component-development.md). Write the contract and tests first. Update the adapter, public imports, package exports, examples, responsive interactions, documentation and verification evidence. Run the applicable build, strict consumer, keyboard and accessibility checks. Review both default and controlled behavior. Verify no unrelated sources changed.

## Update a baseline

- For each changed declaration, reconcile the snapshot and task ownership against a reviewed target. Keep existing symbol decisions through a rename only when the source history proves continuity. Never regenerate the decisions from an inventory dump.
- Audit each binding partition and evidence file. Leave the current partial implementation and a null baseline when the contract is incomplete. Record the previous verified revision in the checkpoint before downgrading a previously verified row. Mark a row Verified only when the API, behavior and executed tests justify the same exact Angular SHA. Keep other rows untouched.
- Run offline and live checks separately. A snapshot error, unresolved source drift or missing evidence must be addressed explicitly. Keep a summary of remaining differences. Save a dated execution record and checkpoint. For an authorized delivery, commit the reviewed scope, push the development branch and confirm the remote SHA.

## Rehearsal at the inventory revision

The local Angular comparison from `81176b46ae4ce4642163adc8b62b9a67483c4be8` to its parent `96672aaa2335a93602524d1371a243b5c0fd4cdc` returned 28 files, one direct package, seven affected entries and 168 symbols. The range ran backwards to exercise historical analysis. The forward source change added PDF fit-to-width, continuous scrolling and a responsive toolbar under components/preview. Check P07-031, P07-037, P07-040 and P07-041 before claiming support. No PDF feature or baseline is inferred from this rehearsal.
