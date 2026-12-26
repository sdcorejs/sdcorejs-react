// Adapted from SDCoreJS Angular v19 at 085d4788d (components/preview/src/preview-pdf), MIT.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist';
import type { Pdfjs } from './pdf-engine.js';
import { drawPdfMatches, type PdfMatch, type PdfText } from './pdf-text.js';
import type { PageSize } from './use-pdf-document.js';

/** Browsers draw nothing on a larger canvas. The page is less sharp there. */
const canvasLimit = { side: 8192, area: 16_000_000 };
const isCancelled = (error: unknown) => /Cancelled|Abort/.test((error as Error | null)?.name ?? '');

/** Draws a page on a new canvas. The one on screen stays until the new one is done. */
export async function drawPage(
  page: PDFPageProxy,
  { scale, rotation, density }: { scale: number; rotation: number; density: number },
  signal: AbortSignal,
): Promise<HTMLCanvasElement> {
  const turned = { rotation: (page.rotate + rotation) % 360 };
  const plain = page.getViewport({ scale: scale * density, ...turned });
  const fit = Math.min(
    1,
    canvasLimit.side / Math.max(plain.width, plain.height),
    Math.sqrt(canvasLimit.area / (plain.width * plain.height)),
  );
  const viewport = fit < 1 ? page.getViewport({ scale: scale * density * fit, ...turned }) : plain;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(viewport.width));
  canvas.height = Math.max(1, Math.round(viewport.height));
  const task = page.render({ canvas, viewport });
  signal.addEventListener('abort', () => task.cancel(), { once: true });
  await task.promise;
  signal.throwIfAborted();
  return canvas;
}

export interface PdfPageProps {
  pdfjs: Pdfjs;
  document: PDFDocumentProxy;
  number: number;
  scale: number;
  rotation: number;
  matches: readonly (PdfMatch & { active: boolean })[];
  textOf: (page: number) => Promise<PdfText>;
  label: string;
  style?: CSSProperties;
  /** Stands in place of a page that cannot be drawn. */
  failure: string;
  onSize: (page: number, size: PageSize) => void;
  /** The matches of the page have their places. */
  onMarks: (layer: HTMLElement) => void;
  onError: (page: number, error: unknown) => void;
}
export function PdfPage({
  pdfjs,
  document,
  number,
  scale,
  rotation,
  matches,
  textOf,
  label,
  style,
  failure,
  onSize,
  onMarks,
  onError,
}: PdfPageProps) {
  const [page, setPage] = useState<PDFPageProxy>();
  const [failed, setFailed] = useState(false);
  const picture = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLDivElement>(null);
  const marks = useRef<HTMLDivElement>(null);
  const [runs, setRuns] = useState<{ map: PdfText; elements: readonly HTMLElement[] }>();
  const fail = (error: unknown) => {
    setFailed(true);
    onError(number, error);
  };
  const latest = useRef({ onSize, fail, textOf, scale });
  useLayoutEffect(() => {
    latest.current = { onSize, fail, textOf, scale };
  });

  useEffect(() => {
    let current = true;
    document.getPage(number).then(
      (proxy) => {
        if (!current) return;
        const { width, height } = proxy.getViewport({ scale: 1, rotation: proxy.rotate });
        latest.current.onSize(number, [width, height]);
        setPage(proxy);
      },
      (error: unknown) => current && latest.current.fail(error),
    );
    return () => {
      current = false;
    };
  }, [document, number]);

  const drawn = useRef(false);
  useEffect(() => {
    const target = picture.current;
    if (!page || !target) return;
    const drawing = new AbortController();
    const draw = () =>
      drawPage(page, { scale, rotation, density: window.devicePixelRatio || 1 }, drawing.signal).then(
        (canvas) => {
          target.replaceChildren(canvas);
          drawn.current = true;
          setFailed(false);
        },
        (error: unknown) => {
          if (!drawing.signal.aborted && !isCancelled(error)) latest.current.fail(error);
        },
      );
    // While the size changes, the picture on screen stretches. It is drawn once at the end.
    const timer = window.setTimeout(() => void draw(), drawn.current ? 150 : 0);
    return () => {
      window.clearTimeout(timer);
      drawing.abort();
    };
  }, [page, scale, rotation]);

  // The text follows the size through a style variable. It is laid out again for another rotation only.
  useEffect(() => {
    const container = text.current;
    if (!page || !container) return;
    let current = true;
    let layer: InstanceType<Pdfjs['TextLayer']> | undefined;
    (async () => {
      const [content, map] = await Promise.all([page.getTextContent(), latest.current.textOf(number)]);
      if (!current) return;
      container.replaceChildren();
      const viewport = page.getViewport({
        scale: latest.current.scale,
        rotation: (page.rotate + rotation) % 360,
      });
      layer = new pdfjs.TextLayer({ textContentSource: content, container, viewport });
      await layer.render();
      if (!current) return;
      const filler = window.document.createElement('div');
      filler.className = 'sd-preview-pdf__filler';
      container.append(filler);
      setRuns({ map, elements: layer.textDivs });
    })().catch((error: unknown) => {
      // The page still shows. Only its text cannot be selected.
      if (current && !isCancelled(error))
        console.error('[SdPreviewPdf] The text of a page could not be read.', error);
    });
    return () => {
      current = false;
      layer?.cancel();
    };
  }, [pdfjs, page, number, rotation]);

  useEffect(() => {
    if (!marks.current || !runs) return;
    drawPdfMatches(marks.current, runs.map, matches, runs.elements);
    onMarks(marks.current);
  }, [runs, matches, onMarks]);

  return (
    <div
      className="sd-preview-pdf__page"
      role="group"
      aria-label={label}
      data-pdf-page={number}
      style={
        {
          ...style,
          '--total-scale-factor': scale,
          '--scale-round-x': '1px',
          '--scale-round-y': '1px',
        } as CSSProperties
      }
    >
      <div ref={picture} className="sd-preview-pdf__picture" aria-hidden="true" />
      <div ref={text} className="sd-preview-pdf__text" data-page={number} />
      <div ref={marks} className="sd-preview-pdf__marks" aria-hidden="true" />
      {failed && <div className="sd-preview-pdf__failure">{failure}</div>}
    </div>
  );
}
