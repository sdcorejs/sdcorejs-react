// Adapted from SDCoreJS Angular v19 at 085d4788d (components/upload-file/src/helpers/file-type.ts), MIT.
import {
  GlyphFile,
  GlyphFileArchive,
  GlyphFileAudio,
  GlyphFileImage,
  GlyphFileSpreadsheet,
  GlyphFileText,
  GlyphFileVideo,
  GlyphPresentation,
} from '../../icon/src/lucide.js';

const groups = {
  pdf: ['pdf'],
  word: ['doc', 'docx', 'rtf', 'odt', 'txt'],
  excel: ['xls', 'xlsx', 'csv', 'ods'],
  image: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'avif', 'svg', 'bmp', 'ico', 'heic', 'heif', 'tif', 'tiff'],
  archive: ['zip', 'rar', '7z', 'gz', 'tar'],
  slides: ['ppt', 'pptx', 'odp'],
  video: ['mp4', 'm4v', 'mov', 'avi', 'mkv', 'wmv', 'webm'],
  audio: ['mp3', 'wav', 'ogg', 'm4a'],
};
export type FileGroup = keyof typeof groups | 'other';
const groupOfExtension = new Map(
  Object.entries(groups).flatMap(([group, list]) => list.map((item) => [item, group as FileGroup])),
);
const icons = {
  pdf: GlyphFileText,
  word: GlyphFileText,
  excel: GlyphFileSpreadsheet,
  image: GlyphFileImage,
  archive: GlyphFileArchive,
  slides: GlyphPresentation,
  video: GlyphFileVideo,
  audio: GlyphFileAudio,
  other: GlyphFile,
};
/** Images that no browser draws in every place. They show as a document. */
const unseen = new Set(['tif', 'tiff', 'heic', 'heif']);

/** The extension in lower case, of a name or an address. */
export function extensionOf(name: string | null | undefined): string {
  const path = (name ?? '').split(/[?#]/)[0]!;
  const base = path.slice(path.lastIndexOf('/') + 1);
  const dot = base.lastIndexOf('.');
  return dot > 0 ? base.slice(dot + 1).toLowerCase() : '';
}
export const groupOf = (extension: string): FileGroup => groupOfExtension.get(extension) ?? 'other';
export const isDrawable = (extension: string) => groupOf(extension) === 'image' && !unseen.has(extension);

const MB = 1024 * 1024;
/** `240 KB` or `2.4 MB`, in the number format of the language. Empty when the size is unknown. */
export function formatFileSize(bytes: number | null | undefined, locale: string): string {
  if (!bytes || !(bytes > 0)) return '';
  const format = (value: number, digits: number) =>
    value.toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return bytes < MB ? format(Math.ceil(bytes / 1024), 0) + ' KB' : format(bytes / MB, 1) + ' MB';
}
export const fileMeta = (extension: string, size: number | null | undefined, locale: string) =>
  [extension.toUpperCase(), formatFileSize(size, locale)].filter(Boolean).join(' · ');

export function FileIcon({ extension }: { extension: string }) {
  const group = groupOf(extension);
  const Icon = icons[group];
  return (
    <span className="sd-upload-file__icon" data-group={group}>
      <Icon />
    </span>
  );
}
