// Adapted from SDCoreJS Angular v19 at 085d4788d (components/print-sheet/src/print-sheet.model), MIT.
/** Ids of the built-in papers of `SD_PAPERS`. */
export type SdPaperId = 'A4' | 'A5' | 'label-100x150' | 'label-50x30' | 'a4-3x8';

/** Label grid of a sheet of labels. Lengths are in millimetres. */
export interface SdPaperGrid {
  readonly cols: number;
  readonly rows: number;
  /** Space between two columns, in mm. Default `0`. */
  readonly gapX?: number;
  /** Space between two rows, in mm. Default `0`. */
  readonly gapY?: number;
}

/** A paper size. Lengths are in millimetres, in portrait. */
export interface SdPaper {
  readonly id: string;
  /** In the list of papers. The built-in ones have a translated name. */
  readonly label?: string;
  readonly width: number;
  readonly height: number;
  readonly unit: 'mm';
  /** Labels laid out in cells on one page (a sheet of labels). Without a grid, one label is one page. */
  readonly grid?: SdPaperGrid;
  /** When the prop `margin` is left out: 1 to 4 lengths in `mm`, like in CSS. @defaultValue '10mm' */
  readonly margin?: string;
}

export type SdPrintSheetOrientation = 'portrait' | 'landscape';

/** `'fit'`: shrink the pages to the width of the preview. `'actual'`: 1 mm is 1 CSS mm. `false`: no preview. */
export type SdPrintSheetPreview = 'fit' | 'actual' | false;

/** Labels prepared so far, shown while `ready` is `false`. */
export interface SdPrintSheetProgress {
  readonly done: number;
  readonly total: number;
}

/** Of `onError`: a label called `fail(message)`. `index` is that of the item. */
export interface SdPrintSheetError {
  readonly index: number;
  readonly message: string;
}

const paper = (value: SdPaper): SdPaper =>
  Object.freeze({ ...value, ...(value.grid ? { grid: Object.freeze({ ...value.grid }) } : {}) });

/**
 * Built-in papers. Label papers carry a small margin, and the `a4-3x8` sheet has none: its 3×8 cells of 70×37 mm fill
 * the A4 page. A sheet with other margins or gaps is a custom `SdPaper`.
 */
export const SD_PAPERS: Readonly<Record<SdPaperId, SdPaper>> = Object.freeze({
  A4: paper({ id: 'A4', width: 210, height: 297, unit: 'mm' }),
  A5: paper({ id: 'A5', width: 148, height: 210, unit: 'mm' }),
  'label-100x150': paper({ id: 'label-100x150', width: 100, height: 150, unit: 'mm', margin: '3mm' }),
  'label-50x30': paper({ id: 'label-50x30', width: 50, height: 30, unit: 'mm', margin: '2mm' }),
  'a4-3x8': paper({
    id: 'a4-3x8',
    width: 210,
    height: 297,
    unit: 'mm',
    grid: { cols: 3, rows: 8 },
    margin: '0mm',
  }),
});

/** When neither the prop `margin` nor the paper gives one. */
export const SD_PRINT_SHEET_DEFAULT_MARGIN = '10mm';
