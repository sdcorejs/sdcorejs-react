---
artifact_id: "plan-react-remaining-port-r1"
artifact_kind: "plan"
approval_source: "explicit-user-choice"
approved_by: null
instruction_reference: "Owner reply on 2026-12-22: approve, do batch 0"
change_ref: "react-remaining-port"
commit_policy: "with-change"
owner: "sdcorejs-plan"
source_revision: "5cafdcd89a551a76b2f5c8ccfc675cf01ab2e779"
source_spec: ".sdcorejs/specs/react/2026-12-15-05-16-core-react-roadmap.md"
angular_revision: "085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144"
track: "react"
---
# Plan · Port the rest of Core UI Angular

The parity manifest lists 913 planned symbols at `5cafdcd`, about 106,000 lines of Angular TypeScript and HTML without tests. They are ported in eight batches. Each batch gets its own detailed task list when it starts.

| Batch | Content | Roadmap tasks | Angular lines | Needs |
| --- | --- | --- | ---: | --- |
| 0 | Fix the faults of Angular issues 213, 214 and 216 in React. Compare the five Angular commits `4aa403a16..085d4788d` with the ported modules. Refresh the parity snapshot | P08 | small | – |
| 1A | Table: column settings, saved configuration and filters, URL sync, grouped columns, expand, index column, action menus | P06-017 | 15,300 for batch 1 | 0 |
| 1B | Table: tree rows, grouping, aggregates, row reorder. The open parts of `SdTree` | P06-017, P06-018 | | 1A |
| 1C | Table: Excel and CSV export, phone layout, `loading`, `reload`, `style`, footer templates and the other content slots | P06-017 | | 1A |
| 2 | Upload file, import Excel, audit diff, entity picker, preview, file explorer | P06-012, 013, 014, 019, 020, P07-031 | 15,900 | 1 |
| 3 | Permission, auth, Keycloak, icon, layout, tab router, view tabs, auto id inspector | P07-036, 038, 039, 040, 042, P04-005, 024, 026 | 16,400 | 1 |
| 4 | Code editor, generic form, API contract builder, generic module | P07-017, 021, 025, 037 | 22,100 | 2, 3 |
| 5 | Calendar, scheduler, dispatch board, kanban, timeline, org chart, map panel | P07-019, 022, 027, 028, 030, 033, 034 | 13,800 | – |
| 6 | Editor engine, editor, mini editor, image editor, barcode, print sheet, AI chat | P07-016, 018, 020, 023, 024, 026, 029, 032 | 12,300 | – |
| 7 | The eleven pattern screens | P07-005 to 015, P07-041 | 10,600 | 1 to 4 |

The owner can move batch 3 before batch 2, and batches 5 and 6 to any place.

## Rules for every batch

1. Work on `codex/core-react-roadmap`. One pull request per batch at least; batch 1 has three. The owner decides each merge and every release.
2. Name the Angular commit in the header of each ported file, in the checkpoint and in `docs/angular-parity.md`.
3. Write tests with the code. Compare with Angular side by side where a scenario can run. Take screenshots on desktop and phone, light and dark.
4. All batches belong to 1.0.0. The owner decided on 2026-12-22, after batch 1A, to release it when the whole roadmap is done. Before that, only batch 0 was meant for 1.0.0.

## Technical direction

- The library has no router dependency. The application passes a navigation adapter, as with `SdHref`.
- `tiptap`, `pdfjs-dist`, `prismjs` and `keycloak-js` become optional peer dependencies with their own entry points, as with `exceljs`.
- Drag and drop: `@dnd-kit/core` 6.3.1 was tried with React 19 in batch 1B. It works, but the table does not need it, so it is not added. Batch 5 decides for dragging between lists. See the [execution record](../../docs/react/2026-12-23-p06-table-rows.md).
