// Adapted from SDCoreJS Angular v19 at 085d4788d (components/file-explorer/src/file-explorer.utils.ts), MIT.
import type { SdDateTimeService } from '../../../services/date-time/index.js';
import {
  SD_FILE_EXPLORER_ICON_EXTENSIONS,
  SD_FILE_EXPLORER_ICON_MIME,
  SD_FILE_EXPLORER_ICON_SVGS,
  type SdFileExplorerIconName,
} from './file-explorer-icons.js';
import type { SdFileExplorerItem } from './file-explorer.types.js';

type Named = Pick<SdFileExplorerItem, 'kind' | 'name' | 'mimeType'>;

const extensions = {
  image: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'avif', 'ico', 'heic'],
  pdf: ['pdf'],
  spreadsheet: ['xls', 'xlsx', 'xlsm', 'csv', 'ods', 'numbers'],
  document: ['doc', 'docx', 'odt', 'rtf', 'pages'],
  presentation: ['ppt', 'pptx', 'odp', 'key'],
  video: ['mp4', 'mov', 'avi', 'mkv', 'webm', 'm4v'],
  audio: ['mp3', 'wav', 'ogg', 'flac', 'm4a', 'aac'],
  archive: ['zip', 'rar', '7z', 'tar', 'gz', 'tgz', 'bz2'],
  text: ['txt', 'md', 'json', 'xml', 'log', 'yml', 'yaml', 'html', 'css', 'js', 'ts'],
};
export type FileType = keyof typeof extensions | 'folder' | 'other';
const typeOfExtension = new Map(
  Object.entries(extensions).flatMap(([type, list]) => list.map((item) => [item, type as FileType])),
);
const mimeTypes: [RegExp, FileType][] = [
  [/^image\//, 'image'],
  [/^application\/pdf$/, 'pdf'],
  [/spreadsheet|excel|^text\/csv$/, 'spreadsheet'],
  [/presentation|powerpoint/, 'presentation'],
  [/wordprocessing|msword|opendocument\.text|^application\/rtf$/, 'document'],
  [/^video\//, 'video'],
  [/^audio\//, 'audio'],
  [/zip|rar|7z|tar|gzip|compressed/, 'archive'],
  [/^text\/|json$|xml$/, 'text'],
];

export function fileType(item: Named): FileType {
  if (item.kind === 'folder') return 'folder';
  const mime = (item.mimeType ?? '').toLowerCase();
  const known = mime && mimeTypes.find(([pattern]) => pattern.test(mime));
  if (known) return known[1];
  const dot = item.name.lastIndexOf('.');
  return (dot > 0 && typeOfExtension.get(item.name.slice(dot + 1).toLowerCase())) || 'other';
}

/** The kinds with a preview. */
export type PreviewKind = 'image' | 'pdf' | 'video';
export function previewKind(item: Named): PreviewKind | null {
  const type = fileType(item);
  return type === 'image' || type === 'pdf' || type === 'video' ? type : null;
}

// A name like "x.constructor" must not find a property that every object has.
const lookup = (map: Readonly<Record<string, SdFileExplorerIconName>>, key: string) =>
  Object.hasOwn(map, key) ? map[key] : undefined;

/** The longest known extension wins, then the MIME type. `report.tar.gz` is an archive and `types.d.ts` is code. */
export function iconName(item: Named, open = false): SdFileExplorerIconName {
  if (item.kind === 'folder') return open ? 'folder-open' : 'folder-closed';
  const name = item.name.split(/[\\/]/).pop()!.toLowerCase();
  const parts = name.split('.').slice(1);
  for (let index = 0; index < parts.length; index++) {
    const icon = lookup(SD_FILE_EXPLORER_ICON_EXTENSIONS, parts.slice(index).join('.'));
    if (icon) return icon;
  }
  if (name.startsWith('.env.')) return 'file-code';
  const mime = (item.mimeType ?? '').toLowerCase().split(';', 1)[0]!.trim();
  const family = Object.keys(SD_FILE_EXPLORER_ICON_MIME).find(
    (prefix) => prefix.endsWith('/') && mime.startsWith(prefix),
  );
  return (
    lookup(SD_FILE_EXPLORER_ICON_MIME, mime) ??
    (family ? SD_FILE_EXPLORER_ICON_MIME[family] : undefined) ??
    'file-generic'
  );
}

const urls = new Map<SdFileExplorerIconName, string>();
/** The drawings keep their own colors, so an image element is enough. */
export function iconUrl(name: SdFileExplorerIconName): string {
  let url = urls.get(name);
  if (!url) {
    url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(SD_FILE_EXPLORER_ICON_SVGS[name]);
    urls.set(name, url);
  }
  return url;
}

/** `846 KB`, or `2,4 MB` and `2.4 MB` by the language. */
export function formatBytes(bytes: number | null | undefined, locale: string): string {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes < 0) return '';
  if (bytes < 1024) return bytes + ' B';
  const units = ['KB', 'MB', 'GB', 'TB'];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  const digits = value < 10 ? 1 : 0;
  return new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(value) + ' ' + units[unit];
}

type When = SdFileExplorerItem['modifiedAt'] | null;
const zone = (dates: SdDateTimeService) => (dates.timeZone === 'local' ? undefined : dates.timeZone);

/** Today and yesterday by name, day and month in this year, the whole date before. The language orders the parts. */
export function formatDay(
  value: When,
  now: Date,
  locale: string,
  labels: { today: string; yesterday: string },
  dates: SdDateTimeService,
): string {
  const date = value == null || value === '' ? null : dates.parse(value);
  if (!date) return '';
  const day = dates.toFormat(date, 'yyyy/MM/dd');
  if (day === dates.toFormat(now, 'yyyy/MM/dd')) return labels.today;
  // The last moment before today, so that a day of 23 or 25 hours counts right.
  if (day === dates.toFormat(dates.begin(now)!.getTime() - 1, 'yyyy/MM/dd')) return labels.yesterday;
  const thisYear = dates.toFormat(date, 'yyyy') === dates.toFormat(now, 'yyyy');
  return new Intl.DateTimeFormat(locale, {
    day: '2-digit',
    month: '2-digit',
    year: thisYear ? undefined : 'numeric',
    timeZone: zone(dates),
  })
    .formatToParts(date)
    .filter(({ type }) => type === 'day' || type === 'month' || type === 'year')
    .map((part) => part.value)
    .join('/');
}
export function formatMoment(value: When, locale: string, dates: SdDateTimeService): string {
  const date = value == null || value === '' ? null : dates.parse(value);
  if (!date) return '';
  return new Intl.DateTimeFormat(locale, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: zone(dates),
  }).format(date);
}

/** "tai lieu" finds "Tài liệu". */
export const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u0110\u0111]/g, 'd')
    .toLowerCase()
    .trim();

/** What a callback gives as the reason, or an empty text. */
export function reasonOf(error: unknown): string {
  if (typeof error === 'string') return error;
  const message = error && typeof error === 'object' && 'message' in error ? error.message : undefined;
  return typeof message === 'string' ? message : '';
}

export const foldersFirst = <T>(items: readonly SdFileExplorerItem<T>[]) => [
  ...items.filter(({ kind }) => kind === 'folder'),
  ...items.filter(({ kind }) => kind !== 'folder'),
];
/** An id that is safe inside an automation id. */
export const safeId = (id: string) => id.replace(/[^a-zA-Z0-9_-]/g, '-');
