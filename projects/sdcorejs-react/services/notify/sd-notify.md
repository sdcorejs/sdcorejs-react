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
| `actionLabel`, `onAction` | No action. The message closes with the action, and one click runs it once. |
| `iconShape` | `defaultShape` of `SdIconProvider`, else `square` |

Warnings and errors within half a second of each other become one message without repeated text. The options of the last call apply. Up to five messages show at once, and a new one replaces the oldest. When they need more room than the window has, they scroll.

The time stops while the pointer or the keyboard focus is on a message. Closing a message with the keyboard returns the focus to where it was.

`show(type, message, option)` shows one message at once, without collecting it, and returns the function that removes it. Use it for a state that ends, such as a lost connection.

## Place on the screen

Messages appear in the top right corner, 20 px from the edges. There they can cover the buttons of a page header. Give them another place for the whole application:

```tsx
const configuration = {
  notify: {
    position: 'top-right',
    offset: { block: '72px' }, // below a header of 64 px
    mobile: { position: 'bottom-center', offset: { block: '16px' } },
  },
};

<SdServicesProvider configuration={configuration}>…</SdServicesProvider>;
```

| Field | Meaning |
| --- | --- |
| `position` | `top-right` (default), `top-left`, `top-center`, `bottom-right`, `bottom-left` or `bottom-center`. At the bottom the newest message is nearest the edge. |
| `offset.block` | Distance to the top or bottom edge as a CSS length, `20px` by default |
| `offset.inline` | Distance to the left or right edge. It does not move the centre, and is at most 20 px on a narrow screen. |
| `mobile` | The same fields for phones, by the breakpoints of `viewport`. What you leave out comes from the values above. |

At the bottom of a phone the messages stay above the bar of the system. An inner provider uses the messages of the outer one, so set the place there.

## Content

A message can be a React node. A screen reader hears only the text inside its elements, not the text that a component renders, so keep the important words in plain text.

## Contract

Source [Angular v19 services/notify](https://github.com/sdcorejs/sdcorejs-angular/tree/085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144/versions/v19/projects/sdcorejs-angular/services/notify).

| Angular | React |
| --- | --- |
| `success`, `info`, `warning`, `error`, `remove`, `clearAll`, `clearByType` | Same methods. |
| `toasts` signal | `toasts` with `value` and `subscribe` |
| `html` with a sanitized string | Pass a React node. |
| `ToastData`, `ToastType`, `NotifyOption` | `SdToastData`, `SdToastType`, `SdNotifyOption` |
| `SD_NOTIFY_CONFIGURATION` (since `f10b97102`) | `notify` in the configuration of `SdServicesProvider` |
| `defaultShape` of the icon configuration | `SdIconProvider` around `SdServicesProvider`, or `iconShape` on the message |

Automation ids are `services-notify-toast-<type>`, `services-notify-live-polite` and `services-notify-live-assertive`.

## Status

Verified at `085d4788`. The [service tests](notify.service.spec.tsx) cover collecting, timing, focus, announcements and teardown. The [same steps](../../../../scripts/parity/README.md#compare-side-by-side) gave the same result in Angular, apart from the [known differences](../../../../docs/parity/known-differences.md#found-side-by-side). A screen reader has not been tested.
