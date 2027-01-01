# SDCoreJS React development roadmap

Start with the [brief](MASTER-PROMPT.md), [execution contract](../../.sdcorejs/plans/react/) and [latest checkpoint](checkpoints/P09-API-NAMES.md). The development branch is `codex/core-react-roadmap`.

| Phase | Description | Status | Completed | Remaining |
| --- | --- | --- | ---: | ---: |
| [01](PHASE-01-ENVIRONMENT.md) | Environment | Verified | 4 | 0 |
| [02](PHASE-02-FOUNDATION.md) | Foundation | Verified | 9 | 0 |
| [03](PHASE-03-FORMS.md) | Forms | Verified | 28 | 0 |
| [04](PHASE-04-COMPONENTS.md) | Components | Verified | 27 | 0 |
| [05](PHASE-05-SERVICES.md) | Services | Verified | 28 | 0 |
| [06](PHASE-06-DATA.md) | Data | Review by the owner | 18 | 2 |
| [07](PHASE-07-PATTERNS.md) | Patterns | Verified | 42 | 0 |
| [08](PHASE-08-SYNC.md) | Sync | Verified | 4 | 0 |
| [09](PHASE-09-RELEASE.md) | Release | Release by the owner | 4 | 1 |

Counts measure milestones and package reviews, not components. Package review includes every symbol mapped to that task, including a decision for internal or Angular-specific items. P06-017 (table) and P06-018 (tree) are ported and compared. They stay open until the owner accepts their review. P09-005 ends with the release of 1.0.0 by the owner. Supporting parity tooling P08-002 was brought forward for integration checks.

The [inventory](../parity/angular-inventory.json) records 118 entry points, 1494 distinct path/name pairs and 11 pattern documents. The [manifest](../parity/angular-baseline.json) alone owns implementation status. See [differences](../parity/known-differences.md). Never infer parity from a green build.

Work in phase order. Within phases first settle shared types, then behavior, adapters and integrations. A blocked dependency allows independent work. Review each milestone, record real checks and remaining risks and verify the GitHub SHA. Resume WIP before starting another unit.

## Current integration

**Decisions of the owner on 2026-12-22.** Version 1.0.0 is released after the whole roadmap is done, so every batch of the [plan for the remaining port](../../.sdcorejs/plans/react/2026-12-22-remaining-port.md) belongs to it. `forms/scan-input` is left out of React.

The [layout checkpoint](checkpoints/P04-STRUCTURE.md) adds eleven components (view, section, breadcrumb, tab, stepper, splitter, anchor, quick action, job progress, window and its earlier name) and five services (task, notification, confirmation, viewport and unsaved changes). P03-005 is complete, because its only export is an Angular module. P05-018 is complete, because its exports are internal helpers for the Angular router.

The [helper checkpoint](checkpoints/P05-HELPERS.md) adds the rest of P05: directives, pipes, the global error handler, interceptors, the Excel service and the utility packages. Every symbol of P05 now has a React counterpart or an Angular-only decision. P05-023 is complete, because its only export holds positions for Angular overlays.

The [comparison checkpoint](checkpoints/P05-COMPARISON.md) ran the components and services of these two checkpoints side by side with Angular, found and fixed deviations in React, and completed 20 reviews. The [Pages checkpoint](checkpoints/P09-PAGES-VISUAL-LANGUAGE.md) put this work and the visual language on the public showcase.

The [filter checkpoint](checkpoints/P06-FILTERS.md) ported the table filters, `SdQueryBar` and `SdQueryBuilder` from Angular `085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144`. P06-015 and P06-016 are complete since the last check.

The [table setup checkpoint](checkpoints/P06-TABLE-SETUP.md) added the setup window, kept filters, resizing, grouped columns, details below a row, commands and URL sync.

The [table rows checkpoint](checkpoints/P06-TABLE-ROWS.md) added tree rows, groups, totals, reordering of rows, badges and shared defaults to the table, and navigation, search, menus and actions to `SdTree`. The [table export and phone checkpoint](checkpoints/P06-TABLE-FILES-PHONE.md) added export, the phone sheets, loading, reload, heights and content slots. The [files checkpoint](checkpoints/P06-FILES.md) added the comparison of two versions, import from Excel, viewers for images, videos and PDF files, uploads, the file explorer and the entity picker. The [access checkpoint](checkpoints/P07-ACCESS.md) added permissions, sign-in, Keycloak, icons, saved views and the inspector for test IDs. The [tab router checkpoint](checkpoints/P04-TAB-ROUTER.md) added pages in tabs. The [layout module checkpoint](checkpoints/P07-LAYOUT.md) added the frame of an application, the frame of a page and pages with one table. It completes batch 3. The [builders checkpoint](checkpoints/P07-BUILDERS.md) added the code editor, the builder of API contracts, the form from a schema with its builder, and screens from the schema of a backend. It completes batch 4. The [planning checkpoint](checkpoints/P07-PLANNING.md) added the calendar, the scheduler, the dispatch board, the kanban board, the timeline, the org chart and the list with a map. It completes batch 5. The [writing checkpoint](checkpoints/P07-WRITING.md) added the two text editors, the image editor, barcodes, print sheets and the AI chat. It completes batch 6. The [patterns checkpoint](checkpoints/P07-PATTERNS.md) added the sample screens with their documents and their mock API. It completes batch 7, the last one of the plan for the remaining port. P06-017 has everything of the Angular table and stays partial until the owner accepts its review. P06-018 stays partial until the owner accepts its review.

See the [alpha audit](ALPHA-AUDIT.md) for the first checks and limitations, and [Cloud recovery](../cloud-recovery.md) for the checkout sequence.

The [last check](checkpoints/P07-RECONCILIATION.md) settled every symbol of the inventory. 1,093 are verified now, 399 belong to Angular only and have a reason, and two wait for the owner: `SdTable` and `SdTree`. The [manifest](../parity/angular-baseline.json) has the reasons, and the [component table](../angular-parity.md) the evidence.

The [review before 1.0.0](checkpoints/P09-REVIEW-FIXES.md) found two blocking and 19 serious faults in the library, which are repaired. The five serious faults of the guide site are [repaired too](checkpoints/P09-DOCS-FIXES.md), and so are the [medium and small ones](checkpoints/P09-MINOR-FIXES.md) of both. The [public names](checkpoints/P09-API-NAMES.md) are settled.

The [comparison with Angular 3.15](checkpoints/P10-ANGULAR-3-15.md) moved the port to `f10b97102` and added the 19 changes that were missing.

What is left belongs to the owner: the review of the table and the tree, the merge of the batches and the release of 1.0.0. To port later changes of Angular, diff `f10b97102..HEAD` there and follow [P08](PHASE-08-SYNC.md).
