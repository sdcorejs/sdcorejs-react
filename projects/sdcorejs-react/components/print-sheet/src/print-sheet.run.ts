// Adapted from SDCoreJS Angular v19 at 085d4788d (components/print-sheet/src/print-sheet.component), MIT.
import { sdPrintLabelLayout, sdPrintLabelPages } from './print-sheet.layout.js';
import type { SdPrintSheetError } from './print-sheet.model.js';

/** Given to `renderLabel`, once for each label. */
export interface SdPrintLabelContext<T = unknown> {
  item: T;
  /** Of the item in `items`. */
  index: number;
  /** Of the same item, from `0` to `copies - 1`. */
  copy: number;
  /**
   * Leaves this label out of the print: the preview frames it, a warning counts it, and `onError` tells of it once.
   * It may be called during the render of the label.
   */
  fail: (message: string) => void;
}
export interface PrintCell<T> {
  key: string;
  /** Without one the cell of a used sheet stays empty. */
  label?: SdPrintLabelContext<T>;
  /** `index:copy`, the key of a failure. */
  failKey: string;
}
export interface PrintPage<T> {
  key: string;
  number: number;
  cells: PrintCell<T>[];
}
export type Failures = ReadonlyMap<string, string>;
export const NO_FAILURES: Failures = new Map();
type Report = (failures: Failures, news: SdPrintSheetError[]) => void;

let generation = 0;

/** The pages for one set of items, copies and cells. A new run renders its labels anew, so they can fail again. */
export class PrintRun<T> {
  readonly pages: PrintPage<T>[];
  #failures = NO_FAILURES;
  #pending: { key: string; index: number; message: string }[] = [];
  #planned = false;
  #report: Report | null = null;

  /** `cells` is how many labels a page with a grid has, and 0 without a grid. */
  constructor(items: readonly T[], copies: number, startAt: number, cells: number) {
    const id = ++generation;
    const grid = cells ? { cols: cells, rows: 1 } : null;
    const layout = sdPrintLabelLayout({ items: items.length, copies, startAt, grid });
    this.pages = sdPrintLabelPages(layout, copies).map((cells, page) => ({
      key: `${id}:${page}`,
      number: page + 1,
      cells: cells.map((cell) => {
        const key = `${id}:${cell.slot}`;
        if (cell.kind === 'blank') return { key, failKey: '' };
        const { index, copy } = cell;
        const failKey = `${index}:${copy}`;
        return {
          key,
          failKey,
          label: {
            item: items[index] as T,
            index,
            copy,
            fail: (message) => {
              this.#pending.push({ key: failKey, index, message: String(message ?? '') });
              this.#plan();
            },
          },
        };
      }),
    }));
  }
  /** Hears of failures as long as the sheet shows this run. */
  listen(report: Report): () => void {
    this.#report = report;
    this.#plan();
    return () => {
      if (this.#report === report) this.#report = null;
    };
  }
  // Labels mostly fail while they render, when the sheet can not take a new state.
  #plan() {
    if (this.#planned || !this.#report || !this.#pending.length) return;
    this.#planned = true;
    queueMicrotask(() => {
      this.#planned = false;
      if (!this.#report) return;
      const failures = new Map(this.#failures);
      const news: SdPrintSheetError[] = [];
      for (const { key, index, message } of this.#pending) {
        if (failures.has(key)) continue;
        failures.set(key, message);
        news.push({ index, message });
      }
      this.#pending = [];
      if (!news.length) return;
      this.#failures = failures;
      this.#report(failures, news);
    });
  }
}

/** What goes to the printer: labels that did not fail, and the pages with at least one of them. */
export function printable<T>(pages: readonly PrintPage<T>[], failures: Failures) {
  const dropped = new Set<string>();
  let labels = 0;
  for (const page of pages) {
    const kept = page.cells.filter((cell) => cell.label && !failures.has(cell.failKey)).length;
    labels += kept;
    if (!kept) dropped.add(page.key);
  }
  return { labels, pages: pages.length - dropped.size, dropped };
}
