# SdTime

Compared [Angular v19 forms/time](https://github.com/sdcorejs/sdcorejs-angular/tree/81176b46ae4ce4642163adc8b62b9a67483c4be8/versions/v19/projects/sdcorejs-angular/forms/time) at 81176b46. The time value and picker adapter use the framework-independent MIT sources and test vectors. The API is a wall-clock string. No time zone or calendar date is part of the model.

| Source | React contract |
| --- | --- |
| time-value | Parse H:mm and HH:mm, normalize valid input to HH:mm, enforce inclusive boundaries and align minute steps to min or midnight. |
| time-picker.adapter | Only the adapter uses a fixed local date. No date escapes into a field value. |
| time.component | Controlled editing keeps invalid text separate from the last valid model. Empty input commits null. Emit onModelChange before onSdChange. |
| time.component.html and styles | Named field and accessible picker action. Arrow keys step through valid minutes. Disabled, readonly and viewed policies are independent. |

Use `sdValidateTime('08:17', { min: '08:02', step: 15 })` to test alignment. It returns null for a valid value. Model and picker behavior have separate verification.
