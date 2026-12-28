// Adapted from SDCoreJS Angular v19 at 085d4788d (components/preview/src/preview-pdf), MIT.
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { sdIsSafeResourceUrl } from '../../../../utilities/extensions/index.js';
import type {
  PdfErrorEvent,
  PdfErrorReason,
  PdfOutlineItem,
  PdfSource,
  PdfSourceLoader,
  SdPreviewPdfConfiguration,
} from './preview-pdf.types.js';

export type Pdfjs = typeof import('pdfjs-dist');
let library: Promise<Pdfjs> | undefined;
/** The legacy build also runs in browsers that are a few years old. */
export async function loadPdfjs({ workerSrc }: SdPreviewPdfConfiguration): Promise<Pdfjs> {
  library ??= import('pdfjs-dist/legacy/build/pdf.mjs').catch((cause: unknown) => {
    library = undefined;
    const error = new Error(
      'SdPreviewPdf needs the package pdfjs-dist. See https://github.com/sdcorejs/sdcorejs-react/blob/main/projects/sdcorejs-react/components/preview/sd-preview.md',
      { cause },
    );
    // The reader only sees that the file did not open.
    console.warn('[SdPreviewPdf]', error);
    throw error;
  });
  const pdfjs = await library;
  if (workerSrc) pdfjs.GlobalWorkerOptions.workerSrc = workerSrc;
  // The address of a worker depends on the bundler. As a module it runs everywhere, on the main thread.
  else if (!pdfjs.GlobalWorkerOptions.workerSrc)
    // @ts-expect-error -- the worker comes without types
    await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs');
  return pdfjs;
}

export const isLoader = (source: PdfSource | PdfSourceLoader | null | undefined): source is PdfSourceLoader =>
  !!source && typeof source === 'object' && 'load' in source && typeof source.load === 'function';
const hasUrl = (source: PdfSource): source is Extract<PdfSource, { url: string }> =>
  typeof source === 'object' && 'url' in source;

let objects = 0;
const ids = new WeakMap<object, number>();
/** The same text for the same document. An address in a new object is the same document. */
export function keyOf(source: PdfSource | PdfSourceLoader | null | undefined): string {
  if (!source) return '';
  if (typeof source === 'string') return 'url:' + source;
  if (isLoader(source)) return 'load:' + String(source.key);
  if (hasUrl(source))
    return 'url:' + JSON.stringify([source.url, source.httpHeaders, source.withCredentials]);
  const data = 'data' in source && !(source instanceof Uint8Array) ? source.data : source;
  if (!ids.has(data)) ids.set(data, ++objects);
  return 'data:' + ids.get(data);
}

export class PdfFailure extends Error {
  constructor(
    readonly reason: PdfErrorReason,
    message: string,
    /** Asking again can help. */
    readonly renewable = false,
  ) {
    super(message);
  }
}
/** What getDocument reads. Data is copied, because PDF.js hands it to its worker. */
export async function readSource(source: PdfSource, httpHeaders?: Record<string, string>) {
  if (typeof source === 'string' || (source && hasUrl(source))) {
    const from = typeof source === 'string' ? { url: source } : source;
    if (!sdIsSafeResourceUrl(from.url)) throw new PdfFailure('invalid', 'The address is not allowed.');
    return { httpHeaders, ...from };
  }
  const data = source instanceof Blob ? await source.arrayBuffer() : 'data' in source ? source.data : source;
  if (data instanceof Uint8Array || data instanceof ArrayBuffer)
    return { data: new Uint8Array(data).slice() };
  throw new PdfFailure('invalid', 'The source is no PDF document.');
}

const reasons: Record<string, PdfErrorReason> = {
  PasswordException: 'password',
  InvalidPDFException: 'invalid',
  ResponseException: 'network',
  MissingPDFException: 'network',
  UnexpectedResponseException: 'network',
  UnknownErrorException: 'unknown',
  AbortException: 'network',
};
/** Tells why a document does not open. The text of a network error has the address in it, so it stays out. */
export function explain(error: unknown): PdfErrorEvent & { renewable: boolean } {
  if (error instanceof PdfFailure) return error;
  const { name = '', message = '' } = (error ?? {}) as Partial<Error>;
  const reason = reasons[name] ?? (/fetch|network|load failed/i.test(message) ? 'network' : 'unknown');
  return {
    reason,
    message:
      reason === 'network' ? undefined : message.replace(/\b(https?|blob|data):\S+/gi, '…') || undefined,
    renewable: reason === 'network',
  };
}

type Outline = Awaited<ReturnType<PDFDocumentProxy['getOutline']>>;
const limits = { depth: 64, entries: 10_000 };
/** The outline with page numbers. An entry can appear below several others, never below itself. */
export async function readOutline(
  document: PDFDocumentProxy,
  alive: () => boolean,
): Promise<PdfOutlineItem[]> {
  let left = limits.entries;
  async function pageOf(target: string | unknown[] | null): Promise<number | null> {
    try {
      const place = typeof target === 'string' ? await document.getDestination(target) : target;
      const first: unknown = place?.[0];
      const index =
        typeof first === 'number'
          ? first
          : first && typeof first === 'object'
            ? await document.getPageIndex(first as Parameters<PDFDocumentProxy['getPageIndex']>[0])
            : NaN;
      return Number.isInteger(index) && index >= 0 && index < document.numPages ? index + 1 : null;
    } catch {
      // A broken entry stays as text.
      return null;
    }
  }
  async function read(items: Outline, id: string, above: readonly unknown[]): Promise<PdfOutlineItem[]> {
    const result: PdfOutlineItem[] = [];
    for (const [index, item] of (items ?? []).entries()) {
      if (!alive() || left <= 0) break;
      if (above.includes(item) || above.length >= limits.depth) continue;
      left--;
      const own = id + index;
      const url = item.url && /^(https?|mailto):/i.test(item.url) ? item.url : undefined;
      result.push({
        id: own,
        title: item.title?.trim() || '…',
        page: url ? null : await pageOf(item.dest),
        ...(url && { url }),
        children: await read(item.items as Outline, own + '.', [...above, item]),
      });
    }
    return result;
  }
  return read(await document.getOutline(), '', []);
}

/** Prints through a hidden frame, so the page of the application stays out of it. */
export function printPdf(data: Uint8Array<ArrayBuffer>, title: string): Promise<boolean> {
  const url = URL.createObjectURL(new Blob([data], { type: 'application/pdf' }));
  const frame = document.createElement('iframe');
  frame.title = title;
  // A frame without a size prints nothing in some browsers.
  Object.assign(frame.style, {
    position: 'fixed',
    inset: 'auto 100% 100% auto',
    width: '1px',
    height: '1px',
    border: '0',
  });
  frame.setAttribute('aria-hidden', 'true');
  return new Promise((resolve) => {
    let timer = 0;
    const end = (printed: boolean) => {
      window.clearTimeout(timer);
      frame.remove();
      URL.revokeObjectURL(url);
      resolve(printed);
    };
    frame.onerror = () => end(false);
    frame.onload = () => {
      try {
        const view = frame.contentWindow!;
        view.addEventListener('afterprint', () => end(true), { once: true });
        // Some browsers never tell that the dialog closed.
        timer = window.setTimeout(() => end(true), 60_000);
        view.focus();
        view.print();
      } catch {
        end(false);
      }
    };
    frame.src = url;
    document.body.append(frame);
  });
}
