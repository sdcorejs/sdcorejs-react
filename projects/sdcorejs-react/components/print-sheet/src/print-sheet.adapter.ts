// Adapted from SDCoreJS Angular v19 at 085d4788d (components/print-sheet/src/print-sheet.adapter), MIT.
import { createContext } from 'react';

/** Printing behind `SdPrintSheet`: replace it to print through a kiosk shell, or to test without a dialog. */
export interface SdPrintSheetAdapter {
  /** Opens the print dialog. */
  print(): void;
  /** Calls `callback` when the dialog has closed. Returns a function that removes the callback. */
  onAfterPrint(callback: () => void): () => void;
}

/** Optional, also a provider: `<SD_PRINT_SHEET_ADAPTER value={adapter}>`. Without one `window.print()` is used. */
export const SD_PRINT_SHEET_ADAPTER = createContext<SdPrintSheetAdapter | null>(null);

export function sdWindowPrintSheetAdapter(view: Window): SdPrintSheetAdapter {
  return {
    print: () => view.print(),
    onAfterPrint(callback) {
      view.addEventListener('afterprint', callback);
      return () => view.removeEventListener('afterprint', callback);
    },
  };
}
