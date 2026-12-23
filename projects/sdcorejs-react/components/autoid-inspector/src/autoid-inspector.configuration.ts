// Adapted from SDCoreJS Angular v19 at 085d4788d (components/autoid-inspector/src/models/autoid-inspector-config.model.ts), MIT.
import { createContext } from 'react';

export interface SdAutoidInspectorConfiguration {
  /** Include open dialogs, menus and other layers. True by default. */
  includeOverlays?: boolean;
  /** Include the page around `root`. False by default. */
  includeShell?: boolean;
  /** More selectors of elements that need a `data-autoid`. The fields and buttons of SDCoreJS always do. */
  extraRequireSelectors?: readonly string[];
  /** The part of the page to scan. `document.body` by default. */
  root?: HTMLElement | null;
  /** Parameters of the current route, for the export. A router knows them, the inspector does not. */
  params?: Readonly<Record<string, string>>;
}

/** Defaults for every inspector below. The `config` of a component wins. `extraRequireSelectors` add up. */
export const SD_AUTOID_INSPECTOR_CONFIGURATION = createContext<SdAutoidInspectorConfiguration | undefined>(
  undefined,
);
