# SdPage

The frame of a page inside [SdLayout](sd-layout.md): a header with the title and the main actions, one scroll area, and room for a second column and a footer.

```tsx
import { SdPage, SdPageDetail, SdPageForm } from '@sdcorejs/react/modules/layout';

<SdPageDetail
  title="Hợp đồng HD-2026-118"
  description="Khách sạn Sông Hàn"
  backLink="/contracts"
  badges={[{ title: 'Đang hiệu lực', color: 'success' }]}
  headerRight={<SdButton title="Sửa" />}
  toc
>
  <SdSection title="Thông tin chung">…</SdSection>
  <SdSection title="Giao hàng">…</SdSection>
</SdPageDetail>;
```

The page takes the height of its parent, and the content scrolls inside it. `SdLayout` gives the height. Elsewhere give the parent one.

| Component | For | Width |
| --- | --- | --- |
| `SdPage` | Overviews and other pages | `full` |
| `SdPageDetail` | One record | `wide`, 1200px |
| `SdPageForm` | Create or change a record | `medium`, 960px |

`full` leaves the content without a padding, so a chart or a table can reach the edges. Give the content its own padding, or use one of the other widths, which have one.

All three take the same props. `width` changes the default and also accepts `narrow`, 720px. For a page with one table use [SdPageList](sd-page-list.md).

| Prop | Meaning |
| --- | --- |
| `title`, `description` | The title is the heading of level 1. |
| `backLink` | Address of the page to go back to. Shows an arrow before the title. |
| `badges` | At most two: first the status, then an attribute of another `type` |
| `headerLeft` | Replaces the arrow, the title, the badges and the description |
| `headerRight` | The main actions |
| `subheader` | Under the header, for example tabs. It does not scroll. |
| `aside`, `asidePosition` | A second column of 320px that stays in view. Below 1200px it stands under the content. |
| `toc` | A second column that lists the sections. Not together with `aside`. |
| `footerLeft`, `footerRight` | A row of buttons under the content. It does not scroll. |
| `noHeader` | Leaves out the header and the part under it |

A long page without a link, button or field gets a tab stop of its own, so it scrolls with the keyboard.

## Table of contents

`toc` lists each outermost [SdSection](../../components/section/sd-section.md) that has a title, and marks the one being read. Below 1200px it is not shown. A section with an `id` can be linked to: `/contracts/118#delivery` opens the page at `<SdSection id="delivery">`, and stays there while the content above it loads.

## Leaving a form

`useSdPageFormLeave()` returns a function that asks "Leave without saving?" when something of [unsaved changes](../../services/unsaved-changes/sd-unsaved-changes.md) reports a change. Call it where your router asks:

```tsx
const leave = useSdPageFormLeave();
const blocker = useBlocker(({ currentLocation, nextLocation }) => currentLocation.pathname !== nextLocation.pathname);
useEffect(() => {
  if (blocker.state === 'blocked') void leave().then((go) => (go ? blocker.proceed() : blocker.reset()));
}, [blocker, leave]);
```

Without a change it answers at once. When every changed part can save, the question also offers "Save and leave".

## Contract

Source [Angular v19 page](https://github.com/sdcorejs/sdcorejs-angular/tree/085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144/versions/v19/projects/sdcorejs-angular/modules/layout/components/page).

| Angular | React |
| --- | --- |
| `sd-page`, `sd-page-detail`, `sd-page-form` | `SdPage`, `SdPageDetail`, `SdPageForm` |
| `title`, `description`, `noHeader`, `badges`, `width`, `toc` | Same names |
| `backLink` with router commands | `backLink` with an address |
| `sdHeaderLeft`, `sdHeaderRight`, `sdSubheader`, `sdFooterLeft`, `sdFooterRight` slots | `headerLeft`, `headerRight`, `subheader`, `footerLeft`, `footerRight` |
| `[sdAside]`, and `aside` for its side | `aside`, and `asidePosition` for its side |
| `sdPageFormLeaveGuard` | `useSdPageFormLeave` |

## Status

Verified at `085d4788`. The [tests](src/page/page.component.spec.tsx) and the [browser checks](../../../../e2e/layout.spec.ts) cover the slots, the table of contents, links to a section and leaving a form. The [same steps](../../../../scripts/parity/README.md#compare-side-by-side) ran in Angular, with these [known differences](../../../../docs/parity/known-differences.md#layout). A real phone, Safari, Firefox and screen readers have not been tested.
