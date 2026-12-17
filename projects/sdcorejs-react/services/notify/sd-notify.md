# SdNotifyService

Tell the user about a result without stopping their work. Use [SdConfirmService](../confirm/sd-confirm.md) when you need an answer, and [SdInform](../../components/inform/sd-inform.md) for a message that belongs to one place on the page.

```tsx
import { useSdNotify } from '@sdcorejs/react/services';

const notify = useSdNotify();

notify.success('Đã lưu đơn hàng');
notify.error(['Thiếu số điện thoại', 'Thiếu địa chỉ giao'], { title: 'Chưa thể tạo đơn' });
notify.info('Tệp đã sẵn sàng', { actionLabel: 'Tải xuống', onAction: download, duration: 0 });
```

`SdServicesProvider` shows the messages. Put it inside `SdCoreProvider`, so they use your language and theme.

| Option | Default |
| --- | --- |
| `title` | The name of the type. A list of messages adds their number. |
| `duration` | 3000 ms for `success` and `info`, 5000 ms for `warning` and `error`. Zero keeps the message until it is closed. |
| `actionLabel`, `onAction` | No action. The message stays after the action. Call `remove(id)` with an id from `toasts` to close it. |
| `iconShape` | `square` |

Warnings and errors within half a second of each other become one message without repeated text. The options of the last call apply. Up to five messages show at once, and a new one replaces the oldest.

The time stops while the pointer or the keyboard focus is on a message. Closing a message with the keyboard returns the focus to where it was.

`show(type, message, option)` shows one message at once, without collecting it, and returns the function that removes it. Use it for a state that ends, such as a lost connection.

A message can be a React node. A screen reader hears only the text inside its elements, not the text that a component renders, so keep the important words in plain text.

## Contract

Source [Angular v19 services/notify](https://github.com/sdcorejs/sdcorejs-angular/tree/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/services/notify).

| Angular | React |
| --- | --- |
| `success`, `info`, `warning`, `error`, `remove`, `clearAll`, `clearByType` | Same methods. |
| `toasts` signal | `toasts` with `value` and `subscribe` |
| `html` with a sanitized string | Pass a React node. |
| `ToastData`, `ToastType`, `NotifyOption` | `SdToastData`, `SdToastType`, `SdNotifyOption` |
| `clearAll` keeps the text of warnings and errors that wait, and shows it with the next one | `clearAll` and `clearByType` also drop the text that waits. |
| `defaultShape` of the icon configuration | `iconShape` on the message |

Automation ids are `services-notify-toast-<type>`, `services-notify-live-polite` and `services-notify-live-assertive`.

## Status

Verified at `4aa403a1`. The [service tests](notify.service.spec.tsx) cover collecting, timing, focus, announcements and teardown. The [same steps](../../../../scripts/parity/README.md#compare-side-by-side) gave the same result in Angular, apart from the [known differences](../../../../docs/parity/known-differences.md#found-side-by-side). A screen reader has not been tested.
