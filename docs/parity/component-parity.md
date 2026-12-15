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
