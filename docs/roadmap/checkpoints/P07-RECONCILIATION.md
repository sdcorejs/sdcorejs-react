# Development checkpoint · P07-RECONCILIATION

[Execution, evidence and recovery](../../../.sdcorejs/docs/react/2026-12-26-p07-reconciliation.md)

**Angular commit compared: `085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144`.** To port later Angular changes, diff `085d4788d..HEAD` in the Angular repository.

This is the last check of the roadmap, P07-004. It covers the symbols that the batches of the [plan for the remaining port](../../../.sdcorejs/plans/react/2026-12-22-remaining-port.md) left partial or planned, most of them older than the plan.

| What | Result |
| --- | --- |
| Components ported before the plan | ran side by side with Angular: avatar, badge, card, data state, highlight, inform, operator, side drawer, switch, segmented, text area, select, autocomplete, time range, tree select, query bar, query builder, viewers for videos and PDF files |
| Models of the query bar, the query builder and the badges | same results as in Angular |
| Texts in five languages | the same, apart from the texts of `forms/scan-input`, which React leaves out |
| Keycloak | ran side by side with a stand-in for the server |
| Types | every declaration compared with Angular |
| Symbols that only Angular needs | each has its reason in the [manifest](../../parity/angular-baseline.json) |

What is left belongs to the owner:

- The review of `SdTable` (P06-017) and `SdTree` (P06-018). Both are ported and compared.
- The merge of the batches and the release of 1.0.0 (P09-005).
