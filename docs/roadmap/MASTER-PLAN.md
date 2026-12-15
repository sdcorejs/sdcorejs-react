# SDCoreJS React development roadmap

Start with the [brief](MASTER-PROMPT.md), [execution contract](../../.sdcorejs/plans/react/) and [latest checkpoint](checkpoints/). The development branch is `codex/core-react-roadmap`.

| Phase | Description | Status | Completed | Remaining |
| --- | --- | --- | ---: | ---: |
| [01](PHASE-01-ENVIRONMENT.md) | Environment | Verified | 4 | 0 |
| [02](PHASE-02-FOUNDATION.md) | Foundation | Verified | 9 | 0 |
| [03](PHASE-03-FORMS.md) | Forms | In Progress | 2 | 26 |
| [04](PHASE-04-COMPONENTS.md) | Components | In Progress | 1 | 26 |
| [05](PHASE-05-SERVICES.md) | Services | In Progress | 2 | 26 |
| [06](PHASE-06-DATA.md) | Data | In Progress | 0 | 20 |
| [07](PHASE-07-PATTERNS.md) | Patterns | Planned | 0 | 42 |
| [08](PHASE-08-SYNC.md) | Sync | In Progress | 1 | 3 |
| [09](PHASE-09-RELEASE.md) | Release | Planned | 0 | 5 |

Counts measure milestones and package reviews, not components. Package review includes every symbol mapped to that task, including a decision for internal or Angular-specific items. Phase scope can finish while broader per-symbol parity remains open. Next integrations are the multi-field validation flow P03-004 and its overlay dependencies. P03-003 remains under review. Supporting parity tooling P08-002 was brought forward for integration checks.

The [inventory](../parity/angular-inventory.json) records 118 entry points, 1462 distinct path/name pairs and 11 pattern documents. The [manifest](../parity/angular-baseline.json) alone owns implementation status. See [differences](../parity/known-differences.md). Never infer parity from a green build.

Work in phase order. Within phases first settle shared types, then behavior, adapters and integrations. A blocked dependency allows independent work. Review each milestone, record real checks and remaining risks and verify the GitHub SHA. Resume WIP before starting another unit.
