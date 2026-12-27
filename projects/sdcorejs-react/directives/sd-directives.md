# Directives

An Angular directive adds behavior to an element. In React each one is a small component around your content, imported from `@sdcorejs/react/directives`. Put them inside `SdCoreProvider` and load the Core stylesheet.

## SdTooltip

```tsx
<SdTooltip content="Chốt đơn và gửi kho đóng gói">
  <SdButton title="Gửi kho" />
</SdTooltip>
```

| Prop | Default |
| --- | --- |
| `content` | Text or nodes. Nothing opens without content. |
| `position` | `bottom`. The other side is used when there is no room. |
| `delay` | 100 ms before a hovered element shows it. Focus shows it at once. |
| `color` | The tooltip color of the theme. The text stays white, so use a dark color. |

The bubble stays while the pointer or the focus is on the element, or the pointer is on the bubble. Escape closes it before it closes a dialog behind it. The page shows one bubble at a time. The focusable element gets `aria-describedby` and keeps its own descriptions.

Pass one element as the child. The component adds a wrapper without a box of its own (`display: contents`), so the layout does not change. A disabled button can also explain itself. Touch screens have no hover, so keep required information on the page.

## SdHoverCopy

```tsx
<SdHoverCopy text={order.code}>{order.code}</SdHoverCopy>
```

A copy button appears at the end of the value on hover and focus, and always on a touch screen. It says "copied" for one second, and only when the browser accepted the copy. A click on it does not reach a row or card around it. `disabled` or empty text removes the button. The component accepts the attributes of a `span`.

## SdHref

```tsx
<SdHref url={item.url}>{item.title}</SdHref>
```

| Address | Result |
| --- | --- |
| In the application | The router of [SdNavigationProvider](../core/README.md#navigation). Without one the browser loads the page. `onNavigate({ url, path, queryParams, fragment })` takes its place. |
| External `http` or `https` | A new tab with `rel="noopener noreferrer"`. |
| `mailto:` or `tel:` | The browser handles it. |
| Empty, `javascript:`, or with a user name before the host | The link stays but goes nowhere. |

A click with Ctrl, Cmd, Shift or Alt is left to the browser. The component accepts the attributes of an `a` except `href`.

## SdScroll

```tsx
const area = useRef<SdScrollRef>(null);

<SdScroll ref={area} style={{ height: 220 }} tabIndex={0} role="region" aria-label="Doanh thu theo kho">
  <table>…</table>
</SdScroll>
```

The area always scrolls vertically. With a mouse it scrolls horizontally while the pointer or the focus is inside. A touch screen can always swipe in both directions. `scrollTop()` returns to the first line. Give the area a height. Give it `tabIndex={0}` and a name when nothing inside it can receive the focus.

## SdDesktop and SdMobile

```tsx
<SdDesktop><SdButton title="Xuất Excel" /></SdDesktop>
<SdMobile><SdButton title="Quét mã" /></SdMobile>
```

They read the user agent, so a narrow window on a computer is still a computer. Use [SdViewportService](../services/viewport/sd-viewport.md) when the layout depends on the width. The server renders the desktop version.

## Contract

Source [Angular v19 directives](https://github.com/sdcorejs/sdcorejs-angular/tree/085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144/versions/v19/projects/sdcorejs-angular/directives/src).

| Angular | React |
| --- | --- |
| `[sdTooltip]`, a template as content | `SdTooltip` with `content`, a React node as content |
| `sdTooltipPosition`, `sdTooltipDelay`, `sdTooltipColor` | `position`, `delay`, `color` |
| `[sdHoverCopy]`, `sdHoverCopyDisabled` | `SdHoverCopy` with `text`, `disabled` |
| `a[sdHref]` with the Angular router | `SdHref` with `url`, `onNavigate` |
| `[sdScroll]`, the pointer service sets inline styles | `SdScroll`, the stylesheet follows the pointer and the focus |
| `*sdDesktop`, `*sdMobile` | `SdDesktop`, `SdMobile` |

## Status

Verified at `085d4788`. The [tests](src/directives.spec.tsx) cover timing, focus, Escape, copying and addresses. The [same steps](../../../scripts/parity/README.md#compare-side-by-side) gave the same result in Angular, apart from the [known differences](../../../docs/parity/known-differences.md#found-side-by-side). A real phone and a screen reader have not been tested.
