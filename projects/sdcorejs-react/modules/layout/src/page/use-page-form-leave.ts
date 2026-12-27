// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/layout/components/page/page-form-leave.guard), MIT.
import { useCallback } from 'react';
import { useSdI18n } from '../../../../core/index.js';
import type { I18nKey } from '../../../../i18n/index.js';
import { useSdServices } from '../../../../services/provider.js';
import {
  askWithBrowser,
  askWithDialog,
  type UnsavedChangesText,
} from '../../../../services/unsaved-changes/unsaved-changes.dialog.js';

/**
 * Ask before a page with a form is left: "Leave without saving?", with the answers stay and leave, and save and leave when
 * every changed part can save. Call the result where the router asks, for example in the blocker of React Router. True
 * means the user goes. The question of the application stays the same everywhere else.
 */
export function useSdPageFormLeave(): () => Promise<boolean> {
  const { confirm, unsavedChanges } = useSdServices();
  const { t } = useSdI18n();
  return useCallback(
    () =>
      unsavedChanges.confirmLeave({
        reason: 'navigation',
        adapter: {
          confirm(context) {
            // With "save and leave" on the screen, "leave" is easy to mistake for it. Use the words of the service.
            const saving = context.canSave;
            const service = (name: string) => t(('core.service.unsaved-changes.' + name) as I18nKey);
            const page = (name: string) => t(('core.module.layout.page.leave.' + name) as I18nKey);
            const text: UnsavedChangesText = (name) => {
              if (name === 'save') return service(name);
              if (name === 'title' || name === 'stay') return page(name);
              if (name === 'message') return saving ? service(name) : page(name);
              return saving ? service(name) : page('leave');
            };
            const own = context.watchers.find(({ message }) => message)?.message;
            return askWithDialog(confirm, askWithBrowser(window, text), text).confirm({
              ...context,
              message: own ?? text('message'),
            });
          },
        },
      }),
    [confirm, unsavedChanges, t],
  );
}
