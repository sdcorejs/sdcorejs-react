import { useState } from 'react';
import { useSdConfirm } from '../../../../services/confirm/index.js';

/** Properties for a `SdSideDrawer` with a form. */
export interface FormDrawer {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  /** Asks before unsaved changes are lost, for the close button, Escape and the backdrop. */
  readonly beforeClose: () => Promise<boolean>;
}

/**
 * A drawer that lives while it is open: the screen draws it to open it and takes it away in `onClosed`, so its form always
 * starts from fresh values. `close` closes it without a question, after a save.
 */
export function useFormDrawer({ dirty, saving }: { dirty: boolean; saving: boolean }) {
  const confirm = useSdConfirm();
  const [open, setOpen] = useState(true);
  const drawer: FormDrawer = {
    open,
    onOpenChange: setOpen,
    async beforeClose() {
      if (saving) return false;
      if (!dirty) return true;
      try {
        await confirm.confirm('Thay đổi chưa lưu sẽ bị mất.', {
          title: 'Đóng khi chưa lưu?',
          yesTitle: 'Bỏ thay đổi',
          noTitle: 'Tiếp tục sửa',
          yesButtonColor: 'warning',
        });
        return true;
      } catch {
        return false;
      }
    },
  };
  return { drawer, close: () => setOpen(false) };
}
