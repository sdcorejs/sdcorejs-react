# SdModal

Use the Ant Design header with the close action at the trailing edge. The legacy `color` prop remains accepted and adds no title divider. The bottom sheet shares its close placement with the side drawer.

Source [Angular v19 modal](https://github.com/sdcorejs/sdcorejs-angular/tree/81176b46ae4ce4642163adc8b62b9a67483c4be8/versions/v19/projects/sdcorejs-angular/components/modal). Compared source, template, styles, component spec and the pattern form rules. Status is partial.

| Source | React contract and checks |
| --- | --- |
| open, close, requestClose, forceClose, isOpened | Use ref methods for imperative flows or open and onOpenChange for controlled flows. Closed initially. A controlled parent can replace the open value directly. |
| beforeClose, sdCloseError | Resolve only one pending guard. Return false on refusal or rejection. Report the original rejection. Invalidate outstanding work on unmount, forced closure or a controlled visibility change. |
| sdClosed, lazyLoadContent | Emit onSdClosed once after the close transition. Lazy children mount at first open. Keep children mounted between uses. |
| enableBackdropClose, disableBackdropClose | The explicit positive flag wins. The backdrop and Escape are both disabled by default. Close control remains available unless hidden. |
| initialFocusRef | Give a dialog control focus after opening. A user's focus move inside the dialog during the transition takes precedence. |
| title, color, view, modalClass, width, height, autoId | Width maps sm, md and lg to 40, 60 and 80vw. Use a narrow-screen CSS override. Bottom sheet uses a bottom drawer. Footer and body use nodes. |

```tsx
const modal = useRef<SdModalRef>(null)
return <>
  <SdButton title="Edit" onClick={() => modal.current?.open()} />
  <SdModal ref={modal} title="Edit" beforeClose={canDiscard} enableBackdropClose>
    <CustomerForm />
  </SdModal>
</>
```

History listeners cover hashchange and popstate. Applications with another router own navigation guards. Scope CSS variables inside the portal. Ant controls the focus trap, scroll lock and animations. No callback is fired from React teardown. The class input accepts a string, array or flag map. Supply a descriptive title.
