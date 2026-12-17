# SdConfirmService

Ask a question and wait for the answer.

```tsx
import { useSdConfirm } from '@sdcorejs/react/services';

const { confirm, withInput } = useSdConfirm();

async function remove() {
  try {
    await confirm('Không thể khôi phục đơn hàng sau khi xóa.', {
      title: 'Xóa đơn DH-1042?',
      yesTitle: 'Xóa đơn',
      yesButtonColor: 'error',
    });
  } catch {
    return; // The user declined.
  }
  await api.delete('/orders/1042');
}
```

Every promise settles. It rejects with `'CANCEL'` when the user declines, closes the question, goes back, or when the provider is removed.

| Method | Answer |
| --- | --- |
| `confirm(message, option)` | `null` |
| `withInput` | Text. `maxlength` defaults to 255. |
| `withRadio`, `withSelect` | The `valueField` of the chosen item, or a list with `multiple` |
| `withDate`, `withDatetime` | The same text as [SdDate](../../forms/date/sd-date.md) and [SdDatetime](../../forms/datetime/sd-datetime.md) |

An optional question without an answer gives an empty text, an empty list with `multiple`, or `null` from a single `withSelect`.

With `required` the accept button stays disabled while the answer is empty. Text of only spaces counts as empty.

Name the action on the accept button, such as "Xóa đơn". Use `yesButtonColor: 'error'` for an action that cannot be undone. The focus starts on the decline button, or on the field when there is one.

Below 768 pixels the question opens as a sheet. Choose with `view`. Escape and a click outside do nothing unless you set `enableBackdropClose`. Back, Forward and a hash change cancel the question. Set `closeOnNavigation: false` when you ask from a navigation guard.

The dialog and its fields load with the first question. If they cannot load, the promise rejects with that error instead of `'CANCEL'`.

## Contract

Source [Angular v19 services/confirm](https://github.com/sdcorejs/sdcorejs-angular/tree/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/services/confirm).

| Angular | React |
| --- | --- |
| `confirm`, `withInput`, `withRadio`, `withSelect`, `withDate`, `withDatetime` | Same methods and options. |
| HTML in `title` and `message` | React nodes. Line breaks in a text stay. |
| Sheet for a mobile browser | Sheet for a window below the tablet breakpoint of the [viewport service](../viewport/sd-viewport.md) |
| `width` only on `confirm` | `width` on every method |
| Dialog closes on navigation | `closeOnNavigation`, true by default |

The buttons have the automation ids `components-button-confirm-accept` and `components-button-confirm-cancel`.

## Status

Verified at `4aa403a1`. The [service tests](confirm.service.spec.tsx) cover answers, every way to cancel, required fields, focus and the sheet. The [same steps](../../../../scripts/parity/README.md#compare-side-by-side) gave the same result in Angular, apart from the [known differences](../../../../docs/parity/known-differences.md#found-side-by-side).
