import { createContext, useContext } from 'react';

/** What the frame around the screens offers them. */
export interface PatternShell {
  /** The area of the screens, above the sample toolbar. A drawer can open inside it. */
  readonly body: HTMLElement | null;
  /**
   * Opens the drawer with the source of a file, for example `docs/list.md` or `features/product/routes.tsx`. Without a
   * path it opens the feature on the screen.
   */
  readonly openSource: (path?: string) => void;
  /** Starts the current screen again, after a question about unsaved changes. */
  readonly reopen: () => void;
}

export const PatternShellContext = createContext<PatternShell | null>(null);

export function usePatternShell(): PatternShell {
  const shell = useContext(PatternShellContext);
  if (!shell) throw new Error('This part of the pattern screens requires SdPatternRoutes');
  return shell;
}
