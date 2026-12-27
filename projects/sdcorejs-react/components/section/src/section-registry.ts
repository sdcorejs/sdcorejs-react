// Adapted from SDCoreJS Angular v19 at 085d4788d (components/section/src/section-registry), MIT.
import { createContext } from 'react';

/** A container that lists the sections inside it, such as the table of contents of SdPage. */
export interface SdSectionRegistry {
  /** Add an outermost section. A section with another title registers again. Returns how to remove it. */
  register(section: { readonly title?: string | null }, element: HTMLElement): () => void;
}
export const SD_SECTION_REGISTRY = createContext<SdSectionRegistry | null>(null);
