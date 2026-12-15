# SdTimeRange

Compared [Angular v19 forms/time-range](https://github.com/sdcorejs/sdcorejs-angular/tree/81176b46ae4ce4642163adc8b62b9a67483c4be8/versions/v19/projects/sdcorejs-angular/forms/time-range). The MIT value contract is shared with [time](../time/sd-time.md).

| Source | React contract |
| --- | --- |
| time-range-value | Normalize optional from and to independently. Keep explicit null endpoints. Required inputs take precedence over allowOpenEnded. |
| time-range.component | Register one aggregate field. Compare endpoints before emitting model and business events. Keep invalid local text visible. |
| time-range.component.html and styles | Use separate labeled start and end editors. Expose errors for missing endpoints, step, bounds and reverse order. |

`sdValidateTimeRange({from:'12:30',to:'11:30'})` returns range. A range that spans midnight needs a separate business rule.
