# SdAutoidInspector

A panel for developers and testers. It lists every `data-autoid` of the page, finds repeated and missing ones, and exports screens for an AI that writes test cases. Its texts are Vietnamese.

```tsx
import { SdAutoidInspector } from '@sdcorejs/react/components/autoid-inspector';

<SdAutoidInspector disabled={import.meta.env.PROD} />;
```

A round button appears in the corner. The panel opens at the side, and the page keeps working. Everything stays in the browser. A page that loads the inspector with `lazy(() => import(…))` does not carry it in production.

## Use

- The list follows dialogs, menus and new addresses. Press **Quét lại** after other changes.
- Marks on the page: green is fine, red is repeated, a dashed yellow line is missing. They stay after the panel closes.
- **Xem** keeps only the problems. **Chọn trên trang** finds the row of an element you click.
- **Thêm bước** adds the current screen to a bundle, for example a list, then its dialog. **Xuất cho AI** shows the bundle as Markdown, JSON or CSV. The bundle lives until the browser tab closes.

The bundle contains the values of the fields. A password is left out. Look at the preview before you send it to anyone.

## Configuration

`config` belongs to one inspector. `SD_AUTOID_INSPECTOR_CONFIGURATION` is a context with defaults.

| Field | Default | Meaning |
| --- | --- | --- |
| `root` | the page | The part to scan. |
| `includeOverlays` | `true` | Also scan open dialogs, menus and lists. |
| `includeShell` | `false` | Also scan the page around `root`. |
| `extraRequireSelectors` | `[]` | More elements that need a `data-autoid`. The fields and buttons of SDCoreJS always do. |
| `params` | – | Parameters of the route, for the export. |

The ref has `openPanel`, `closePanel`, `togglePanel`, `refresh`, `toggleHighlight`, `copyXpath`, `captureStep`, `removeStep`, `clearSteps`, `copyBundle`, `exportBundle`, `startPick`, `stopPick`, and the last result in `elements`, `audit` and `steps`.

The panel has `data-element-count`, `data-missing-count` and `data-duplicate-count`, so a browser test can check a page.

## Contract

Source [Angular v19 inspector](https://github.com/sdcorejs/sdcorejs-angular/tree/085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144/versions/v19/projects/sdcorejs-angular/components/autoid-inspector).

| Angular | React |
| --- | --- |
| `disabled`, `config` and all methods | Same names. |
| Tag of the component, `sd-input` | The same names, read from the class of the component. |
| XPath of an element without an ID: `(//sd-button)[2]` | By class, because React has no such tags. |
| Tree selects, time fields and entity pickers may lack an ID | They are reported too. |
| A field that shows its value as text is reported | It is not. It cannot have an ID. |
| A button in a table marks the whole table | It marks the button. |
| The export contains typed passwords | It does not. |
| The open tab of the tab router | The same. Its page is scanned, whatever `root` says. |

The [tests](src/autoid-inspector.component.spec.tsx) cover scanning, choosing, bundles and exports.
