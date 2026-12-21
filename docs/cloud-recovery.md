# Recover the development branch

Use the existing React checkout. First confirm that the task authorizes ongoing delivery. The roadmap records previous decisions and never grants new permissions.

```sh
cd /workspace/sdcorejs-reactjs
bash /workspace/sdcorejs-cloud/maintain.sh start
git status --short --branch
git remote get-url origin
git ls-remote origin refs/heads/codex/core-react-roadmap
git fetch origin refs/heads/codex/core-react-roadmap:refs/remotes/origin/codex/core-react-roadmap
git branch -vv
```

The expected origin is `https://github.com/sdcorejs/sdcorejs-react.git`. GitHub still redirects the earlier `sdcorejs-reactjs` address. Stop unrelated edits if the remote or branch is unexpected. A Cloud checkout can have a main-only refspec. The explicit fetch covers this case.

## Repository name

The repository was renamed from `sdcorejs/sdcorejs-reactjs` to `sdcorejs/sdcorejs-react` on 2026-12-21, paired with `sdcorejs/sdcorejs-angular`. The package name stays `@sdcorejs/react`. `gh api repositories/1220483318 --jq .full_name` returns the current name. The Cloud mount stays `/workspace/sdcorejs-reactjs` because the maintenance helper requires it. The showcase moved to [sdcorejs.github.io/sdcorejs-react/](https://sdcorejs.github.io/sdcorejs-react/). GitHub does not redirect the earlier Pages path, so it returns 404.

## Switch safely

If already on the development branch, inspect local changes and compare both tips before integrating. If the local branch exists, switch to it when safe. If it does not, run `git switch --track origin/codex/core-react-roadmap`. On a clean branch that is only behind, use `git merge --ff-only origin/codex/core-react-roadmap`. Preserve and reconcile any divergent local commits.

Cloud bootstrap can prepopulate untracked AGENTS.md, docs/angular-parity.md and .agents/skills. If these conflict with checkout, compare each reported path with its corresponding file in `../sdcorejs-cloud/templates` using `cmp`. Preserve confirmed template copies in a new private backup folder outside the checkout before switching. Reconcile edited or unmatched files individually. Never discard changes to get a clean status.

## Locate the next task

```sh
git log -8 --oneline --decorate
git log -1 --name-status -- docs/roadmap/checkpoints
git status --short --untracked-files=all
git rev-parse HEAD
git ls-remote origin refs/heads/codex/core-react-roadmap
```

Read [the original request](roadmap/MASTER-PROMPT.md), [master plan](roadmap/MASTER-PLAN.md), last [checkpoint](roadmap/checkpoints/), corresponding [execution evidence](../.sdcorejs/docs/react/) and the affected phase. A record contains the parent SHA. To find its own commit use `git log -1 --format=%H -- docs/roadmap/checkpoints/NAME.md`. Review any later WIP and related changes before selecting the earliest unfinished task.

Restore dependencies with `npm ci`. Run `npm run parity:check -- --offline`, inspect both sibling revisions and then run the [live comparison](conventions/angular-sync-workflow.md). Verify Cloud tooling with `bash /workspace/sdcorejs-cloud/maintain.sh verify` and project discovery with `python3 /workspace/sdcorejs-cloud/verify_skills.py`. Re-run the applicable tests. Keep failed checks visible in the next record. Never infer current task completion from chat history.
