# SdExcelService

Create templates, export rows and read Excel files in the browser.

Install the Excel package in the application. It is an optional peer dependency, so applications without Excel do not download it.

```sh
npm install exceljs@npm:exceljs-lts@4.5.6
```

```tsx
import { useSdExcel } from '@sdcorejs/react/services/excel';

const excel = useSdExcel();
const columns = [
  { field: 'code', title: 'Mã hàng', required: true, width: '120px' },
  { field: 'price', title: 'Đơn giá', numFmt: '#,##0' },
];

await excel.generateTemplate({ fileName: 'mau-hang-hoa.xlsx', columns, sheets });
await excel.export({ fileName: 'hang-hoa.xlsx', columns, items });
await excel.exportCSV({ fileName: 'hang-hoa', columns, items });
const { items, file } = await excel.upload();
```

Import this service from its own path. It is not part of `@sdcorejs/react` or `@sdcorejs/react/services`. The browser loads the Excel package with the first file. Outside React, create `new SdExcelService(t)`.

## Files it writes

The first row has the fields, the second the titles. A third row has the descriptions when one column has a `description`. `sheets` adds lists such as the accepted codes of a column.

`numFmt` formats numbers and `Date` values. Without it a date uses the short date format of Excel. Text stays text, also when it looks like a date. Excel has no time zone and shows the UTC time of a `Date`, so create calendar dates with `Date.UTC`.

Text that starts with `=`, `+`, `-`, `@`, a tab or a line break gets a quote in front. Otherwise a spreadsheet could run a formula that came from your data. A phone number such as `+84…` gets it too.

`exportCSV` adds the current time to the file name.

## Files it reads

`upload` accepts one `.xlsx` file of at most 10 MB. Closing the picker gives `{ items: [], file: null }`. `parse(file)` reads a file you already have.

The first row gives the keys. Every later row is an item, so the titles and descriptions of a template are items as well. Skip them with `items.slice(2)` or `items.slice(3)`. Text is trimmed. An empty cell is null. The texts `SET_NULL` and `SET_EMPTY` mean null and empty text.

Check the values before you use them. A file can contain anything.

## Security notice for the Excel package

`npm audit` reports known problems in packages below `exceljs`, such as `unzipper`. They concern files on a server with Node. The browser build that this service loads does not use them.

`exceljs` still asks for the old versions. Choose the fixed ones in the `package.json` of the application, then run `npm install`:

```json
{
  "overrides": {
    "exceljs": { "unzipper": "0.12.5", "glob": "14.0.9" }
  }
}
```

With these versions `npm audit` reported nothing on 2026-12-17, and writing and reading a file still worked in the browser and in Node.

## Contract

Source [Angular v19 services/excel](https://github.com/sdcorejs/sdcorejs-angular/tree/085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144/versions/v19/projects/sdcorejs-angular/services/excel).

| Angular | React |
| --- | --- |
| `generateTemplate`, `export`, `exportCSV`, `upload`, `parse` | Same methods. `parse` also gives the file. |
| Dependency `exceljs` | Optional peer dependency |

## Status

Verified at `085d4788`. The [tests](src/excel.service.spec.tsx) read the written files back. The [same steps](../../../../scripts/parity/README.md#compare-side-by-side) gave the same result in Angular, apart from the [known differences](../../../../docs/parity/known-differences.md#found-side-by-side). The files have not been opened in Microsoft Excel.
