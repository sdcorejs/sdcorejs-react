# SDCoreJS React development roadmap

Start with the [brief](MASTER-PROMPT.md), [execution contract](../../.sdcorejs/plans/react/) and [latest checkpoint](checkpoints/P06-FILTERS.md). The development branch is `codex/core-react-roadmap`.

| Phase | Description | Status | Completed | Remaining |
| --- | --- | --- | ---: | ---: |
| [01](PHASE-01-ENVIRONMENT.md) | Environment | Verified | 4 | 0 |
| [02](PHASE-02-FOUNDATION.md) | Foundation | Verified | 9 | 0 |
| [03](PHASE-03-FORMS.md) | Forms | In Progress | 19 | 9 |
| [04](PHASE-04-COMPONENTS.md) | Components | In Progress | 4 | 23 |
| [05](PHASE-05-SERVICES.md) | Services | In Progress | 22 | 6 |
| [06](PHASE-06-DATA.md) | Data | In Progress | 0 | 20 |
| [07](PHASE-07-PATTERNS.md) | Patterns | In Progress | 2 | 40 |
| [08](PHASE-08-SYNC.md) | Sync | Verified | 4 | 0 |
| [09](PHASE-09-RELEASE.md) | Release | In Progress | 4 | 1 |

Counts measure milestones and package reviews, not components. Package review includes every symbol mapped to that task, including a decision for internal or Angular-specific items. Phase scope can finish while broader per-symbol parity remains open. Continue the outstanding forms reviews. Independent P08 and P09 checks apply to the current surface only. Supporting parity tooling P08-002 was brought forward for integration checks.

The [inventory](../parity/angular-inventory.json) records 118 entry points, 1482 distinct path/name pairs and 11 pattern documents. The [manifest](../parity/angular-baseline.json) alone owns implementation status. See [differences](../parity/known-differences.md). Never infer parity from a green build.

Work in phase order. Within phases first settle shared types, then behavior, adapters and integrations. A blocked dependency allows independent work. Review each milestone, record real checks and remaining risks and verify the GitHub SHA. Resume WIP before starting another unit.

## Current integration

**Decisions of the owner on 2026-12-22.** Version 1.0.0 is released after the whole roadmap is done, so every batch of the [plan for the remaining port](../../.sdcorejs/plans/react/2026-12-22-remaining-port.md) belongs to it. `forms/scan-input` is left out of React.

The [layout checkpoint](checkpoints/P04-STRUCTURE.md) adds eleven components (view, section, breadcrumb, tab, stepper, splitter, anchor, quick action, job progress, window and its earlier name) and five services (task, notification, confirmation, viewport and unsaved changes). P03-005 is complete, because its only export is an Angular module. P05-018 is complete, because its exports are internal helpers for the Angular router.

The [helper checkpoint](checkpoints/P05-HELPERS.md) adds the rest of P05: directives, pipes, the global error handler, interceptors, the Excel service and the utility packages. Every symbol of P05 now has a React counterpart or an Angular-only decision. P05-023 is complete, because its only export holds positions for Angular overlays.

The [comparison checkpoint](checkpoints/P05-COMPARISON.md) ran the components and services of these two checkpoints side by side with Angular, found and fixed deviations in React, and completed 20 reviews. The display components, the modal and the side drawer have not run side by side yet. The [Pages checkpoint](checkpoints/P09-PAGES-VISUAL-LANGUAGE.md) put this work and the visual language on the public showcase.

The [filter checkpoint](checkpoints/P06-FILTERS.md) ported the table filters, `SdQueryBar` and `SdQueryBuilder` from Angular `085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144`. P06-015 and P06-016 stay partial.

The [table setup checkpoint](checkpoints/P06-TABLE-SETUP.md) added the setup window, kept filters, resizing, grouped columns, details below a row, commands and URL sync.

The [table rows checkpoint](checkpoints/P06-TABLE-ROWS.md) added tree rows, groups, totals, reordering of rows, badges and shared defaults to the table, and navigation, search, menus and actions to `SdTree`. The [table export and phone checkpoint](checkpoints/P06-TABLE-FILES-PHONE.md) added export, the phone sheets, loading, reload, heights and content slots. The [files checkpoint](checkpoints/P06-FILES.md) added the comparison of two versions, import from Excel, viewers for images, videos and PDF files, uploads, the file explorer and the entity picker. The [access checkpoint](checkpoints/P07-ACCESS.md) added permissions, sign-in, Keycloak, icons, saved views and the inspector for test IDs. The [tab router checkpoint](checkpoints/P04-TAB-ROUTER.md) added pages in tabs. The [layout module checkpoint](checkpoints/P07-LAYOUT.md) added the frame of an application, the frame of a page and pages with one table. It completes batch 3. The [builders checkpoint](checkpoints/P07-BUILDERS.md) added the code editor, the builder of API contracts, the form from a schema with its builder, and screens from the schema of a backend. It completes batch 4. The [planning checkpoint](checkpoints/P07-PLANNING.md) added the calendar, the scheduler, the dispatch board, the kanban board, the timeline, the org chart and the list with a map. It completes batch 5. The [writing checkpoint](checkpoints/P07-WRITING.md) added the two text editors, the image editor, barcodes, print sheets and the AI chat. It completes batch 6. The [patterns checkpoint](checkpoints/P07-PATTERNS.md) added the sample screens with their documents and their mock API. It completes batch 7, the last one of the plan for the remaining port. P06-017 has everything of the Angular table and stays partial until the owner accepts its review. P06-018 stays partial until the owner accepts its review.

See the [alpha audit](ALPHA-AUDIT.md) for checks and limitations, and [Cloud recovery](../cloud-recovery.md) for the checkout sequence. Verified components are SdAnchor, SdAnchorItem, SdJobProgress, SdQuickAction, SdSectionItem, SdSplitterPanel, SdStep, SdTab, SdView, SdChip, SdChipCalendar, SdCheckbox, SdDate, SdDateRange, SdDatetime, SdInput, SdInputColor, SdInputNumber, SdLabel, SdInlineText, SdRadio and SdSearchField. Their parent controls retain separate statuses. The manifest has 252 verified symbols. They include services and helpers from the comparison, 22 shared form contracts, three select footer types, the thirteen form components, the HEX color pattern, the date range value type, the search size type, four calendar chip types, the tree key normalizer, two inline types, the date-time service, 11 mask exports and 15 utility and clock contracts.

Resume P03. The [training form](../architecture/training-form.md) completes the selection and calendar workflow in P03-004. P03-023 now supports filter conditions. The shared selection source now retains labels across queries and popup closure. The P03-023 footer supports static and asynchronous predicates. Both controls support keyboard retry after search and value errors. P03-006 now separates IME drafts and committed choices. P03-006 virtual results support keyboard navigation through 10,000 items. P03-023 covers virtual paging, multiple choice and offscreen labels. Both selectors now retain inline text, support custom views and preserve focus. Their public form state, empty values, validation timing and parent replacement now have regression coverage. P03-007 is verified at the current inventory. P03-008 through P03-020 are verified for the documented React contracts and Angular-only decisions. P03-021 was ported and then removed on the owner's decision of 2026-12-22. Continue P03-022 with segmented selection and overflow navigation. Revisit the selection template and keyboard gaps before closing the forms phase. Keep the documented calendar differences covered when adding new controls. The time-only helpers and picker behavior are covered by [clock comparisons](checkpoints/P08-CLOCK.md) and [time editor tests](checkpoints/P03-TIME.md). Keep the later table, tree, service and CRUD prototypes under review while their dependencies evolve.
