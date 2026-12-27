# SdPrintSheet

Pages of a paper size: a receipt, a delivery note, parcel labels or a sheet of labels. It shows them, and when it prints, only they go to the printer. The menu, the toolbar and everything else of the application stay out, and the application needs no `@media print` rules.

```tsx
import { SdPrintSheet } from '@sdcorejs/react/components/print-sheet';

<SdPrintSheet paper="A5" papers={['A5', 'A4']}>
  <h1>Receipt R-0001</h1>
  <p>Received 1,250,000 for order SO-1042.</p>
</SdPrintSheet>;
```

With `renderLabel` it prints one label for each item and copy:

```tsx
<SdPrintSheet
  paper="label-100x150"
  papers={['label-100x150', 'a4-3x8']}
  items={parcels}
  renderLabel={({ item, fail }) => <ParcelLabel parcel={item} onInvalid={fail} />}
  onAfterPrint={markPrinted}
/>
```

## Props

| Prop | Default | Meaning |
| --- | --- | --- |
| `paper`, `onPaperChange` | `'A4'` | The id of a paper, or an own one. An unknown id is A4. |
| `papers` | – | To choose from. Without any there is no choice. A `paper` that is not in the list is shown first. |
| `orientation` | `'portrait'` | `'landscape'` turns the page. |
| `margin` | that of the paper, or `'10mm'` | 1 to 4 lengths in `mm`, like in CSS. Anything else gives a warning in the console, and the margin of the paper is used. |
| `children` | – | The document. |
| `items`, `renderLabel` | – | The labels. `renderLabel({ item, index, copy, fail })` makes one. |
| `copies`, `onCopiesChange` | `1` | Of each item, side by side. |
| `startAt`, `onStartAtChange` | `0` | Empty cells before the first label, for a sheet that is partly used. Only on a paper with a `grid`. The field on the screen counts from 1. |
| `ready` | `true` | `false` as long as the content is being prepared. The button shows it, and `print()` waits. |
| `progress` | – | `{ done, total }`, shown while `ready` is `false`. |
| `preview` | `'fit'` | `'fit'` makes the pages smaller when there is no room, `'actual'` never does, `false` hides them on the screen only. |
| `hideToolbar` | `false` | |
| `toolbar` | – | Own controls, in front of the print button. They are not printed. |
| `autoId`, `className`, `style` | – | With a height, for example `style={{ height: '100%' }}`, the preview scrolls inside. Without one it is as high as its pages. |
| `onBeforePrint()` | – | `print()` or the button is about to open the dialog. |
| `onAfterPrint()` | – | The dialog has closed. The browser does not tell whether something was printed. |
| `onError({ index, message })` | – | Once for each label that failed. |

`paper`, `copies` and `startAt` can be left out: then the sheet keeps them itself.

`ref.print()` opens the dialog and returns a promise that ends when the dialog has closed. It rejects when another sheet is the active one, when the adapter throws, or when the sheet is removed first. Calls during an open dialog share the promise.

## Papers

| `id` | Size | Margin |
| --- | --- | --- |
| `'A4'` | 210×297mm | 10mm |
| `'A5'` | 148×210mm | 10mm |
| `'label-100x150'` | 100×150mm | 3mm |
| `'label-50x30'` | 50×30mm | 2mm |
| `'a4-3x8'` | A4 with 3×8 cells of 70×37mm | 0 |

They are also in `SD_PAPERS`. Label sheets differ by maker, so describe yours:

```tsx
const sheet: SdPaper = {
  id: 'sheet-2x7',
  label: 'A4 · 2×7',
  width: 210,
  height: 297,
  unit: 'mm',
  margin: '15mm 5mm',
  grid: { cols: 2, rows: 7, gapX: 3 },
};
```

Without a `grid` each label is one page. The first element of a label fills its cell without a height of its own.

## Labels that fail

A label calls `fail(message)` when it has nothing useful to print, for example from `onError` of an [`SdBarcode`](../barcode/sd-barcode.md). It is framed in the preview and stays empty on paper. A page without any other label is left out, and a warning counts the labels that failed.

Other items, copies or cells start again: all labels are rendered anew, and can fail again. Another list with the same items does not.

## Printing

- The first sheet on a page is the active one. It puts one style with `@page` in the head, and marks itself and the elements around it. On paper everything beside them is hidden.
- That holds as long as the sheet is there, so Ctrl+P and Cmd+P print the same as the button. They are not taken over and call neither `onBeforePrint` nor `onAfterPrint`. When the sheet is hidden, for example in a closed tab, the browser prints the page as usual.
- A second sheet can not print, and warns in the console. It takes over when the first one is removed.
- The paper is black on white in every theme. What is inside gets the light colors.
- A document is one page that grows. A dashed line shows where a page ends. The browser divides it when it prints, and keeps table rows and pictures together.
- React does not render between `onBeforePrint` and the dialog. To print other content, change it first and call `print()` afterwards.

Another way to print, for example a kiosk shell or a test:

```tsx
<SD_PRINT_SHEET_ADAPTER value={{ print: () => kiosk.print(), onAfterPrint: (done) => kiosk.onDone(done) }}>
  …
</SD_PRINT_SHEET_ADAPTER>
```

## Accessibility

The preview is a region that can be reached with Tab and scrolled with the keyboard. Its caption tells the page and the scale. After the dialog the focus is on the print button again, and the number of labels that were sent is announced. The reason why nothing can be printed is text beside the button.

## Contract

Source [Angular v19 print sheet](https://github.com/sdcorejs/sdcorejs-angular/tree/085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144/versions/v19/projects/sdcorejs-angular/components/print-sheet).

| Angular | React |
| --- | --- |
| `[(paper)]`, `[(copies)]`, `[(startAt)]` | The prop and `onPaperChange`, `onCopiesChange`, `onStartAtChange`. |
| `ng-template[sdPrintLabel]` with `$implicit` | `renderLabel` with `item` |
| `[sdPrintToolbar]` | `toolbar` |
| `(sdBeforePrint)`, `(sdAfterPrint)`, `(sdError)` | `onBeforePrint`, `onAfterPrint`, `onError` |
| The token `SD_PRINT_SHEET_ADAPTER` | A context of the same name. |

Differences:

- Both messages for developers are warnings, not errors.
- An empty field for the copies shows the last number again when it is left.
- Other items in the same order of the same objects keep the labels as they are.

The preview renders every page. For thousands of labels print in parts.

## Status

The [component tests](src/print-sheet.component.spec.tsx) and the [browser tests](../../../../e2e/writing.spec.ts) pass. The behavior was [compared side by side](../../../../scripts/parity/README.md#compare-side-by-side) with Angular, and the [known differences](../../../../docs/parity/known-differences.md#texts-pictures-and-print) are intended. A real printer, Firefox, Safari, phones and screen readers have not been tested.
