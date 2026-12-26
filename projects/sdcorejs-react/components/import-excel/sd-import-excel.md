# SdImportExcel

A dialog that reads an Excel file, shows what is wrong with its rows and hands the correct ones to the
application. Import it from `@sdcorejs/react/components/import-excel`. It needs the package `exceljs`, see
[SdExcelService](../../services/excel/sd-excel.md).

```tsx
const option: SdImportExcelOption<Customer> = {
  title: 'Import customers',
  fileName: 'customers',
  columns: [
    { field: 'code', title: 'Code', type: 'string', required: true, maxlength: 20 },
    { field: 'phone', title: 'Phone', type: 'string', pattern: '\\d{10,11}' },
    { field: 'birthday', title: 'Birthday', type: 'date', format: 'dd/MM/yyyy' },
    { field: 'tier', title: 'Tier', type: 'values', values: ['GOLD', 'VIP'], checkValueInArray: true },
  ],
  validateItems: (items) => api.findDuplicates(items),
  accept: (items, { file }) => api.createCustomers(items, file),
};

const importer = useRef<SdImportExcelRef>(null);

<SdButton title="Import" onClick={() => importer.current?.open()} />
<SdImportExcel ref={importer} option={option} onClosed={reload} />
```

Keep `option` outside the component or in `useMemo`.

## Props

| Prop       | Meaning                                                 |
| ---------- | ------------------------------------------------------- |
| `option`   | Columns, checks and what to do with the rows. Required. |
| `autoId`   | Id for tests.                                           |
| `onClosed` | Runs after the dialog closed.                           |

## Option

| Field           | Meaning                                                                                     |
| --------------- | ------------------------------------------------------------------------------------------- |
| `columns`       | What the file holds, see below.                                                             |
| `accept`        | Saves the rows. The messages it returns show at their rows. A failure leaves the rows.      |
| `title`         | Title of the dialog.                                                                        |
| `fileName`      | Name of the template and of the file with the results.                                      |
| `limit`         | Most rows of a file. Defaults to 1000.                                                      |
| `sheets`        | Further sheets of the template, for example accepted codes. `items` can be a function.      |
| `transform`     | Changes the rows before the checks.                                                         |
| `validateItem`  | Runs once for each row whose columns have no error.                                         |
| `validateItems` | Runs once when no row has an error. For checks between rows.                                |

A message is `{ idx, errorMessage?, warningMessage? }`, with `idx` as the place in the list from 0. Rows with
a warning can be saved. Messages can hold simple HTML. Scripts, styles and unsafe addresses are removed.

## Columns

Every column has `field`, `title`, `type` and can have `required`, `width`, `description`, `hidden`,
`fontColor`, `fill` and `transform`. `transform` gives the text of the preview and can return a promise.

| Type                       | Further fields                                                 | Value                                        |
| -------------------------- | -------------------------------------------------------------- | -------------------------------------------- |
| `string`                   | `minlength`, `maxlength`, `pattern`                            | Text. An empty cell is `''`.                 |
| `number`                   | `min`, `max`                                                   | Number, or `undefined`                       |
| `bool`                     |                                                                | From true, false, 1 and 0                    |
| `date`, `datetime`, `time` | `format`, `minDate`, `maxDate`                                 | ISO text of a date cell, `Date` of text      |
| `values`, `radio`          | `values`, `checkValueInArray`                                  | The value of the file                        |
| `array`                    | `divideString`, `unitString`, `minlength`, `maxlength` entries | The text of the file                         |

Text of a date has the `format` of its column: `dd/MM/yyyy`, `dd/MM/yyyy HH:mm` or `HH:mm` when it gives none. Then
ISO text is fine too.

Every type takes its `defaultValue` for an empty cell. Dates are clocks in the time zone of
`SdCoreProvider`, or in that of the browser.

## Ref

`open()`, `close()`, `upload()`, `accept()`, `setValidation(messages)`, `view('ALL' | 'SUCCESS' | 'WARNING' |
'ERROR')`, `downloadTemplate()` and `export()`. `setValidation` replaces the messages of all rows.

## Differences from Angular

- `validateItem` runs once per row. Angular runs it after each column, and leaves out rows that end with a
  date.
- The messages `accept` returns show at their rows. Angular ignores them. The dialog says that the rows were
  submitted after `accept` finished, not before.
- `transform` of a column gets `(value, row)`, as its type says. Angular passes `(row, value)`.
- `pattern`, `minDate`, `maxDate` and `radio` are checked. In Angular they have no effect.
- `required` accepts `false` as a value.
- Text in a date column without `format` is read as `dd/MM/yyyy`. Angular takes `01/02/2026` as it is and refuses
  `15/12/2026`.
- A date cell is a clock of the browser when there is no time zone, like text is. Angular reads it as UTC, so
  the day changes west of Greenwich.
- A refused file leaves the rows of the file before.
- The entries of an `array` open in their cell instead of a menu.
- `sdClosed` is `onClosed`.
