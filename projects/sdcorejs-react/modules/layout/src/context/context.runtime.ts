// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/layout/services/context), MIT.

/** What the change of a context needs from the browser. Give another one in tests and demos, so no page loads again. */
export interface SdLayoutContextRuntime {
  /** Load the page again. */
  reload(): void;
  /** Hear of changes that another tab makes in the storage. */
  onStorage(listener: () => void): () => void;
  /** A note of this tab. Undefined when the browser keeps none. */
  readMarker(): string | null | undefined;
  /** Null removes the note. Answers false when it was not kept. */
  writeMarker(value: string | null): boolean;
}

/** Name of that note in the session storage: the context that the page loaded again for. */
export const SD_LAYOUT_CONTEXT_MARKER_KEY = 'sd.layout.context.reconcile-marker';

/** The runtime of a browser window. Without a window nothing happens. */
export function createSdLayoutContextBrowserRuntime(view: Window | null | undefined): SdLayoutContextRuntime {
  const area = (name: 'localStorage' | 'sessionStorage') => {
    try {
      return view?.[name];
    } catch {
      // The browser blocks its storage.
      return undefined;
    }
  };
  return {
    reload: () => view?.location.reload(),
    onStorage(listener) {
      const hear = ({ storageArea }: StorageEvent) => {
        if (storageArea === null || (storageArea && storageArea === area('localStorage'))) listener();
      };
      view?.addEventListener('storage', hear);
      return () => view?.removeEventListener('storage', hear);
    },
    readMarker() {
      try {
        return area('sessionStorage')?.getItem(SD_LAYOUT_CONTEXT_MARKER_KEY);
      } catch {
        return undefined;
      }
    },
    writeMarker(value) {
      try {
        const storage = area('sessionStorage');
        if (!storage) return false;
        if (value === null) storage.removeItem(SD_LAYOUT_CONTEXT_MARKER_KEY);
        else storage.setItem(SD_LAYOUT_CONTEXT_MARKER_KEY, value);
        // Some browsers drop a write without an error.
        return storage.getItem(SD_LAYOUT_CONTEXT_MARKER_KEY) === value;
      } catch {
        return false;
      }
    },
  };
}
