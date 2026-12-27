// Adapted from SDCoreJS Angular v19 at 085d4788d (components/barcode/src/barcode.layout), MIT.
// The shape of the picture. The `viewBox` counts in modules on both axes, the size is in millimetres.
import { CODE128_QUIET_ZONE } from './barcode.code128.js';
import { EAN13_GUARDS, EAN13_QUIET_LEFT, EAN13_QUIET_RIGHT } from './barcode.ean13.js';
import type { SdBarcodeFormat, SdBarcodeMatrix } from './barcode.model.js';

/** Two dots of a 203 dpi label printer, the nominal size of GS1, and a module of a QR code. */
export const BARCODE_DEFAULT_MODULE_WIDTH: Readonly<Record<SdBarcodeFormat, number>> = {
  code_128: 0.25,
  ean_13: 0.33,
  qr_code: 0.5,
};
/** Proper names: not translated. */
export const BARCODE_FORMAT_NAME: Readonly<Record<SdBarcodeFormat, string>> = {
  code_128: 'Code 128',
  ean_13: 'EAN-13',
  qr_code: 'QR',
};

/** On each side of a QR code (ISO/IEC 18004). */
const QR_QUIET_ZONE = 4;
/** 1px is 1/96 inch on paper. */
const MM_PER_PX = 25.4 / 96;
/** The width of a character of a monospace font, in em. */
const CHAR_ADVANCE = 0.6;
/** Of the text to read, in modules. */
const FONT_SIZE: Readonly<Record<SdBarcodeFormat, number>> = { code_128: 10, ean_13: 9, qr_code: 5 };
/** So much longer than the other bars. */
const GUARD_EXTENSION = 5;
const QR_MAX_TEXT_LINES = 3;

export interface BarcodeText {
  readonly x: number;
  readonly y: number;
  readonly anchor: 'start' | 'middle' | 'end';
  readonly content: string;
}
export interface BarcodeDrawing {
  readonly viewBox: string;
  /** On paper, such as `33mm`. */
  readonly width: string;
  readonly height: string;
  /** All dark modules in one path. */
  readonly path: string;
  readonly fontSize: number;
  readonly texts: readonly BarcodeText[];
}

const round = (value: number) => Math.round(value * 1000) / 1000;
/** Dark modules side by side, `[from, length]`. */
function* darkRuns(length: number, dark: (index: number) => boolean): Generator<[number, number]> {
  for (let start = 0; start < length; start++) {
    if (!dark(start)) continue;
    let end = start + 1;
    while (end < length && dark(end)) end++;
    yield [start, end - start];
    start = end;
  }
}
const drawing = (
  width: number,
  height: number,
  moduleWidth: number,
  path: string,
  fontSize: number,
  texts: BarcodeText[],
): BarcodeDrawing => ({
  viewBox: `0 0 ${round(width)} ${round(height)}`,
  width: round(width * moduleWidth) + 'mm',
  height: round(height * moduleWidth) + 'mm',
  path,
  fontSize: round(fontSize),
  texts,
});

export function drawLinear(
  format: 'code_128' | 'ean_13',
  data: string,
  modules: string,
  moduleWidth: number,
  heightPx: number,
  showText: boolean,
): BarcodeDrawing {
  const ean = format === 'ean_13';
  const left = ean ? EAN13_QUIET_LEFT : CODE128_QUIET_ZONE;
  const width = left + modules.length + (ean ? EAN13_QUIET_RIGHT : CODE128_QUIET_ZONE);
  const bar = (heightPx * MM_PER_PX) / moduleWidth;
  const guard = bar + GUARD_EXTENSION;
  let path = '';
  for (const [start, length] of darkRuns(modules.length, (index) => modules[index] === '1')) {
    const long = ean && EAN13_GUARDS.some(([from, to]) => start >= from && start < to);
    path += `M${left + start} 0h${length}v${round(long ? guard : bar)}h-${length}z`;
  }
  let fontSize = FONT_SIZE[format];
  const texts: BarcodeText[] = [];
  if (showText && ean) {
    const y = round(bar + fontSize);
    texts.push(
      { x: left - 1, y, anchor: 'end', content: data[0]! },
      { x: left + 24, y, anchor: 'middle', content: data.slice(1, 7) },
      { x: left + 71, y, anchor: 'middle', content: data.slice(7) },
    );
  } else if (showText) {
    // Many digits take less room as bars than as text. The text gets smaller then.
    fontSize = Math.min(fontSize, width / (CHAR_ADVANCE * data.length));
    texts.push({ x: width / 2, y: round(bar + fontSize), anchor: 'middle', content: data });
  }
  const height = showText ? bar + fontSize * 1.25 : ean ? guard : bar;
  return drawing(width, height, moduleWidth, path, fontSize, texts);
}

export const isSquareMatrix = (matrix: unknown): matrix is SdBarcodeMatrix =>
  Array.isArray(matrix) &&
  matrix.length > 0 &&
  matrix.every((row) => Array.isArray(row) && row.length === matrix.length);

/** The text below a QR code in lines as wide as the code. The last one ends with "…" when there are more. */
function wrap(data: string, perLine: number): string[] {
  const letters = Array.from(data);
  const lines = Array.from({ length: Math.ceil(letters.length / perLine) }, (_, line) =>
    letters.slice(line * perLine, (line + 1) * perLine),
  );
  const kept = lines.slice(0, QR_MAX_TEXT_LINES).map((line) => line.join(''));
  if (lines.length > QR_MAX_TEXT_LINES)
    kept[QR_MAX_TEXT_LINES - 1] = lines[QR_MAX_TEXT_LINES - 1]!.slice(0, -1).join('') + '…';
  return kept;
}

export function drawMatrix(
  data: string,
  matrix: SdBarcodeMatrix,
  moduleWidth: number,
  showText: boolean,
): BarcodeDrawing {
  const size = matrix.length + 2 * QR_QUIET_ZONE;
  let path = '';
  matrix.forEach((row, y) => {
    for (const [start, length] of darkRuns(row.length, (index) => row[index]!))
      path += `M${QR_QUIET_ZONE + start} ${QR_QUIET_ZONE + y}h${length}v1h-${length}z`;
  });
  const fontSize = FONT_SIZE.qr_code;
  const perLine = Math.max(1, Math.floor(size / (CHAR_ADVANCE * fontSize)));
  const texts = (showText ? wrap(data, perLine) : []).map((content, line): BarcodeText => {
    return { x: size / 2, y: round(size + fontSize * (0.8 + 1.2 * line)), anchor: 'middle', content };
  });
  return drawing(size, size + fontSize * 1.2 * texts.length, moduleWidth, path, fontSize, texts);
}
