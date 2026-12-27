# SdSideDrawer

The title and body share a leading edge. The close action follows the title at the trailing edge, including on phones.

Source [Angular v19 side-drawer](https://github.com/sdcorejs/sdcorejs-angular/tree/81176b46ae4ce4642163adc8b62b9a67483c4be8/versions/v19/projects/sdcorejs-angular/components/side-drawer). Compared component, template, styles, focus, scroll lock specs and the drawer pattern. Status is partial.

| Angular feature | React mapping |
| --- | --- |
| open, close, requestClose, forceClose, isOpened | Same [guarded visibility](../modal/sd-modal.md) contract as the modal with optional open and onOpenChange. |
| beforeClose, sdClosed, sdCloseError | Deduplicate guards, preserve rejected errors and restore focus after the transition. |
| disableBackdropClose and hideClose | Backdrop and Escape enabled by default. The close control is independent. |
| width, title, drawerClass, container, autoId | The automation id is `components-side-drawer-<autoId>`. Right drawer with 480px default. For a contained drawer pass an HTMLElement with a positioned parent. The surrounding application owns container positioning. |
| `[sdHeaderLeft]`, `[sdHeaderRight]` | `headerLeft` takes the place of the title, for a name with a badge or a second line. While it is empty the title stays, so a drawer that still loads its record keeps a name. `headerRight` holds actions before the close button. The focus does not start on them. |

```tsx
<SdSideDrawer title="Product" open={editing} onOpenChange={setEditing} beforeClose={checkDirty}>
  <ProductForm />
</SdSideDrawer>
```

Ant Design owns focus and body locking. Container clipping, nested scroll lock and teardown timing still require comparison. No ElementRef or Angular portal is exposed. Use a stable, accessible title. Without a title the name of the drawer is `ariaLabel`, or "Hộp thoại" in the language of the page. An Escape that a control inside has handled does not close the drawer. Put the actions in `footer`, which uses the same [layout as the modal](../modal/sd-modal.md) and stays at the bottom of the drawer.
