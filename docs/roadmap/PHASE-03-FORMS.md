# Forms · P03

Use the [React control conventions](../conventions/react-controls.md), [interaction review](checkpoints/P03-REACT-CONTROLS.md) and [field alignment checks](checkpoints/P03-ANT-FIELDS.md) for subsequent ports.

## Objective and scope

Deliver registered, accessible controls with one event per edit. Follow the detailed scope in [the brief](MASTER-PROMPT.md), part 07. Use the symbol-to-task assignments in [the manifest](../parity/angular-baseline.json).

## Dependencies and Angular reference

Requires P02. Inspect forms except entity-picker, components/operator at the [inventory revision](../parity/angular-inventory.json) and read the applicable secondary entry and shared dependencies before porting.

## Milestones and expected deliverables

- P03-001 — Registration, form policy, touched, dirty and reset
- P03-002 — Custom and asynchronous validators, cancellation and errors
- P03-003 — Input mask, operators, inline, advanced input and templates
- P03-004 — Integrate a multi-field form and validate all selection and date flows
- P03-005 — Port and verify forms
- P03-006 — Port and verify forms/autocomplete
- P03-007 — Port and verify forms/checkbox
- P03-008 — Port and verify forms/chip
- P03-009 — Port and verify forms/chip-calendar
- P03-010 — Port and verify forms/date
- P03-011 — Port and verify forms/date-range
- P03-012 — Port and verify forms/datetime
- P03-013 — Port and verify forms/directives
- P03-014 — Port and verify forms/inline-text
- P03-015 — Port and verify forms/input
- P03-016 — Port and verify forms/input-color
- P03-017 — Port and verify forms/input-number
- P03-018 — Port and verify forms/label
- P03-019 — Port and verify forms/models
- P03-020 — Port and verify forms/radio
- P03-021 — Port and verify forms/input-scan (ported as forms/scan-input, its name before Angular 3.15, then removed on 2026-12-22 on the owner's decision)
- P03-022 — Port and verify forms/segmented
- P03-023 — Port and verify forms/select
- P03-024 — Port and verify forms/switch
- P03-025 — Port and verify forms/textarea
- P03-026 — Port and verify forms/time
- P03-027 — Port and verify forms/time-range
- P03-028 — Port and verify forms/tree-select

## Acceptance and verification

Exercise a real multi-field form, touched, dirty, reset, async races, static and inline modes. Include each control in docs, showcase, type and interaction tests. Each port includes public exports, source contract, documented differences, examples and test evidence. Use focused checks for individual tasks and full verification on integration.

## Known differences

DOM focus and controlled props replace Angular form bindings. Entity picker depends on P06.

## Remaining work and execution

Open work is the task list minus completed scope in [execution records](../../.sdcorejs/docs/react/) and [checkpoints](checkpoints/). See [current counts](MASTER-PLAN.md).

## Integration evidence

[The last check](checkpoints/P07-RECONCILIATION.md) completes P03-006 and P03-022 to P03-028, the last open reviews of the phase. Remarks below that a review is open describe the day of their checkpoint.

[The layout checkpoint](checkpoints/P04-STRUCTURE.md) closes the property gaps of P03-006 and P03-022 through P03-028. These controls now accept HTML attribute values for their flags and publish the automation ids of the Angular source. P03-005 is complete, because `SdFormsModule` has no React counterpart.

[P03 registry and choices](checkpoints/P03-CHOICES.md) covers the registration and validator tasks P03-001 and P03-002. The multi-field interaction test exercises invalid submission, disabled values, zero, false, dependent enabled fields, reset and exactly one checkbox update. P03-007, P03-020, P03-022 and P03-024 have working adapters with partial compatibility. Their package reviews stay open until the differences in each feature document have been resolved or accepted.

[P03 editors](checkpoints/P03-EDITORS.md) adds the interactive adapters for P03-006, P03-016, P03-017, P03-023 and P03-025. The select and autocomplete popups have separate listbox labels. The autocomplete activates the first matching option for a valid keyboard target. Inspect remote replacement, footer predicates, IME, selection and virtual keyboard differences before promoting a baseline.

[P03 operator](checkpoints/P03-OPERATOR.md) connects P04-017 to SdInput. All directly declared SdInput bindings now have public counterparts. This static result alone does not verify transforms, behavior or styling. Continue number and selection adapters separately.

[P03 temporal values](checkpoints/P03-TEMPORAL.md) establishes the time-only model, range constraints, local calendar-day behavior and timestamp serialization. Tests run independently in Asia/Ho_Chi_Minh and America/Los_Angeles. UI controls have separate evidence.

[P03 time editors](checkpoints/P03-TIME.md) adds keyboard controls, local drafts, one aggregate registry entry per range, bounded picker confirmation, static views and two interactive examples. Keep the parity state partial pending an independent Angular interaction comparison.

[P03 label](checkpoints/P03-LABEL.md) completes P03-018 for all six label inputs. The comparison matrix, SSR, declaration probes and top-label tests are documented in [the module guide](../../projects/sdcorejs-react/forms/label/sd-label.md). This decision covers the standalone label only. Keep the containing editors under their own reviews.

[P03 date field](checkpoints/P03-DATE.md) implements P03-010 controlled display and entry, draft and calendar validation, labels, calendar confirmation, time-zone conversion and transformed output. It remains partial pending the extended keyboard, filter and cross-control review. Continue with date ranges, date-time and input parity.

[P03 calendar range](checkpoints/P03-RANGE.md) adds separate endpoints with one aggregate form registration, independent midnight conversion, inclusive calendar summaries, grouped events, cancellation on parent reset and shared selection. P03-011 remains partial at that checkpoint for operators and Angular close-event details.

[P03 date and time](checkpoints/P03-DATETIME.md) implements P03-012 typed drafts, keyboard confirmation, time-zone aware output and native picker confirmation at minute and second precision. All declared Angular inputs and events have a React counterpart. The native panel, inline face and edge cases in the module contract keep the component partial.

[P03 masks](checkpoints/P03-MASK.md) verifies the eleven public mask contracts in P03-015. The reference run exposed a mismatch in UTF-16 offsets with custom tokens. A separate regression test protects parent updates during composition. P03-003 still needs the inline editor integration.

[P03 inline editor](checkpoints/P03-INLINE.md) closes P03-014 for the component and two public types. P03-003 now covers the mask, operator, inline integration and label, value and suffix templates. SdInput retains a separate P03-015 review. Next integrate the selection and date fields under P03-004.

[P03 training schedule](checkpoints/P03-SCHEDULE.md) extends P03-004 with all currently implemented choice, date and time editors. The browser test compares complete objects for two schedules, checks disabled and unmounted fields and resets an invalid draft. Add tree select and the two remaining chip controls when available.

[P03 tree select](checkpoints/P03-TREE-SELECT.md) extends P03-004 with attendee groups. P03-028 now supports filtering, static and lazy sources, nested labels, disabled descendants, unknown keys and typed renderNode. The normalization helper has a verified baseline. The overall component remains partial.

[P03 chips](checkpoints/P03-CHIP.md) adds editable training topics to P03-004. P03-008 covers paste, validation, locked entries, folding and keyboard interaction. The Angular comparison remains partial. Next add multi-date selection under P03-009.

[P03 calendar chips](checkpoints/P03-CHIP-CALENDAR.md) closes P03-004. A series can now exclude individual days within its range. Desktop and mobile browser tests submit and compare both complete schedules. They also exercise validation, unregistration, disabled values and reset. P03-009 has four verified type aliases. The overall calendar port remains partial.

[P03 scan input](checkpoints/P03-SCAN.md) adds keyboard bursts, serial validation, duplicate policy, undo, bounded history, a camera adapter and decoder context. P03-021 has 17 independently verified exports. The whole control and provider remain partial pending device and Angular interaction checks. Next review P03-013.

[P03 template and search adapters](checkpoints/P03-ADAPTERS.md) closes P03-013. The [decision table](../parity/component-parity.md#form-template-and-picker-adapters) maps all eight exports. The controlled search field and size type are verified. Filter reuse now covers table columns and tree selection. Range and month headings use localized summaries. Outstanding picker and selection differences stay with their editor tasks.

[Select filter conditions](checkpoints/P03-SELECT-OPERATOR.md) adds operator selection to P03-023. All directly declared inputs and events have a React mapping. Keep the component partial pending remote label reconciliation, footer predicates and virtual keyboard review.

[Selection reads](checkpoints/P03-SEARCH-READS.md) covers retained remote labels, failed reads, stale results, checksum changes and guarded retry in P03-006 and P03-023. The warehouse examples simulate asynchronous lookups in both controls. Full reviews remain open.

[Selection footer](checkpoints/P03-SELECT-FOOTER.md) covers the P03-023 footer context and two predicate types at the pinned Angular revision. The React adapter supports ordered, conditional content and keyboard entry. Select and its directive mapping remain partial. Check keyboard retry and virtual lists separately.

[Retry from the keyboard](checkpoints/P03-READ-RETRY.md) covers both query and label failures, focus restoration and no extra edit or submission in P03-006 and P03-023. The two warehouse examples allow a one-shot search failure. Composite input, inline interaction and full virtual keyboard review remain open.

[Autocomplete composition](checkpoints/P03-IME.md) covers the P03-006 draft, cancelled searches and exact event order. Observe completion in the city example and search debounce in the warehouse example. Continue virtual navigation and inline editing separately.

[Virtual autocomplete](checkpoints/P03-AUTOCOMPLETE-VIRTUAL.md) adds the 10,000-product example, six visible rows, wrapping arrows, disabled rows and lazy item rendering. P03-006 remains partial for inline and template behavior. Continue P03-023.

[Virtual select](checkpoints/P03-SELECT-VIRTUAL.md) covers navigation in closed and open fields, filtered choices, unknown and disabled values, multiple selection, and remote labels outside the viewport. Compare the inline and projected value behavior before deciding whole-component parity.

[Inline selection](checkpoints/P03-SELECTION-INLINE.md) adds a committed text face and edit button, custom links, keyboard and pointer interaction, and explicit clear for both P03-006 and P03-023. Autocomplete leaves a highlighted result unchanged on Tab. Check public form state and validator timing before deciding parity.

[Selection form state](checkpoints/P03-SELECTION-STATE.md) covers normalized multiple values, delayed validation, silent superseding writes and both types of reset in P03-006 and P03-023. The two delivery examples show form values and errors. Keep the package reviews open for projection and keyboard differences. Next check P03-007.

[Checkbox review](checkpoints/P03-CHECKBOX.md) closes P03-007. All 1,440 synchronized checkbox snapshots matched. The React control now handles bare disabled attributes, keeps the large touch target and exposes its current identifier and view state. The example exercises validation and changing size. Continue P03-008.

[Chip form values](checkpoints/P03-CHIP-STATE.md) covers P03-008 insertion, paste, duplicates, the folded trigger, retained source arrays and registered values. The focused comparison covers 10,080 operations. Review the custom view, separate labels and calendar trigger before closing their package reviews.

[P03-CHIP-VIEW](checkpoints/P03-CHIP-VIEW.md) adds editable previews, linked labels, static template precedence and a measured tooltip for P03-008.

[P03-CHIP-ATTRIBUTES](checkpoints/P03-CHIP-ATTRIBUTES.md) covers the P03-008 attribute transforms, error indicator, counter, sizes and ref. All 1,800 scoped editor snapshots matched. Confirm clean integration before promoting the component.

[P03-CHIP-VERIFIED](checkpoints/P03-CHIP-VERIFIED.md) closes P03-008 at 4aa403a after the 549-file clean copy passed 489 unit checks and 88 Chromium cases.

[P03-CALENDAR-FIELD](checkpoints/P03-CALENDAR-FIELD.md) implements the P03-009 readonly combobox, overflow action, anchored panel, keyboard loop, QA hooks, full localized names and validation on exit.

[P03-CALENDAR-MODEL](checkpoints/P03-CALENDAR-MODEL.md) checks the two control values for P03-009 and compares the preview and static order against v19. All 180 registration and selection scenarios matched.

[P03-CALENDAR-PERIOD](checkpoints/P03-CALENDAR-PERIOD.md) adds the month and year panels and page keys for P03-009. All 3,000 keyboard destinations matched Angular Material in a local comparison across two host zones.

[P03-CALENDAR-VERIFIED](checkpoints/P03-CALENDAR-VERIFIED.md) closes P03-009 at 4aa403a after the 559-file clean copy passed the full verification suite, 500 unit tests and 96 Chromium cases.

[P03-DATE-PANEL](checkpoints/P03-DATE-PANEL.md) connects P03-010 to the same keyboard calendar as P03-009. It disables out-of-range and filtered days, supports Escape and returns focus after one selection. P03-011 and P03-012 retain separate confirmation flows.

[P03-DATE-INLINE](checkpoints/P03-DATE-INLINE.md) adds the inline edit button and custom label slot to P03-010. Display text stays visible during calendar navigation. Link activation, form submission, focus and clear are tested independently.

[P03-DATE-FORM](checkpoints/P03-DATE-FORM.md) keeps condition controls usable on locked dates and aligns empty zoned registration in P03-010. A local Angular reference probe matched 396 form scenarios and 29,660 date and editing comparisons across two host zones.

[P03-DATE-VERIFIED](checkpoints/P03-DATE-VERIFIED.md) closes P03-010 at 4aa403a after the 569-file clean copy passed 514 unit tests and 102 browser cases.

[P03-RANGE-PANEL](checkpoints/P03-RANGE-PANEL.md) implements the P03-011 shared range calendar. Select a start, restart on an earlier day, then close immediately on a valid end. Reopening announces the inclusive day count.

[P03-RANGE-FORM](checkpoints/P03-RANGE-FORM.md) adds range conditions, aggregate data and ref values for P03-011. The model-facing registry now preserves the shape of equivalent empty inputs and each explicit clear.

[P03-RANGE-INLINE](checkpoints/P03-RANGE-INLINE.md) adds a readable inline range with a keyboard edit action, caption and view slots, linked endpoint labels, linked hidden validation and native form submission for P03-011.

[P03-RANGE-VERIFIED](checkpoints/P03-RANGE-VERIFIED.md) closes P03-011 for SdDateRange and SdDateRangeValue at 4aa403a after the clean 580-file integration review.

[P03-DATETIME-PANEL](checkpoints/P03-DATETIME-PANEL.md) adds the P03-012 calendar and clock, independent spinner units, confirmation and cancellation, keyboard focus, inline display and correct zoned registration. The reference comparisons match 4,482 clock and calendar operations and 792 form scenarios.

[P03-DATETIME-CLOCK](checkpoints/P03-DATETIME-CLOCK.md) aligns P03-012 local clock confirmation through spring gaps, keeps impossible dates and out-of-range units invalid and shares boolean attributes and accessible hidden errors with P03-010. All 30,756 tested input strings matched the v19 helpers.

[P03-DATETIME-VERIFIED](checkpoints/P03-DATETIME-VERIFIED.md) closes P03-012 for SdDatetime at 4aa403a after the clean 589-file integration review. P03-013 and P03-014 were already completed.

[P03-INPUT-ATTRIBUTES](checkpoints/P03-INPUT-ATTRIBUTES.md) normalizes string flags, length limits, ref identity and color editor guards. P03-015 remains in progress.

[P03-INPUT-CONDITIONS](checkpoints/P03-INPUT-CONDITIONS.md) keeps the SdInput condition menu reachable during inline editing and makes explicit condition choices clear a parent value exactly once.

[P03-INPUT-EVENTS](checkpoints/P03-INPUT-EVENTS.md) matches the raw touched and dirty flags, coalesces nested Enter and blur notifications and preserves all 232 reference action outcomes.

[P03-INPUT-REF](checkpoints/P03-INPUT-REF.md) completes the public focus and clear controls. A custom clear can stop click propagation even if the field is already empty.

[P03-INPUT-VERIFIED](checkpoints/P03-INPUT-VERIFIED.md) closes P03-015 for SdInput and its eleven previously verified mask exports. P03-016 covers the color editor and HEX pattern.

[P03-COLOR-VERIFIED](checkpoints/P03-COLOR-VERIFIED.md) closes P03-016 for SdInputColor and SD_INPUT_COLOR_HEX_PATTERN after checking swatches, empty states, clears, inline mode, form names and picker delegation.

[P03-NUMBER-CONDITIONS](checkpoints/P03-NUMBER-CONDITIONS.md) implements the numeric operator properties and callback, preserving zero, inline access and form state. P03-017 remains under review.

[P03-NUMBER-VERIFIED](checkpoints/P03-NUMBER-VERIFIED.md) closes P03-017 after checking localized numeric entry, caret placement, clipboard, IME, disabled and locked fields, keyboard, public ref and template behavior.

[P03-MODEL-STATE](checkpoints/P03-MODEL-STATE.md) adds the shared snapshot, viewing and validation helpers and re-exports search and selection types through forms/models. Cleanup now releases only its own registration. P03-019 remains open for temporal comparisons and the Angular-only review.

[P03-MODEL-VERIFIED](checkpoints/P03-MODEL-VERIFIED.md) closes P03-019 with 22 verified React model contracts and 17 decisions for Angular-only or private implementation details. All 39 model symbols have a disposition. See the [source and behavior matrix](../../projects/sdcorejs-react/forms/models/sd-form-control.md#model-review-scope).

[P03-RADIO-VERIFIED](checkpoints/P03-RADIO-VERIFIED.md) closes P03-020 for SdRadio after checking the required and disabled transforms, group naming and error links, silent selection replacement, static text and selection events. The ref refreshes its text with the controlled value.

[P03-SCAN-CAMERA](checkpoints/P03-SCAN-CAMERA.md) covers camera capability checks, cancellation before access, Escape, focus recovery, mobile text entry and the Ant actions for P03-021. Real hardware checks remain open. Continue with P03-022.
