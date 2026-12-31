# SdSection

Group related information in a titled panel. Use `SdSectionItem` for its label and value rows.

```tsx
import { SdSection, SdSectionItem } from '@sdcorejs/react/components/section';

<SdSection title="Delivery" icon="inventory_2" collapsible headerRight={<SdButton size="sm" title="Edit" />}>
  <SdSectionItem label="Customer">{order.customer}</SdSectionItem>
  <SdSectionItem label="Fee" labelWidth="auto">{order.fee}</SdSectionItem>
</SdSection>;
```

A press on the header folds the body. Buttons, links and fields in the header keep their own click. The fold button is the keyboard control. A folded body is not mounted, so its local state is lost. Keep drafts in the owner, or set `preserveContent` to hide the body in place of removing it. The fields in it then stay in their form.

The title is a heading of level 2 for a screen reader, whatever it looks like. Give a section inside another one a deeper level with `headingLevel={3}`. `headingLevel="none"` takes the title out of the outline of the page. A `headerLeft` of your own replaces the title, so put the heading into it.

[SdPage](../../modules/layout/sd-page.md#table-of-contents) with `toc` lists the sections that have a title. Give a section an `id` to link to it.

## Contract

Source [Angular v19 section](https://github.com/sdcorejs/sdcorejs-angular/tree/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/components/section).

| Angular | React |
| --- | --- |
| `title`, `subTitle`, `icon`, `iconColor`, `iconShape`, `dividers`, `appearance`, `collapsible`, `hideHeader` | Same names. `icon` also accepts a React node. |
| `headingLevel` (since `f10b97102`) | Same name |
| `[(collapsed)]` | `collapsed` and `onCollapsedChange`. Omit `collapsed` to let the section keep it. |
| `toggleCollapse()` | Same method on the ref. |
| `sdHeaderLeft`, `sdHeaderRight`, `sdFooterLeft`, `sdFooterRight` slots | `headerLeft`, `headerRight`, `footerLeft`, `footerRight` |
| `SdSectionItem` with `label`, `labelWidth` and a label slot | Same names, with `itemLeft` for the slot. |
| Projected content stays alive when folded | `preserveContent` |
| `SD_SECTION_REGISTRY` | The context of the same name |

## Status

Verified at `085d4788`. The [component tests](src/section.component.spec.tsx) and the [browser checks](../../../../e2e/structure.spec.ts) cover the behavior. The [same steps](../../../../scripts/parity/README.md#compare-side-by-side) gave the same result in Angular, apart from the [known differences](../../../../docs/parity/known-differences.md#found-side-by-side). Firefox, Safari, phones and screen readers have not been tested.
