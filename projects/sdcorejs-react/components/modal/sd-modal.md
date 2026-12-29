# SdModal

Use the Ant Design header with the close action at the trailing edge. The legacy `color` prop remains accepted and adds no title divider. The bottom sheet shares its close placement with the side drawer.

Source [Angular v19 modal](https://github.com/sdcorejs/sdcorejs-angular/tree/085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144/versions/v19/projects/sdcorejs-angular/components/modal). Compared source, template, styles, component spec and the pattern form rules. Status is partial.

| Source | React contract and checks |
| --- | --- |
| open, close, requestClose, forceClose, isOpened | Use ref methods for imperative flows or open and onOpenChange for controlled flows. Closed initially. A controlled parent can replace the open value directly. |
| beforeClose, sdCloseError | Resolve only one pending guard. Return false on refusal or rejection. Report the original rejection. Invalidate outstanding work on unmount, forced closure or a controlled visibility change. |
| sdClosed, lazyLoadContent | Emit onClosed once after the close transition. Lazy children mount at first open. Keep children mounted between uses. |
| enableBackdropClose, disableBackdropClose | The explicit positive flag wins. A click on the backdrop does nothing by default. Close control remains available unless hidden. |
| disableEscapeClose | Escape closes the dialog by default, through `beforeClose`. It does nothing with `disableEscapeClose`, or with an explicit `enableBackdropClose={false}`. An Escape that a control inside has handled does not close the dialog. |
| Accessible name | The title names the dialog. Without one the name is `ariaLabel`, or "Hộp thoại" in the language of the page. |
| initialFocusRef | Give a dialog control focus after opening. A key or a press of the user inside the dialog during the transition takes precedence. |
| title, color, view, modalClass, width, height, autoId | The automation id is `components-modal-<autoId>`. Width maps xs, sm, md and lg to 400, 520, 720 and 960px (`sx`, the name in Angular, is the same as `xs`), or takes a CSS length. A dialog never exceeds the viewport. Angular uses 40, 60 and 80vw for sm, md and lg. Bottom sheet uses a bottom drawer. Footer and body use nodes. |

```tsx
const modal = useRef<SdModalRef>(null)
return <>
  <SdButton title="Edit" onClick={() => modal.current?.open()} />
  <SdModal ref={modal} title="Edit" beforeClose={canDiscard} enableBackdropClose>
    <CustomerForm />
  </SdModal>
</>
```

Put the actions in `footer`. It stays in view while a long body scrolls and aligns its actions to the right. Wrap a secondary or destructive action in an element with the class `sd-overlay-footer__start` to move it to the other side:

```tsx
<SdModal
  title="Edit customer"
  width="sm"
  footer={
    <>
      <span className="sd-overlay-footer__start">
        <SdButton title="Delete" type="text" color="error" onClick={remove} />
      </span>
      <SdButton title="Cancel" type="outline" onClick={close} />
      <SdButton title="Save" type="fill" color="primary" onClick={save} />
    </>
  }
>
```

History listeners cover hashchange and popstate. Applications with another router own navigation guards. Scope CSS variables inside the portal. Ant controls the focus trap, scroll lock and animations. No callback is fired from React teardown. The class input accepts a string, array or flag map. Supply a descriptive title, or `ariaLabel` when the dialog shows none.
