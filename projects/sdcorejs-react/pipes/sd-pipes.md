# Format values

An Angular pipe changes a value inside a template. In React each one is a function, imported from `@sdcorejs/react/pipes`.

```tsx
const format = useSdFormat();

format.date(order.createdAt);          // 17/12/2026
format.datetime(order.createdAt);      // 17/12/2026 23:30:00
format.number(order.total, 0);         // 1,234,568
sdEmpty(format.date(order.deliveredAt)); // "--" while there is no date
```

`useSdFormat` uses the time zone and the number format of `SdCoreProvider`.

| Function | Result |
| --- | --- |
| `sdFormatDate(value, format)` | `dd/MM/yyyy` by default. Null for a missing or invalid date. |
| `sdFormatDatetime(value, format)` | `dd/MM/yyyy HH:mm:ss` by default. Null for a missing or invalid date. |
| `sdFormatNumber(value, digits, format)` | Two digits and `1,234,567.89` by default. Null when the value is not a number. |
| `sdEmpty(value)` | `--` for null, undefined and empty text. Other values are unchanged. |
| `sdView(value)` | Text for a read-only value. `--` also for NaN and an empty list. A list is joined with commas. |
| `sdSafeHtml(html, trusted)` | The object for `dangerouslySetInnerHTML`, or undefined without HTML. |

The date and number functions work without a provider, for example while creating a file. They then use local time and their own defaults. Pass an `SdDateTimeService` as the last argument of a date function for another time zone.

## HTML from data

```tsx
<p dangerouslySetInnerHTML={sdSafeHtml(order.note)} />
```

Scripts, event handlers, frames, styles, ids, `data-*` and unsafe URLs are removed. A form control is removed and its text stays. `trusted` skips this. Use it only for markup written in the application, never for text a user or another system can change. On the server the whole text is escaped, so render this HTML in the browser only.

## Age of a date

```tsx
<SdTimeDifferent value={order.createdAt} different="hour" />
```

It shows "5 minutes ago" in the language of the page and follows the time. `different` is the largest unit: `second`, `minute`, `hour`, `day` or `month`. An older or future date is shown as a date in `format`. All values on the page share one timer, and a date that no longer changes has none. The server renders the date.

## Contract

Source [Angular v19 pipes](https://github.com/sdcorejs/sdcorejs-angular/tree/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/pipes/src).

| Angular | React |
| --- | --- |
| `sdEmpty`, `sdView` | `sdEmpty`, `sdView` |
| `sdFormatDate`, `sdFormatDatetime`, `sdFormatNumber` | The functions of the same name, or `useSdFormat` with the configuration of the provider |
| `sdSafeHtml` returns a `SafeHtml` | `sdSafeHtml` returns `{ __html }` |
| `sdTimeDifferent` returns an observable | `SdTimeDifferent` |
| The age is always in English | The age uses the language of the page |

## Status

Verified at `4aa403a1`. The [tests](src/pipes.spec.tsx) cover zones, formats, HTML, timers and server rendering. The [same steps](../../../scripts/parity/README.md#compare-side-by-side) gave the same result in Angular, apart from the [known differences](../../../docs/parity/known-differences.md#found-side-by-side).
