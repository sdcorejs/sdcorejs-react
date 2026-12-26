// Adapted from SDCoreJS Angular v19 at 085d4788d (components/preview/src/preview-pdf), MIT.
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from 'pdfjs-dist';
import { explain, isLoader, keyOf, loadPdfjs, readOutline, readSource, type Pdfjs } from './pdf-engine.js';
import type {
  PdfErrorEvent,
  PdfMeta,
  PdfOutlineItem,
  PdfSource,
  SdPreviewPdfConfiguration,
  SdPreviewPdfProps,
} from './preview-pdf.types.js';

/** Where the files of `pdfjs-dist` are, for every PDF viewer below. */
export const SD_PREVIEW_PDF_CONFIGURATION = createContext<SdPreviewPdfConfiguration>({});

/** Times a loader is asked again after the network failed. */
export const renewals = 2;

/** Width and height of an upright page at 100%. */
export type PageSize = readonly [number, number];
export interface OpenPdf {
  pdfjs: Pdfjs;
  document: PDFDocumentProxy;
  meta: PdfMeta;
  /** The name the server gave the file. */
  served?: string;
  first: PageSize;
}
type State =
  | { stage: 'loading'; renewal: number; progress?: number }
  | { stage: 'ready'; pdf: OpenPdf }
  | {
      stage: 'error';
      error: PdfErrorEvent;
      /** The loader was asked again and that did not help. */
      renewed: boolean;
    };
export type PdfState = { stage: 'empty' } | State;

/** Opens the document of a source, and again when the source, the password or the headers change. */
export function usePdfDocument(
  props: Pick<SdPreviewPdfProps, 'source' | 'password' | 'httpHeaders' | 'onLoaded' | 'onLoadError'>,
) {
  const configuration = useContext(SD_PREVIEW_PDF_CONFIGURATION);
  const [attempt, setAttempt] = useState(0);
  const key = keyOf(props.source);
  const token = key && JSON.stringify([key, props.password, props.httpHeaders, attempt]);
  const [state, setState] = useState<{ token: string; state: State }>();
  const [outline, setOutline] = useState<{ token: string; items: PdfOutlineItem[] }>();
  /** What the loader gave. */
  const [resolved, setResolved] = useState<{ key: string; source: PdfSource }>();
  /** How often each page was the reason to ask the loader again. */
  const renewed = useRef({ key: '', pages: new Map<number, number>() });
  const latest = useRef({ props, configuration });
  useLayoutEffect(() => {
    latest.current = { props, configuration };
  });

  useEffect(() => {
    if (!token) return;
    let current = true;
    let task: PDFDocumentLoadingTask | undefined;
    const show = (state: State) => current && setState({ token, state });
    async function open(renewal: number): Promise<OpenPdf> {
      const { props, configuration } = latest.current;
      const { source, password, httpHeaders } = props;
      const { cMapUrl, standardFontDataUrl, wasmUrl } = configuration;
      let given = source!;
      if (isLoader(given)) {
        try {
          given = await given.load();
          if (current) setResolved({ key, source: given });
        } catch (cause) {
          // What the application throws is for its console. It can hold an address.
          console.error('[SdPreviewPdf] The source could not be read.', cause);
          throw Object.assign(new TypeError('network'), { cause });
        }
      }
      const [spec, pdfjs] = await Promise.all([readSource(given, httpHeaders), loadPdfjs(configuration)]);
      if (!current) throw new Error('replaced');
      task = pdfjs.getDocument({
        ...spec,
        password,
        ...(cMapUrl && { cMapUrl, cMapPacked: true }),
        ...(standardFontDataUrl && { standardFontDataUrl }),
        ...(wasmUrl && { wasmUrl }),
      });
      task.onProgress = ({ loaded, total }: { loaded: number; total: number }) =>
        show({ stage: 'loading', renewal, progress: total ? Math.min(1, loaded / total) : undefined });
      const document = await task.promise;
      const [page, data] = await Promise.all([
        document.getPage(1),
        document.getMetadata().catch(() => undefined),
      ]);
      const { width, height } = page.getViewport({ scale: 1, rotation: page.rotate });
      const info = (data?.info ?? {}) as Partial<Record<'Title' | 'Author' | 'Subject', string>>;
      return {
        pdfjs,
        document,
        meta: { title: info.Title, author: info.Author, subject: info.Subject, numPages: document.numPages },
        served:
          (data as { contentDispositionFilename?: string | null } | undefined)?.contentDispositionFilename ??
          undefined,
        first: [width, height],
      };
    }
    async function run() {
      for (let renewal = 0; current; renewal++) {
        if (renewal) show({ stage: 'loading', renewal });
        try {
          const pdf = await open(renewal);
          if (!current) return;
          show({ stage: 'ready', pdf });
          latest.current.props.onLoaded?.({ totalPages: pdf.document.numPages, meta: pdf.meta });
          const items = await readOutline(pdf.document, () => current).catch(() => []);
          if (current) setOutline({ token, items });
          return;
        } catch (error) {
          void task?.destroy();
          if (!current) return;
          const { reason, message, renewable } = explain(error);
          const canRenew = isLoader(latest.current.props.source) && renewable;
          if (canRenew && renewal < renewals) continue;
          const event = { reason, ...(message && { message }) };
          show({ stage: 'error', error: event, renewed: canRenew });
          latest.current.props.onLoadError?.(event);
          return;
        }
      }
    }
    void run();
    return () => {
      current = false;
      void task?.destroy();
    };
  }, [token, key]);

  const now: PdfState = !token
    ? { stage: 'empty' }
    : state?.token === token
      ? state.state
      : { stage: 'loading', renewal: 0 };
  return {
    state: now,
    /** Changes with the document, not with another try. */
    documentKey: key,
    outline: outline?.token === token ? outline.items : undefined,
    resolved: resolved?.key === key ? resolved.source : undefined,
    retry() {
      renewed.current.pages.clear();
      setAttempt((old) => old + 1);
    },
    /** A page could not be read. A signed address can expire while the document is open. */
    onPageError(page: number, error: unknown) {
      const { reason, message, renewable } = explain(error);
      if (!renewable)
        return console.error('[SdPreviewPdf] Page ' + page + ' could not be shown.', message ?? reason);
      if (renewed.current.key !== key) renewed.current = { key, pages: new Map() };
      const { pages } = renewed.current;
      const count = pages.get(page) ?? 0;
      if (isLoader(props.source) && count < renewals) {
        pages.set(page, count + 1);
        setAttempt((old) => old + 1);
        return;
      }
      const event = { reason, ...(message && { message }) };
      setState({ token, state: { stage: 'error', error: event, renewed: isLoader(props.source) } });
      props.onLoadError?.(event);
    },
  };
}
