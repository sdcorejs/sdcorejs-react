import { useState } from 'react';

/**
 * The state of a dialog that edits a copy: `data` is there from `show` until the dialog has closed, so it can still be
 * read while the dialog fades out.
 */
export function useEditDialog<T>() {
  const [state, setState] = useState<{ readonly data: T; readonly open: boolean }>();
  const close = () => setState((now) => now && { ...now, open: false });
  return {
    data: state?.data,
    show: (data: T) => setState({ data, open: true }),
    change: (data: T) => setState((now) => now && { ...now, data }),
    close,
    /** For the dialog itself. Render it only while there is `data`. */
    props: {
      open: !!state?.open,
      onOpenChange: (open: boolean) => {
        if (!open) close();
      },
      onClosed: () => setState(undefined),
    },
  };
}
