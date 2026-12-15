---
name: sdcorejs-core-sync
description: "Analyze a Core Angular commit, diff, range or latest main changes and plan or implement affected Core React updates. Use for “Kiểm tra thay đổi mới nhất” and “Đồng bộ từ commit”."
---

# SDCoreJS core-sync

Begin in /workspace/sdcorejs-reactjs. Read both AGENTS.md files, docs/angular-parity.md and the current canonical source. Inspect git -C ../sdcorejs-angular status -sb and git -C ../sdcorejs-angular fetch origin main. If offline report the local SHA and do not claim freshness.
Resolve input with git rev-parse --verify --end-of-options '<ref>^{commit}'. For one commit inspect git show --stat and git diff --find-renames SHA^1 SHA (git show --root for an initial commit). For a range inspect the exact endpoints. For latest use the last verified SHA per row through origin/main. If none exists, label the inventory SHA as comparison baseline only. Read changed AGENTS.md on both sides. Never reset or switch a reference checkout.
Review all changed files, then trace canonical entry points, shared types, services, i18n, tokens, utils, specs and consumers. Exclude generated and rollout duplicates. Report a dependency-ordered impact list, removals, breaking risks and test targets. Stop at analysis for review requests. For sync requests use sdcorejs-angular-to-react, then sdcorejs-parity-check, update docs, tests, SHA and residual differences. Never release or push automatically.

## Workspace reference

Use the [current project checklist](references/workspace.md) before changing or evaluating this library.
