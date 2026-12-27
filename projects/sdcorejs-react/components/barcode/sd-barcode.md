# SdBarcode

A Code 128, EAN-13 or QR code as an SVG that has its exact size on paper: for parcel labels, shelves, delivery notes and receipts.

```tsx
import { SdBarcode } from '@sdcorejs/react/components/barcode';

<SdBarcode value="ABC-123" />;
<SdBarcode value="590123412345" format="ean_13" />;
<SdBarcode value={location.code} format="qr_code" onError={({ message }) => report(message)} />;
```

Code 128 and EAN-13 need nothing else. A QR code needs an encoder of the application.

## Props

| Prop | Default | Meaning |
| --- | --- | --- |
| `value` | – | Used as it is, without trimming. Nothing is drawn for `null`, `undefined` and `''`. |
| `format` | `'code_128'` | `'code_128'`, `'ean_13'` or `'qr_code'`: the names of the browser's `BarcodeDetector`. |
| `height` | `48` | Of the bars in px, where 1px is 1/96 inch on paper. Not for QR codes. |
| `moduleWidth` | 0.25, 0.33, 0.5 | The width of one module in millimetres, by format. |
| `showText` | `true` | The value below the code. |
| `errorCorrection` | `'M'` | `'L'`, `'M'`, `'Q'` or `'H'`, for the encoder of QR codes. |
| `ariaLabel` | the format and the value | |
| `autoId` | – | Adds `data-autoid="components-barcode-<autoId>"`. |
| `onError(error)` | – | Once for each value and format that can not be drawn. |

`error` has `value`, `format`, `message` (the text on the screen) and `reason`:

| `reason` | |
| --- | --- |
| `'charset'` | Code 128 takes ASCII 32 to 126, so no accents, tabs or line breaks. EAN-13 takes digits. |
| `'length'` | EAN-13 takes 12 digits, or 13 with the check digit. With 12 it adds the check digit. |
| `'checksum'` | The check digit is wrong. The message names the right one. |
| `'no-encoder'` | There is no `SD_BARCODE_ENCODER` above. |
| `'encoder'` | The encoder threw, or its matrix is empty or not square. |

## QR codes

The library has no encoder of its own. Wrap the one you install, for example `qrcode-generator`:

```tsx
import qrcode from 'qrcode-generator';
import { SD_BARCODE_ENCODER, type SdBarcodeEncoder } from '@sdcorejs/react/components/barcode';

qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];

const encoder: SdBarcodeEncoder = {
  encode(value, { errorCorrection }) {
    const code = qrcode(0, errorCorrection);
    code.addData(value, 'Byte');
    code.make();
    const size = code.getModuleCount();
    return Array.from({ length: size }, (_, row) =>
      Array.from({ length: size }, (_, column) => code.isDark(row, column)),
    );
  },
};

<SD_BARCODE_ENCODER value={encoder}>…</SD_BARCODE_ENCODER>;
```

`encode` gives rows of `true` for dark modules, without the space around the code. It answers at once, so that printing never waits. Throw when the value does not fit. Keep the object stable: another one makes every code again.

## Size and print

| Format | Free space | Example |
| --- | --- | --- |
| Code 128 | 10 modules on each side | `ABC-123` is 33mm wide |
| EAN-13 | 11 left, 7 right | 37.29mm wide |
| QR | 4 modules on each side | A matrix of 21 is 14.5mm wide |

0.25mm is two dots of a label printer with 203 dpi. Keep EAN-13 for shops above 0.264mm.

On the screen the code gets smaller when there is no room. On paper it never does. It is black on white in every theme, also with forced colors.

The text below gets smaller when many digits of Code 128 are longer than the bars. Below a QR code it takes at most three lines.

## Contract

Source [Angular v19 barcode](https://github.com/sdcorejs/sdcorejs-angular/tree/085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144/versions/v19/projects/sdcorejs-angular/components/barcode).

| Angular | React |
| --- | --- |
| The inputs | Props of the same names. |
| `(sdError)` | `onError` |
| The token `SD_BARCODE_ENCODER` | A context of the same name. |

No GS1-128, set A of Code 128, UPC-A, EAN-8, DataMatrix or PDF417, and no export as a picture.

## Status

The [component tests](src/barcode.component.spec.tsx) and the [browser tests](../../../../e2e/writing.spec.ts) pass. The behavior was [compared side by side](../../../../scripts/parity/README.md#compare-side-by-side) with Angular, and the [known differences](../../../../docs/parity/known-differences.md#texts-pictures-and-print) are intended. A scanner, Firefox, Safari, phones and screen readers have not been tested.
