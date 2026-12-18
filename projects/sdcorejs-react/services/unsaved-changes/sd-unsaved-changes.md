# SdUnsavedChangesService

Ask before the user loses work they have not saved.

```tsx
import { createSdUnsavedChangesCloseGuard, useSdUnsavedChanges } from '@sdcorejs/react/services';

function OrderForm({ saved }: { saved: Order }) {
  const [order, change] = useState(saved);
  const unsaved = useSdUnsavedChanges({
    id: 'order',
    isDirty: order !== saved,
    message: 'Đơn hàng chưa được lưu. Bỏ thay đổi?',
    save: () => api.put('/orders/1042', order).then(() => true),
    discard: () => change(saved),
  });
  return <SdModal title="Đơn hàng" beforeClose={createSdUnsavedChangesCloseGuard(unsaved)}>…</SdModal>;
}
```

While something changed, the browser also asks before it closes or reloads the page. Browsers show their own text there.

`confirmLeave` resolves to true when there is nothing to lose, or after the changes were saved or discarded. Return false from `save`, `reset` or `discard` when it did not succeed, and the user stays.

Use `scope` to check one group alone, for example one tab of several. Outside a component, use `register` on the service and call `destroy` on the result.

## Navigation

The service does not know your router. Ask in its blocker. This is React Router:

```tsx
const blocker = useBlocker(() => unsaved.hasChanges());
useEffect(() => {
  if (blocker.state !== 'blocked') return;
  void unsaved
    .confirmLeave({ reason: 'navigation' })
    .then((leave) => (leave ? blocker.proceed() : blocker.reset()));
}, [blocker, unsaved]);
```

## Your own question

By default the browser asks, and OK discards the changes. Supply an adapter for another question. It returns `'save'`, `'discard'` or `'cancel'`. One call can use its own adapter:

```ts
const { withRadio } = useSdConfirm();

const adapter = {
  confirm: ({ message }) =>
    withRadio<'save' | 'discard'>(message, {
      items: [
        { id: 'save', name: 'Lưu rồi rời đi' },
        { id: 'discard', name: 'Bỏ thay đổi' },
      ],
      valueField: 'id',
      displayField: 'name',
      defaultValue: 'save',
      closeOnNavigation: false,
    }),
};
await unsaved.confirmLeave({ adapter });
```

An adapter that fails or rejects keeps the user on the page.

## Contract

Source [Angular v19 services/unsaved-changes](https://github.com/sdcorejs/sdcorejs-angular/tree/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/services/unsaved-changes).

| Angular | React |
| --- | --- |
| `register`, `hasChanges`, `confirmLeave`, `saveAll`, `resetAll`, `discardAll` | Same methods. |
| `registrations` and `dirty` signals | The same names with `value` and `subscribe` |
| `dirty` and `destroyed` signals on a registration | Current values |
| A signal in `isDirty` | An observer. A function also works. The service reads it when it needs an answer, and `dirty` does not follow it in between. |
| `markPristine` and `markDirty` last until an action | They also end when the source changes. |
| `registerSdUnsavedChangesForm` | `useSdUnsavedChanges` with your own comparison. `SdForm` has no state for the whole form. |
| `sdUnsavedChangesGuard` | The blocker of your router |
| `SD_UNSAVED_CHANGES_CONFIRMATION_ADAPTER`, `SD_UNSAVED_CHANGES_WINDOW` | `adapter` and `window` in the `unsavedChanges` section of the provider configuration |

## Status

Verified at `4aa403a1`. The [service tests](unsaved-changes.service.spec.tsx) cover questions, scopes, failures, the page guard and the hook. The [same steps](../../../../scripts/parity/README.md#compare-side-by-side) gave the same result in Angular, apart from the [known differences](../../../../docs/parity/known-differences.md#found-side-by-side). A router has not been tested.
