import { createContext } from 'react';

/** A page that stays alive while another one is shown, such as the page of a tab of SdTabRouterOutlet. */
export interface PageScope {
  /** The page is the one on the screen. */
  readonly active: boolean;
}
export const PageScopeContext = createContext<PageScope | null>(null);
