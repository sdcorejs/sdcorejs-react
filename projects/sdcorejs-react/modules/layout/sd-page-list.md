# SdPageList

A page with one main table that fills the window. The rows scroll. The title, the summary, the header of the table and the pager stay in view.

```tsx
import { SdPageDetail, SdPageList } from '@sdcorejs/react/modules/layout';

function Orders() {
  return (
    <SdPageList
      title="Đơn hàng"
      headerRight={<SdButton type="fill" color="primary" title="Tạo đơn" />}
      child={useOutlet()}
    >
      <SdCardGroup>…</SdCardGroup>
      <SdTable option={option} />
    </SdPageList>
  );
}
```

It takes `title`, `description`, `backLink`, `badges`, `width`, `headerRight`, `subheader`, `footerLeft` and `footerRight` of [SdPage](sd-page.md).

## Height

The last `SdTable` directly inside the page takes the height that is left. At least five rows stay in view. In a lower window the page scrolls instead. On a phone the cards of the table scroll with the page.

Wrap the table when it is not directly inside:

```tsx
<SdPageList title="Đơn hàng">
  <Summary />
  <SdPageListMain>
    <OrderTable />
  </SdPageListMain>
</SdPageList>
```

Use one `SdPageListMain`. A table with `style.maxHeight` or `style.minHeight` keeps these limits.

In a window lower than 720px, cards without a `size` take their small form. `autoCompact={false}` turns this off. Your own parts read it from `useSdPageList()?.compact`.

## The page of a record

`child` is the page of the open record, for example `useOutlet()` of React Router with the route `orders/:id` below `orders`. `detail` says where it goes:

| `detail` | Result |
| --- | --- |
| `page` | It takes the place of the list. |
| `drawer` | The list stays. Put an [SdSideDrawer](../../components/side-drawer/sd-side-drawer.md) into the child. |
| `none` | The list does not draw it. Put it into the content yourself, for example beside the table. |

The list stays mounted, so it keeps its filters, its page and its data. When the record closes, the scroll position and the focus come back.

## Contract

Source [Angular v19 page-list](https://github.com/sdcorejs/sdcorejs-angular/tree/085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144/versions/v19/projects/sdcorejs-angular/modules/layout/components/page-list).

| Angular | React |
| --- | --- |
| `sd-page-list` with `title`, `description`, `backLink`, `badges`, `width`, `detail`, `autoCompact` | Same names |
| `<router-outlet>` inside the component | `child` |
| `[sdPageListMain]` | `SdPageListMain` |
| `SD_PAGE_LIST` with signals | `useSdPageList()`, or the context `SD_PAGE_LIST`, with plain values |
| `SD_TABLE_LAYOUT` | The context `SD_TABLE_LAYOUT` of the [table](../../components/table/sd-table.md#loading-reload-and-height) |

## Status

Verified at `085d4788`. The [tests](src/page-list/page-list.component.spec.tsx) and the [browser checks](../../../../e2e/layout.spec.ts) cover the height, a low window, the page of a record, and what comes back when it closes. The [same steps](../../../../scripts/parity/README.md#compare-side-by-side) ran in Angular, with these [known differences](../../../../docs/parity/known-differences.md#layout). A real phone, Safari and Firefox have not been tested.
