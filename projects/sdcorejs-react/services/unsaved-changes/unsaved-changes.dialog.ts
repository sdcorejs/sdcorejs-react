import type { SdConfirmService } from '../confirm/confirm.service.js';
import type {
  SdUnsavedChangesConfirmationAdapter,
  SdUnsavedChangesDecision,
  SdUnsavedChangesWindow,
} from './unsaved-changes.model.js';

/** Look up a text of the question, such as its title. */
export type UnsavedChangesText = (name: 'message' | 'title' | 'stay' | 'discard' | 'save') => string;

/** Ask with the browser, where OK discards the changes. */
export function askWithBrowser(
  page: SdUnsavedChangesWindow | null,
  text: UnsavedChangesText,
): SdUnsavedChangesConfirmationAdapter {
  return {
    // Its buttons have no text of their own, so the question names what OK does.
    confirm: ({ message }) =>
      page?.confirm?.(`${message}\n\n${text('discard')}?`) ? ('discard' as const) : ('cancel' as const),
  };
}

/** Ask with the confirm dialog: stay, discard, and save when every changed part can save. */
export function askWithDialog(
  service: SdConfirmService,
  browser: SdUnsavedChangesConfirmationAdapter,
  text: UnsavedChangesText,
): SdUnsavedChangesConfirmationAdapter {
  return {
    async confirm(context) {
      const option = {
        title: text('title'),
        enableBackdropClose: true,
        // A router that blocks Back also moves the history back. That must not answer the question.
        closeOnNavigation: context.reason !== 'navigation',
      };
      try {
        if (context.canSave)
          return await service.withActions<SdUnsavedChangesDecision>(context.message, {
            ...option,
            actions: [
              // The first action has the focus, so Enter does not lose the changes.
              { value: 'cancel', title: text('stay') },
              { value: 'discard', title: text('discard'), color: 'warning' },
              { value: 'save', title: text('save') },
            ],
          });
        await service.confirm(context.message, {
          ...option,
          noTitle: text('stay'),
          yesTitle: text('discard'),
          yesButtonColor: 'warning',
        });
        return 'discard';
      } catch (reason) {
        // The dialog could not load. Without another question the user could never leave.
        return reason === 'CANCEL' ? 'cancel' : browser.confirm(context);
      }
    },
  };
}
