import { FilePickerCancelledError } from '@sdcorejs/utils/errors';
import { BrowserUtilities, StringUtilities, Utilities } from '@sdcorejs/utils/fns';
import { sdIsSafeResourceUrl } from './url-safety.js';

export interface SdUploadOption {
  /** Accepted extensions without the dot. */
  extensions?: string[];
  /** Largest size of one file in MB. */
  maxSizeInMb?: number;
  /** Return a message to refuse a file by its name. */
  validator?: (fileName: string) => string | undefined;
  multiple?: boolean;
}

function upload(option: SdUploadOption & { multiple: true }): Promise<File[] | null>;
function upload(option?: SdUploadOption & { multiple?: false }): Promise<File | null>;
async function upload(option: SdUploadOption = {}): Promise<File | File[] | null> {
  const { multiple, ...rest } = option;
  try {
    return await (multiple
      ? BrowserUtilities.upload({ ...rest, multiple: true })
      : BrowserUtilities.upload(rest));
  } catch (error) {
    if (error instanceof FilePickerCancelledError) return null;
    throw error;
  }
}

/** A file is saved. An absolute http(s) URL opens in a new tab. An unsafe URL is ignored. */
function download(fileOrPath: File | string | null | undefined, fileName?: string | null): void {
  if (typeof fileOrPath !== 'string') return BrowserUtilities.download(fileOrPath, fileName);
  const url = fileOrPath.trim();
  if (sdIsSafeResourceUrl(url)) BrowserUtilities.download(url, fileName, { allowDataUrl: true });
}

/**
 * Read pages of 1000 rows, one after another, until `total` rows have arrived or a page is empty.
 * Use `Utilities.fetchAllByPaging` of `@sdcorejs/utils/fns` to reject an incomplete or changed list.
 */
async function allWithPaging<T = unknown>(
  func: (pageSize: number, pageNumber: number) => Promise<{ items: T[]; total: number }>,
  defaultPageSize?: number,
): Promise<T[]> {
  let rows: T[] = [];
  for (let page = 0; ; page++) {
    const { items, total } = await func(defaultPageSize || 1000, page);
    rows = rows.concat(items);
    if (!items.length || rows.length >= total) return rows;
  }
}

/**
 * Browser and data helpers. Most of them are the functions of `@sdcorejs/utils/fns` under the names
 * Core UI uses.
 */
export const SdUtilities = {
  /** Open the file picker. Cancel resolves to null. A refused file rejects with a translated message. */
  upload,
  download,
  downloadBlob: (blob: Blob, fileName?: string): void => BrowserUtilities.downloadBlob(blob, fileName),
  /** Lower case text without accents and punctuation. */
  changeAliasLowerCase: (alias: unknown): string => StringUtilities.changeAliasLowerCase(alias),
  /** Rejects when the browser refuses access to the clipboard. */
  copyToClipboard: (text: string): Promise<void> => BrowserUtilities.copyToClipboard(text),
  allWithPaging,
  /** A guess. Do not base a security or privacy decision on it. */
  isIncognito: async (): Promise<boolean> => (await BrowserUtilities.detectIncognito()).isPrivate,
  /** True on a phone or tablet by user agent. False on the server. */
  isMobile: (): boolean => typeof navigator !== 'undefined' && BrowserUtilities.isMobile(),
  randomId: (prefix?: string | null): string => Utilities.randomId(prefix),
  hash: (value: unknown): string => Utilities.hash(value),
  /** The last of several equal names wins. */
  parseQueryParams: (query?: string): Record<string, string> => Utilities.parseQueryParams(query),
  generateUuid: (): string => Utilities.generateUuid(),
  /** Read a value by a path such as `user.address.city`. Without a path there is no value. */
  getNestedValue: <T = unknown>(value: unknown, path: string): T | undefined =>
    path ? Utilities.getNestedValue<T>(value, path) : undefined,
};
