# SdUnsavedChangesService

Ask before the user loses work they have not saved.

```tsx
import { createSdUnsavedChangesCloseGuard, useSdUnsavedChanges } from '@sdcorejs/react/services';

function OrderForm({ saved }: { saved: Order }) {
  const [order, change] = useState(saved);
  const unsaved = useSdUnsavedChanges({
    id: 'order',
    isDirty: order !== saved,
    message: 'Đơn hàng chưa được lưu.',
    save: () => api.put('/orders/1042', order).then(() => true),
    canSave: isValid(order),
    discard: () => change(saved),
  });
  return <SdModal title="Đơn hàng" beforeClose={createSdUnsavedChangesCloseGuard(unsaved)}>…</SdModal>;
}
```

The question is a dialog of [SdConfirmService](../confirm/sd-confirm.md) with "Ở lại" and "Bỏ thay đổi". It also offers "Lưu và rời" when every changed part has `save` and none sets `canSave` to false. The buttons name what they do, so write `message` as a statement and not as a question. The focus starts on "Ở lại", and Escape means the same.

While something changed, the browser also asks before it closes or reloads the page. Browsers show their own text there. If `isDirty` throws, the part counts as changed.

`confirmLeave` resolves to true when there is nothing to lose, or after the changes were saved or discarded. Return false from `save`, `reset` or `discard` when it did not succeed, and the user stays.

Two calls at the same time share one question. If something else changed while the question was open, the service asks once more about that part.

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

## With tabs

[SdTabRouterOutlet](../../components/tab-router/sd-tab-router.md) keeps the pages of the other tabs, so going from one tab to another loses nothing and needs no question. Closing a tab asks about its page without any code.

Each tab has its own parts, also when two tabs show the same page with the same `id`. A question with the reason `'navigation'` or `'close'` is about the open tab and what belongs to no tab. `confirmLeave()` without a reason asks about every tab. Use that one before the user signs out or leaves the pages with the tabs, and block nothing else:

```tsx
const blocker = useBlocker(({ nextLocation }) => !insideTabs(nextLocation) && unsaved.hasChanges());
```

## Your own question

Supply an adapter for another question. It returns `'save'`, `'discard'` or `'cancel'`. One call can use its own adapter:

```ts
const { withActions } = useSdConfirm();

const adapter = {
  confirm: ({ message, watchers }) =>
    withActions<'cancel' | 'discard' | 'save'>(message, {
      title: `Còn ${watchers.length} mục chưa lưu`,
      actions: [
        { value: 'cancel', title: 'Xem lại' },
        { value: 'discard', title: 'Bỏ hết', color: 'warning' },
        { value: 'save', title: 'Lưu tất cả' },
      ],
      closeOnNavigation: false,
    }),
};
await unsaved.confirmLeave({ adapter });
```

An adapter that fails or rejects keeps the user on the page. The answer `'save'` does so too when `canSave` of the context is false.

A service that you create yourself without a confirm service asks with the browser, where OK discards the changes. So does the dialog when its code cannot load.

## Contract

Source [Angular v19 services/unsaved-changes](https://github.com/sdcorejs/sdcorejs-angular/tree/085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144/versions/v19/projects/sdcorejs-angular/services/unsaved-changes).

| Angular | React |
| --- | --- |
| `register`, `hasChanges`, `confirmLeave`, `saveAll`, `resetAll`, `discardAll` | Same methods. |
| `registrations` and `dirty` signals | The same names with `value` and `subscribe` |
| `dirty` and `destroyed` signals on a registration | Current values |
| The dialog and its texts | The same, from the [confirm service](../confirm/sd-confirm.md) of the provider |
| A signal in `isDirty` | An observer. A function also works. The service reads it when it needs an answer, and `dirty` does not follow it in between. |
| `markPristine` and `markDirty` last until an action | They also end when the source changes. |
| `registerSdUnsavedChangesForm` | `useSdUnsavedChanges` with your own comparison. `SdForm` has no state for the whole form. |
| `sdUnsavedChangesGuard` | The blocker of your router |
| Closing a tab asks only with `beforeClose` | It asks by itself. |
| `confirmLeave` with the reason `'close'` asks about every tab | About the open one. `createSdUnsavedChangesCloseGuard` can be created anywhere. |
| `SD_UNSAVED_CHANGES_CONFIRMATION_ADAPTER`, `SD_UNSAVED_CHANGES_WINDOW` | `adapter` and `window` in the `unsavedChanges` section of the provider configuration |

## Status

Verified at `085d4788`. The [service tests](unsaved-changes.service.spec.tsx) cover questions, scopes, failures, the page guard and the hook. The [same steps](../../../../scripts/parity/README.md#compare-side-by-side) gave the same result in Angular, apart from the [known differences](../../../../docs/parity/known-differences.md#found-side-by-side). A router has not been tested.
