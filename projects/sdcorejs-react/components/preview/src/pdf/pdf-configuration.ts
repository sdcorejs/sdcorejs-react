// Adapted from SDCoreJS Angular v19 at 085d4788d (components/preview/src/preview-pdf), MIT.
// Apart from the viewer: the types of `pdfjs-dist` must not be in the way of an application without the package.
import { createContext } from 'react';
import type { SdPreviewPdfConfiguration } from './preview-pdf.types.js';

/** Where the files of `pdfjs-dist` are, for every PDF viewer below. */
export const SD_PREVIEW_PDF_CONFIGURATION = createContext<SdPreviewPdfConfiguration>({});
