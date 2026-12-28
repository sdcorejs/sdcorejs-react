// Adapted from SDCoreJS Angular v19 at 085d4788d (components/barcode/src/barcode.component), MIT.
import { use, useEffect, useMemo, useRef } from 'react';
import type { I18nKey } from '../../../i18n/index.js';
import { useSdI18n } from '../../../core/index.js';
import { encodeCode128 } from './barcode.code128.js';
import { encodeEan13 } from './barcode.ean13.js';
import {
  BARCODE_DEFAULT_MODULE_WIDTH,
  BARCODE_FORMAT_NAME,
  drawLinear,
  drawMatrix,
  isSquareMatrix,
} from './barcode.layout.js';
import {
  SD_BARCODE_ENCODER,
  type SdBarcodeEncoder,
  type SdBarcodeError,
  type SdBarcodeErrorReason,
  type SdBarcodeFormat,
  type SdBarcodeMatrix,
  type SdBarcodeQrErrorCorrection,
} from './barcode.model.js';
import { ariaName } from '../../../core/aria-name.js';

export interface SdBarcodeProps {
  /** Not trimmed or repaired. Nothing is drawn for an empty value. */
  value?: string | null;
  /** @defaultValue 'code_128' */
  format?: SdBarcodeFormat;
  /** Of the bars in px, where 1px is 1/96 inch on paper. Not for QR codes. @defaultValue 48 */
  height?: number;
  /** Of one module in millimetres. @defaultValue 0.25 for Code 128, 0.33 for EAN-13, 0.5 for QR */
  moduleWidth?: number | null;
  /** The value below the code. @defaultValue true */
  showText?: boolean;
  /** For the encoder of QR codes. @defaultValue 'M' */
  errorCorrection?: SdBarcodeQrErrorCorrection;
  /** In place of the name of the format and the value. */
  'aria-label'?: string;
  /** The same as `aria-label`. */
  ariaLabel?: string;
  /** A stable name for tests. The elements carry it in `data-autoid`, after the name of the component. */
  autoId?: string;
  /** A class on the outer element. */
  className?: string;
  /** Once for each value and format that can not be drawn. */
  onError?: (error: SdBarcodeError) => void;
}

type Failure = { reason: SdBarcodeErrorReason; key: I18nKey; params?: Record<string, string | number> };
type Symbol =
  | { failure: Failure }
  | { data: string; modules: string; format: 'code_128' | 'ean_13' }
  | { data: string; matrix: SdBarcodeMatrix };

const FORMATS: readonly string[] = Object.keys(BARCODE_FORMAT_NAME);
const positive = (value: unknown) =>
  Number.isFinite(value) && (value as number) > 0 ? (value as number) : null;
const failed = (reason: SdBarcodeErrorReason, name: string, params?: Failure['params']): Symbol => ({
  failure: { reason, key: ('core.component.barcode.' + name) as I18nKey, params },
});

function encodeQr(
  value: string,
  encoder: SdBarcodeEncoder | null,
  errorCorrection: SdBarcodeQrErrorCorrection,
): Symbol {
  if (!encoder) return failed('no-encoder', 'error.no-qr-encoder');
  const broken = failed('encoder', 'error.encoder', { format: BARCODE_FORMAT_NAME.qr_code });
  let matrix: SdBarcodeMatrix;
  try {
    matrix = encoder.encode(value, { format: 'qr_code', errorCorrection });
  } catch {
    return broken;
  }
  if (isSquareMatrix(matrix)) return { data: value, matrix };
  console.warn('[SdBarcode] SD_BARCODE_ENCODER returned an empty or non-square matrix.', matrix);
  return broken;
}
function encode(
  value: string,
  format: SdBarcodeFormat,
  encoder: SdBarcodeEncoder | null,
  errorCorrection: SdBarcodeQrErrorCorrection,
): Symbol {
  if (format === 'qr_code') return encodeQr(value, encoder, errorCorrection);
  if (format === 'code_128') {
    const result = encodeCode128(value);
    if (result.ok) return { data: value, modules: result.modules, format };
    return failed(result.reason, 'error.charset', { value, format: BARCODE_FORMAT_NAME[format] });
  }
  const result = encodeEan13(value);
  if (result.ok) return { data: result.digits, modules: result.modules, format };
  if (result.reason === 'checksum')
    return failed('checksum', 'error.checksum', { value, expected: result.expected });
  return failed(result.reason, 'error.ean', { value });
}

/** A Code 128, EAN-13 or QR code as a black and white SVG that has its exact size on paper. */
export function SdBarcode(props: SdBarcodeProps) {
  const { value, showText = true, errorCorrection, autoId, className, onError } = props;
  const { t } = useSdI18n();
  const given = props.format as string | undefined;
  const format = given && FORMATS.includes(given) ? (given as SdBarcodeFormat) : 'code_128';
  const level = errorCorrection && 'LMQH'.includes(errorCorrection) ? errorCorrection : 'M';
  const encoder = use(SD_BARCODE_ENCODER);
  // Only the value makes the code again. The size and the text only draw it in another way.
  const symbol = useMemo(
    () => (value ? encode(value, format, encoder, level) : null),
    [value, format, encoder, level],
  );
  const failure = symbol && 'failure' in symbol ? symbol.failure : null;
  const message = failure && t(failure.key, failure.params);

  const told = useRef<string | null>(null);
  useEffect(() => {
    const key = failure && format + '\0' + value;
    if (key && key !== told.current)
      onError?.({ value: value!, format, reason: failure.reason, message: message! });
    told.current = key;
  });

  const moduleWidth = positive(props.moduleWidth) ?? BARCODE_DEFAULT_MODULE_WIDTH[format];
  const drawing =
    !symbol || 'failure' in symbol
      ? null
      : 'matrix' in symbol
        ? drawMatrix(symbol.data, symbol.matrix, moduleWidth, showText)
        : drawLinear(
            symbol.format,
            symbol.data,
            symbol.modules,
            moduleWidth,
            positive(props.height) ?? 48,
            showText,
          );
  return (
    <span
      className={['sd-barcode', className].filter(Boolean).join(' ')}
      data-autoid={autoId ? 'components-barcode-' + autoId : undefined}
    >
      {failure && (
        <span className="sd-barcode__error" data-reason={failure.reason}>
          {message}
        </span>
      )}
      {drawing && symbol && 'data' in symbol && (
        <svg
          className="sd-barcode__svg"
          role="img"
          shapeRendering="crispEdges"
          aria-label={
            ariaName(props) ||
            t('core.component.barcode.aria', { format: BARCODE_FORMAT_NAME[format], value: symbol.data })
          }
          data-format={format}
          viewBox={drawing.viewBox}
          width={drawing.width}
          height={drawing.height}
        >
          <path className="sd-barcode__bars" d={drawing.path} />
          {drawing.texts.map(({ x, y, anchor, content }) => (
            <text
              key={`${x} ${y}`}
              className="sd-barcode__text"
              x={x}
              y={y}
              textAnchor={anchor}
              fontSize={drawing.fontSize}
            >
              {content}
            </text>
          ))}
        </svg>
      )}
    </span>
  );
}
