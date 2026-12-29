// Adapted from SDCoreJS Angular v19 at 085d4788d (components/preview/src/preview-pdf/preview-pdf.types.ts), MIT.
import type { Ref } from 'react';

/** One PDF document. */
export type PdfSource =
  | string
  | Blob
  | ArrayBuffer
  | Uint8Array
  | { url: string; httpHeaders?: Record<string, string>; withCredentials?: boolean }
  | { data: ArrayBuffer | Uint8Array };

/** Asks for a document each time it is needed, for example for a new signed address. */
export interface PdfSourceLoader {
  /** Names the document. The viewer opens it again when the key changes, not when the function does. */
  key: string | number;
  load: () => PdfSource | Promise<PdfSource>;
}

/** A number (1 is 100%), or a size that follows the viewer. */
export type PdfZoomMode = number | 'page-fit' | 'page-width' | 'page-actual';
export type PdfSidebarMode = 'thumbnails' | 'outline' | 'search' | 'none';
export type PdfScrollMode = 'page' | 'continuous';

export interface PdfOutlineItem {
  readonly id: string;
  readonly title: string;
  /** Counts from 1. Null when the entry leads to no page. */
  readonly page: number | null;
  readonly url?: string;
  readonly children: readonly PdfOutlineItem[];
}
export interface PdfMeta {
  title?: string;
  author?: string;
  subject?: string;
  numPages: number;
}
export type PdfErrorReason = 'invalid' | 'password' | 'network' | 'unknown';
export interface PdfLoadEvent {
  totalPages: number;
  meta: PdfMeta;
}
export interface PdfErrorEvent {
  reason: PdfErrorReason;
  /** Without addresses: a signed one gives access to the file. */
  message?: string;
}
export interface PdfSearchOptions {
  caseSensitive?: boolean;
  wholeWord?: boolean;
}
export interface PdfSearchEvent {
  term: string;
  total: number;
  /** The result on show, from 1. 0 when there is none. */
  current: number;
  /** There are more results than the viewer keeps. */
  truncated: boolean;
}

export interface SdPreviewPdfRef {
  readonly page: number;
  readonly totalPages: number;
  /** As a number, also while it follows the width or the page. */
  readonly zoom: number;
  goToPage(page: number): void;
  nextPage(): void;
  prevPage(): void;
  zoomIn(): void;
  zoomOut(): void;
  setZoom(mode: PdfZoomMode): void;
  rotate(direction: 'left' | 'right'): void;
  setScrollMode(mode: PdfScrollMode): void;
  /** `none` closes the side panel. */
  setSidebar(mode: PdfSidebarMode): void;
  /** Returns the number of results. */
  search(term: string, options?: PdfSearchOptions): Promise<number>;
  searchNext(): void;
  searchPrev(): void;
  clearSearch(): void;
  /** Saves the file. False when there is nothing to save. */
  download(): Promise<boolean>;
  /** Call it during a click, or the browser can block the tab. */
  openInNewTab(): boolean;
  print(): Promise<boolean>;
  /** Fills the window, or returns to the size before. */
  toggleFullscreen(): void;
  /** Reads the document again. */
  retry(): void;
  /** Moves the focus to it. */
  focus(): void;
}

export interface SdPreviewPdfProps {
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdPreviewPdfRef>;
  /** A stable name for tests. The elements carry it in `data-autoid`, after the name of the component. */
  autoId?: string | null;
  source?: PdfSource | PdfSourceLoader | null;
  /** Name of the file. Defaults to the name of the source. */
  title?: string | null;
  startPage?: number;
  initialZoom?: PdfZoomMode;
  /** What the side panel shows. `none` leaves it out. */
  sidebar?: PdfSidebarMode;
  /** Opens the side panel at the start, when the viewer is at least 960 pixels wide. */
  sidebarOpen?: boolean;
  scrollMode?: PdfScrollMode;
  /** Shows the controls for pages, zoom and view. The panel, search and file actions stay. */
  showToolbar?: boolean;
  /** Shows the actions that hand over the file. Hiding them does not protect it. */
  downloadable?: boolean;
  password?: string;
  /** Headers for an address. Those of the source win. */
  httpHeaders?: Record<string, string>;
  theme?: 'dark' | 'light';
  autoFocus?: boolean;
  onLoaded?: (event: PdfLoadEvent) => void;
  onPageChange?: (page: number) => void;
  onZoomChange?: (zoom: number) => void;
  onDownload?: (event: { filename: string }) => void;
  /** The data could not be loaded. */
  onLoadError?: (event: PdfErrorEvent) => void;
  onSearchChange?: (event: PdfSearchEvent) => void;
}

/** Where the application serves the files of `pdfjs-dist`. */
export interface SdPreviewPdfConfiguration {
  /**
   * Address of `pdfjs-dist/legacy/build/pdf.worker.min.mjs`. Without it PDF.js works on the main thread, so the page can
   * stall on a large document.
   */
  workerSrc?: string;
  /** Folder of `pdfjs-dist/cmaps/`, for Chinese, Japanese and Korean files without their own fonts. */
  cMapUrl?: string;
  /** Folder of `pdfjs-dist/standard_fonts/`. */
  standardFontDataUrl?: string;
  /** Folder of `pdfjs-dist/wasm/`, for JPEG 2000 and JBIG2 images. */
  wasmUrl?: string;
}
