# Development checkpoint · P08-ANGULAR-085D478

[Execution, evidence and recovery](../../../.sdcorejs/docs/react/2026-12-22-p08-angular-085d478.md)

**The parity snapshot is Angular `085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144`.** To port later Angular changes, diff `085d4788d..HEAD` in the Angular repository.

This is batch 0 of the [plan for the remaining port](../../../.sdcorejs/plans/react/2026-12-22-remaining-port.md), which the owner approved on 2026-12-22.

What changed in React:

- The faults of Angular issues 213, 214 and 216: a throwing `isDirty`, two questions at once, and a dialog without a name.
- From the five Angular commits after `4aa403a16`: the dialog for unsaved changes with `canSave`, `withActions`, Escape closes a modal, the split button, the action closes its message, digits without a colon in time fields, one report per layout of the splitter, and keys of AltGr and input methods in number fields.
- Message catalogs: the new and changed texts of Angular in five languages.
- The snapshot has 1,482 symbols: 19 more than before, of which 26 are new and 7 are gone. 269 are verified, 57 of them again at the new commit.

Already in React before this batch: the fixes of the tabs, stepper, anchor, window, links, Excel styles, `clearable` of the select and `readonly` of the text area.

Next action — The owner reviews and merges, and releases 1.0.0. Then batch 1A of the plan: table settings, saved configuration, URL sync and grouped columns.
