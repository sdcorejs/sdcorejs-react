// Adapted from SDCoreJS Angular v19 at 085d4788d (components/editor/src/plugins/image-upload/utils/validate.utils), MIT.
import type { I18nKey } from '../../../i18n/index.js';
import type { SdEditorImageUploadValidation } from './editor.types.js';

/** A message of the catalog and what goes into it. */
export type ImageProblem = readonly [key: I18nKey, params: Record<string, string | number>];
type Size = Record<'width' | 'height', number>;

const FORMATS = ['jpg', 'png', 'webp', 'gif', 'avif', 'heic'];
const DECODE_TIMEOUT = 15_000;

/** What the first bytes say. The name and the type of a file can be anything. */
async function formatOf(file: File) {
  const head = String.fromCharCode(...new Uint8Array(await file.slice(0, 12).arrayBuffer()));
  if (head.startsWith('\xff\xd8\xff')) return 'jpg';
  if (head.startsWith('\x89PNG\r\n\x1a\n')) return 'png';
  if (head.startsWith('RIFF') && head.endsWith('WEBP')) return 'webp';
  if (/^GIF8[79]a/.test(head)) return 'gif';
  if (/^.{4}ftypavi[fs]/s.test(head)) return 'avif';
  if (/^.{4}ftyphe[iv][cx]/s.test(head)) return 'heic';
  return '';
}

/** Undefined when the browser can not draw the picture, or when `signal` stops the reading. */
function sizeOf(file: File, signal: AbortSignal) {
  return new Promise<Size | undefined>((resolve) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    const finish = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      image.onload = image.onerror = null;
      const { naturalWidth: width, naturalHeight: height } = image;
      image.src = '';
      URL.revokeObjectURL(url);
      resolve(width && height && !signal.aborted ? { width, height } : undefined);
    };
    const timer = setTimeout(finish, DECODE_TIMEOUT);
    signal.addEventListener('abort', finish);
    image.onload = image.onerror = finish;
    image.src = url;
  });
}

const formatName = (name: string) => name.replace(/^\./, '').toLowerCase().replace('jpeg', 'jpg');

/** The first rule that the picture breaks. */
export async function imageProblem(
  file: File,
  rules: SdEditorImageUploadValidation = {},
  signal: AbortSignal,
): Promise<ImageProblem | undefined> {
  const format = await formatOf(file);
  const allowed = rules.allowedFormats?.map(formatName) ?? FORMATS;
  const wrongFormat = [
    'core.component.editor.image.invalid-format',
    { format, allowed: allowed.join(', ') },
  ] as const;
  if (!allowed.includes(format)) return wrongFormat;
  const { maxSizeMB } = rules;
  const sizeMB = file.size / 1024 ** 2;
  if (maxSizeMB !== undefined && sizeMB > maxSizeMB)
    return ['core.component.editor.image.size-exceeded', { sizeMB: sizeMB.toFixed(2), maxSizeMB }];
  if (signal.aborted) return;
  const size = await sizeOf(file, signal);
  if (!size) return wrongFormat;
  const { minWidth = 0, minHeight = 0, maxWidth = Infinity, maxHeight = Infinity } = rules;
  if (size.width < minWidth) return ['core.component.editor.image.min-width', { ...size, min: minWidth }];
  if (size.height < minHeight) return ['core.component.editor.image.min-height', { ...size, min: minHeight }];
  if (size.width > maxWidth) return ['core.component.editor.image.max-width', { ...size, max: maxWidth }];
  if (size.height > maxHeight) return ['core.component.editor.image.max-height', { ...size, max: maxHeight }];
}
