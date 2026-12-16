# Components

See [component index](../angular-parity.md) for source navigation and [the decision manifest](angular-baseline.json) for implementation, missing aliases and evidence. Internal ɵ exports need separate review. An entry point may expose more than one component.

## Verified utilities

The [data-state comparison](../../projects/sdcorejs-react/utilities/data-state/README.md) covers the first fully verified **function**, sdIsEmpty. This does not promote any control that calls it. sdSerializeDataValue has a documented custom serialization difference. The component report is separate from the count of verified symbols.

## Wall-clock helpers and models

At [81176b46](https://github.com/sdcorejs/sdcorejs-angular/tree/81176b46ae4ce4642163adc8b62b9a67483c4be8/versions/v19/projects/sdcorejs-angular/forms) the three clock modules match the corresponding non-import declarations and bodies. The built React modules matched 19,361 direct comparisons in each of two time zones, covering 1,440 minutes, invalid input, the fixed-date adapter and 227 range inputs. The [reproduction commands](../../scripts/parity/README.md) exercise the pinned Git objects. The packed package tests check valid and invalid usage.

| Module | Verified symbols |
| --- | --- |
| time-value | SdTimeParts, SdTimeConstraints, SdTimeValidationError, sdParseTime, sdNormalizeTime, sdTimeToMinutes, sdValidateTime |
| time-picker.adapter | SdTimePickerAdapter, SdDateTimePickerAdapter |
| time-range-value | SdTimeRangeValue, SdTimeRangeConstraints, SdTimeRangeValidationError, sdNormalizeTimeRange, sdValidateTimeRange |

The two interactive components, their model aliases and date transformation policies are reviewed separately. Their behavior remains partial. In particular the React strategy name guard requires an own property on the strategy map.

## Field label

[SdLabel](../../projects/sdcorejs-react/forms/label/sd-label.md) has six inputs and no output events or model. Angular TestBed and the compiled React component agreed across 900 combinations at 81176b46. The Angular icon was isolated with a stand-in. Real Ant Design tooltip text, keyboard navigation, focus targets and responsive accessibility were checked separately. See the [component matrix](../angular-parity.md) for the full SHA and links to both test suites.

## Calendar conversion

The [date-time service](../../projects/sdcorejs-react/services/date-time/sd-date-time.md) is verified against the pinned Angular service using the same utility build. The standalone constructor and React hook replace injection. Each host passed 987 direct comparisons and fixed-clock tests. The date editor has separate evidence and remains partial.

## Form template and picker adapters

P03-013 covers eight Angular exports at [81176b46](https://github.com/sdcorejs/sdcorejs-angular/tree/81176b46ae4ce4642163adc8b62b9a67483c4be8/versions/v19/projects/sdcorejs-angular/forms/directives). The React package exposes one reusable search component and its size type. The five directive classes and the Material calendar header subclass remain Angular-specific. Each underlying user interaction belongs to the consuming component's own review.

| Angular export | React implementation and evidence |
| --- | --- |
| ɵSdSearchField and ɵSdSearchFieldSize | [SdSearchField](../../projects/sdcorejs-react/forms/search-field/sd-search-field.md) and SdSearchFieldSize passed the state, event and type checks in the guide. The public adapter also drives the table and tree-select filters. |
| ɵSdSearchFieldInputDirective | [Controlled input](../../projects/sdcorejs-react/forms/search-field/src/search-field.component.tsx) mirrors parent value and disabled changes on render. React owns focus through the native ref. |
| SdItemDefDefDirective | Selection renderItem receives the typed item directly. The [selection tests](../../projects/sdcorejs-react/forms/select/src/select.component.spec.tsx) exercise custom content with a zero key. |
| SdViewDefDirective | The same tests assert renderView receives the current model, label and selected items. A single item is available at index zero. [Input tests](../../projects/sdcorejs-react/forms/input/src/input.component.spec.tsx) cover raw and formatted values in a custom link. |
| SdLabelDefDirective and SdSuffixDefDirective | The input tests cover renderLabel and an independently updated suffix node. Neither requires an injected TemplateRef. |
| ɵSdCalendarHeader | [Month navigation](../../projects/sdcorejs-react/forms/date/src/month-grid.tsx) owns the localized heading and bounded paging. [Range summary](../../projects/sdcorejs-react/forms/date-range/src/date-range.component.tsx) formats both dates and counts inclusive calendar days through time changes. SdDate, SdDateRange, SdChipCalendar and SdDatetime share the anchored dialog and three navigation views. [Datetime](../../projects/sdcorejs-react/forms/datetime/sd-datetime.md#calendar-and-clock) adds a clock and a separate confirmation step. |

Only the Material subclass is Angular-specific. Each editor has its own selection and confirmation rules. See [known differences](known-differences.md).

## Select footer

At `81176b46ae4ce4642163adc8b62b9a67483c4be8`, the three types in Angular `forms/select/src/select-footer-action.directive.ts` match the default declarations for `SdSelectFooterActionContext`, `SdSelectFooterActionWhen` and `SdSelectFooterActionWhenFn` in [select.types.ts](../../projects/sdcorejs-react/forms/select/src/select.types.ts). React supplies a generic row parameter defaulting to unknown. The [comparison](../../scripts/parity/compare-select-footer.mjs) tests assignment in both directions and evaluates 108 combinations against the pinned preset method. [Browser coverage](../../e2e/showcase.spec.ts) includes focus transfer, Enter and Escape.

The directive maps to [SdSelectFooterAction](../../projects/sdcorejs-react/forms/select/src/select-footer-action.tsx) with an explicit context and children. The mapping stays partial. React evaluates predicates independently, keeps rejected actions hidden and ignores obsolete results. The [interaction tests](../../projects/sdcorejs-react/forms/select/src/select-footer-action.spec.tsx) exercise these differences. See the [control guide](../../projects/sdcorejs-react/forms/select/sd-select.md#footer-actions).
