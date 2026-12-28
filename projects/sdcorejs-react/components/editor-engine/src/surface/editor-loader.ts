import { useCallback, useEffect, useState } from 'react';

export type EditorModule = typeof import('./editor-module.js');

let loaded: EditorModule | undefined;
let loading: Promise<EditorModule> | undefined;

/** Loads the editor once. Fails when the application did not install its packages. */
export function loadEditor(): Promise<EditorModule> {
  loading ??= import('./editor-module.js').then(
    (module) => (loaded = module),
    (cause: unknown) => {
      loading = undefined;
      throw new Error(
        'SdEditor and SdMiniEditor need the tiptap packages. The list to install: https://github.com/sdcorejs/sdcorejs-react/blob/main/projects/sdcorejs-react/components/editor/sd-editor.md',
        { cause },
      );
    },
  );
  return loading;
}

/** The editor when it is there. Without the packages, or without a network, the page can try again. */
export function useEditorModule(): { module: EditorModule | undefined; failed: boolean; retry: () => void } {
  const [module, setModule] = useState<EditorModule | undefined>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const module = loaded ?? (await loadEditor());
        if (active) setModule(module);
      } catch (error) {
        console.warn('[SdEditor]', error);
        if (active) setFailed(true);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [attempt]);
  const retry = useCallback(() => {
    setFailed(false);
    setAttempt((count) => count + 1);
  }, []);
  return { module, failed, retry };
}
