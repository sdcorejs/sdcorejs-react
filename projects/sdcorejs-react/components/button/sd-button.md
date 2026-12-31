# SdButton

Use the default Ant Design shape, including for primary actions. The solid primary action keeps white text on deep blue in both themes. Its pressed color preserves text contrast in dark mode. Explicit primary and contrast tokens take precedence. A single icon can use a square target. A pair of icons or an operator with a chevron needs room for both glyphs and padding.

Use `SdButton` for a command, a form action, or a menu of related commands. Supply a visible label, or a localized `tooltip` for an icon-only control. Keep labels free of interactive elements.

| Declared | Result |
| --- | --- |
| `onClick` | A button |
| Items | A button that opens the menu |
| `onClick` and items | Two parts with one shape. The main part runs the command and submits a form with `htmlType="submit"`. The arrow opens the menu. |
| `onClick`, items and `openOnHover` | One button. A press runs the command. The menu opens after 200 ms of hover, or with the down arrow key. A device without hover gets the arrow. |
| `link` | A link that looks like a button |
| `link` and items | A link, and an arrow that opens the menu |

## Links

Give a button that opens a page a `link` instead of a `navigate()` in `onClick`. It is then a real link: Ctrl or Cmd with a click, or the middle button, opens a new tab, the context menu can copy the address, and a screen reader says "link".

```tsx
<SdButton title="Tạo đơn" prefixIcon="add" type="fill" color="primary" link="/orders/create" />
<SdButton title="Sửa" link={['/orders', order.id, 'edit']} queryParams={{ from: 'detail' }} />
<SdButton title="Tải mẫu" link="https://example.com/template.xlsx" target="_blank" />
<SdButton title="Nhập dữ liệu">
  <SdButtonItem link="/orders/import">Từ Excel</SdButtonItem>
</SdButton>
```

- `link` is text or a list of segments. `queryParams` adds a query, and a fragment goes into the text: `/orders/1042#payments`.
- A plain click uses the router of [SdNavigationProvider](../../core/README.md#navigation). Without one the browser loads the page. An address of another site, and another `target`, stay with the browser.
- `onClick` still runs, before the page opens. Call `event.preventDefault()` in it to stay on this page.
- A second click within 300 ms opens nothing.
- With `disabled` or `loading` the link has no address. It keeps its role, with `aria-disabled`.
- Keep `onClick` for a command that saves something and leaves the page afterwards.

## Contract

Compared with [Angular v19 components/button](https://github.com/sdcorejs/sdcorejs-angular/tree/085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144/versions/v19/projects/sdcorejs-angular/components/button). The secondary entry exports `SdButton`, `SdButtonItem` and `SdButtonItemDivider`. The paths below are relative to its `src/` folder.

| Angular evidence | React contract | Observable behavior |
| --- | --- | --- |
| `button.component.ts` inputs and transforms | `type`, `size`, `color`, `htmlType` accept null or undefined | Defaults are `light`, `md`, `secondary` and `button`. Angular defaults to `sm`. Visual variants `fill/light/outline/text` map to Ant Design `solid/filled/outlined/text`. Native types are `button/submit/reset`. |
| `button.component.scss` | `size` is `sm/md/lg`, `width` is a CSS string, `block` stretches the host | Heights default to 28/36/44 px. The default size lines up with a medium editor. Use `sm` inside tables, popups and toolbars. Standalone actions have a 44 px minimum on touch screens. Color comes from the six shared `Color` roles or button-only `black`. Outline accepts scoped `--sd-button-outline-*` overrides. |
| `button.component.html` trigger and content | `autoId`, `title`, `tooltip`, `prefixIcon`, `suffixIcon`, `fontSet`, `children` | A nonempty title takes precedence over the projected label. Icons are decorative. A truthy autoId yields `data-autoid="components-button-…"`. |
| `button.component.ts` capture and click stream | `disabled`, `loading`, `block`, `openOnHover` default to false | JSX flags accept booleans, null, an omitted value and attribute strings. Only nullish values, false and the literal string `"false"` disable a flag. Loading replaces the icons with a spinner and keeps focus available. Disabled sets native disabled. Both block activation before it can reach a parent. |
| `button.component.spec.ts` and `onInternalClick` | `onClick` receives the native mouse event, including browser-generated keyboard clicks | First activation emits synchronously. Further callbacks within 300 ms are dropped, with no delayed callback. Prop changes retain the current window. Clicks stop propagation. The window limits the callback only. Use form submit handling and `loading` to guard asynchronous submissions. |
| `indicatorView` and `indicatorDescribedBy` | `indicator`, `indicatorColor`, `indicatorMax`, `indicatorLabel` | True shows a dot. Positive counts are floored and capped as `99+` by default. Values below 1, NaN, false and nullish values hide it. A non-finite or sub-unit max resets to 99. The default color is error. An optional description adds no live region and leaves the name intact. |
| `button-item.component.ts` and `button-item-divider.component.ts` | Direct JSX children, arrays and fragments declare items and optionally titled dividers | A divider alone leaves the regular button active. With items and no `onClick`, the button uses native type button and toggles the menu. With `onClick` it splits, as described above. The arrow has the suffix `-menu` on the `data-autoid` of the button and is named "Mở menu của …". Disabled and loading lock both parts and close the menu. Item autoId stays unprefixed. Icons, fontSet, tooltip, disabled, color and children apply per item. |
| `button-action-popover.spec.ts` | Item `onClick` and controlled `checked` | For nullish checked the menu closes and focus returns before the callback. For true or false, a checkbox item emits immediately and stays focused. The caller updates checked. Disabled rows are skipped. |
| `action-popover.ts` | `openOnHover` opts into mouse hover | Down/Up open at the first/last enabled row. Arrows wrap, Home/End jump, Enter/Space activate. Escape restores focus. Tab closes and continues traversal. Outside activation retains its target. Mouse hover opens without focus transfer and allows 150 ms to cross into the menu. The first press on a menu that hover opened keeps it open. With a command the menu waits 200 ms, and a press holds it back until the pointer has left. |

## Examples

```tsx
import { useState } from 'react';
import { SdButton, SdButtonItem, SdButtonItemDivider } from '@sdcorejs/react/components/button';

export function Actions({ save, print, saving }: { save: () => void; print: () => void; saving: boolean }) {
  const [details, setDetails] = useState(false);
  return (
    <>
      <SdButton title="Lưu" prefixIcon="save" color="primary" type="fill" loading={saving} onClick={save} />
      <SdButton prefixIcon="notifications" tooltip="Thông báo" indicator={128} indicatorLabel="128 tin mới" />
      <SdButton title="Tùy chọn">
        <SdButtonItem checked={details} onClick={() => setDetails(!details)}>Chi tiết</SdButtonItem>
        <SdButtonItemDivider title="Tệp" />
        <SdButtonItem disabled={saving} onClick={save}>Lưu</SdButtonItem>
      </SdButton>
      <SdButton title="Lưu" htmlType="submit" loading={saving} onClick={save}>
        <SdButtonItem onClick={print}>Lưu và in</SdButtonItem>
      </SdButton>
    </>
  );
}
```

## Adaptations and limits

- React uses Ant Design Button and Tooltip. Trigger, item and indicator text comes from the caller. Labels must be presentational. Components that conceal item definitions behind another component are outside child discovery.
- Icon slots accept React nodes. String names use [Lucide glyphs](../../../../docs/conventions/react-controls.md). Common v19 names such as `add`, `save`, `edit` and `notifications` keep working. Explicit Material font classes require the application to load those fonts. Use a custom node for unrecognized names.
- A manual HTML popover keeps the action menu in the theme scope and above clipping ancestors in supporting browsers. Older browsers use fixed positioning subject to ancestor clipping. React state replaces Angular queries and CDK overlay lifecycle. The component exposes no Angular view internals.
- See `src/button.component.spec.tsx` and `src/button-actions.spec.tsx` for behavioral checks. Browser geometry, contrast and focus styling require the package stylesheet.
