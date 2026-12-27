// Adapted from SDCoreJS Angular v19 at 085d4788d (components/barcode/src/barcode.model), MIT.
import { createContext } from 'react';

/** The names of the W3C `BarcodeDetector`, so a scanned format can be printed again as it is. */
export type SdBarcodeFormat = 'code_128' | 'ean_13' | 'qr_code';

/** How much of a QR code can be lost: L 7%, M 15%, Q 25%, H 30%. */
export type SdBarcodeQrErrorCorrection = 'L' | 'M' | 'Q' | 'H';

/**
 * - `length`: EAN-13 without 12 or 13 digits.
 * - `charset`: a character the format does not have. Code 128 takes ASCII 32 to 126, EAN-13 digits.
 * - `checksum`: 13 digits with a wrong check digit.
 * - `no-encoder`: a QR code without `SD_BARCODE_ENCODER`.
 * - `encoder`: the encoder threw, or gave a matrix that is empty or not square.
 */
export type SdBarcodeErrorReason = 'length' | 'charset' | 'checksum' | 'no-encoder' | 'encoder';

export interface SdBarcodeError {
  /** As it was given. */
  readonly value: string;
  readonly format: SdBarcodeFormat;
  readonly reason: SdBarcodeErrorReason;
  /** The text on the screen, in the language of the user. */
  readonly message: string;
}

/** Row by row, `true` for a dark module, without the quiet zone: `SdBarcode` adds 4 modules on each side. */
export type SdBarcodeMatrix = readonly (readonly boolean[])[];

export interface SdBarcodeEncodeOptions {
  readonly format: 'qr_code';
  readonly errorCorrection: SdBarcodeQrErrorCorrection;
}

/** Makes QR codes, usually with a library that the application installs. */
export interface SdBarcodeEncoder {
  /** Gives the matrix at once, so that printing never waits. Throw when the value does not fit. */
  encode(value: string, options: SdBarcodeEncodeOptions): SdBarcodeMatrix;
}

/** The encoder for `format="qr_code"`: `<SD_BARCODE_ENCODER value={encoder}>`. The library has none of its own. */
export const SD_BARCODE_ENCODER = createContext<SdBarcodeEncoder | null>(null);
