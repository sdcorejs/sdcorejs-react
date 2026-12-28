# SdEditor

A form field for formatted text: headings, lists, tables, links, pictures and colors. Its value is HTML that is safe to show.

```tsx
import { SdEditor, SdEditorProvider } from '@sdcorejs/react/components/editor';

// Once, above the pages:
<SdEditorProvider configuration={{ upload: (files) => saveImages(files) }}>
  <App />
</SdEditorProvider>;

<SdEditor
  form={form}
  name="body"
  label="Description"
  model={html}
  onModelChange={setHtml}
  required
  maxlength={2000}
/>;
```

For a short toolbar use [SdMiniEditor](../mini-editor/sd-mini-editor.md), for plain text `SdTextarea`, for code [SdCodeEditor](../code-editor/sd-code-editor.md).

## Packages

The editor is built on Tiptap. Install its packages in your application:

```sh
npm install @tiptap/core@3 @tiptap/pm@3 @tiptap/starter-kit@3 @tiptap/extension-image@3 @tiptap/extension-table@3 @tiptap/extension-subscript@3 @tiptap/extension-superscript@3 @tiptap/extension-text-style@3 @tiptap/extension-text-align@3 @tiptap/extensions@3 @tiptap/markdown@3 @tiptap/suggestion@3
```

They load when the first editor shows, and not with the page. Without them, or when they can not be loaded, the editor shows the text with a message and a button to try again. All packages need the same version.

## Props

| Prop | Default | Meaning |
| --- | --- | --- |
| `model`, `onModelChange` | – | HTML. The event comes 100 ms after the last change. Leave `model` out and the editor keeps the text. |
| `onSdChange` | – | Fires after `onModelChange`. |
| `onSdFocus`, `onSdBlur` | – | Native events of the text, without the toolbar. |
| `form`, `name` | – | Registers the field, see [forms](../../forms/models/sd-form-control.md). |
| `label`, `helperText`, `placeholder` | – | |
| `required`, `maxlength`, `validator`, `inlineError` | – | `maxlength` counts letters without tags, pictures and what stands in a figure. A longer text is an error; nothing is cut off. |
| `hideInlineError` | `false` | Shows the error as an icon with a tooltip. |
| `disabled`, `readonly` | `false` | A read-only text can still be read, copied and scrolled. |
| `height`, `maxHeight` | `'250px'` | The text grows from the first to the second and then scrolls. |
| `option.imageConfig` | – | See below. |
| `configurationKey` | – | Picks one of several configurations of `SdEditorProvider`. |
| `onImportWarning(diagnostics)` | – | See "Content that the editor can not hold". |
| `autoId` | – | `data-autoid="components-editor-<autoId>"`. |

The ref has `formControl`, `importDiagnostics`, `focusEditor()` and `upload()`.

## Pictures

The button for pictures shows when there is a function that saves them: `option.imageConfig.uploadFn`, or `upload` of `SdEditorProvider`. It gets files and answers with one `{ idOrKey, cdn, name }` for each of them, in the same order. `cdn` has to be a web address or a picture as `data:`.

| `imageConfig` | Default | Meaning |
| --- | --- | --- |
| `uploadMode` | `'deferred'` | Pictures stay in the browser until you call `upload()` of the ref, which answers with the finished HTML. `'immediate'` saves them at once. |
| `validation` | – | `minWidth`, `minHeight`, `maxWidth`, `maxHeight`, `maxSizeMB`, `allowedFormats`. The content of a file counts, not its name. |
| `batchSize`, `maxConcurrentUploads` | `2`, `2` | Files in one call, and calls at the same time. |
| `maxImagesPerSelection` | – | |
| `lazyLoad` | `true` | Adds `loading="lazy"`. |

```tsx
const editor = useRef<SdEditorRef>(null);

async function save() {
  const html = await editor.current!.upload();
  await api.save({ ...record, html });
}
```

`onModelChange` gets the text with the saved addresses before `upload()` answers, so nothing changes after saving. `upload()` fails when a picture was not saved. The picture stays in the text, and the next call sends only those that are left. A selected picture can be 25, 50, 75 or 100 percent wide and stand left, in the middle or right.

## Content that the editor can not hold

Setting `model` never changes it: `onModelChange` comes only from the user. Before a text can be edited the editor checks that nothing of it would get lost.

- HTML that is not safe, or that the editor has no place for, shows as a cleaned view and can not be edited. `onImportWarning` gets the places, each with a `code`, a `path` and the tag or attribute. Your `model` stays as it is.
- `upload()` of such a text fails with `SdEditorImportError`.
- What is pasted goes through the same check.

## Contract

Source [Angular v19 editor](https://github.com/sdcorejs/sdcorejs-angular/tree/085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144/versions/v19/projects/sdcorejs-angular/components/editor).

| Angular | React |
| --- | --- |
| `[(model)]`, `(sdChange)`, `(sdFocus)`, `(sdBlur)` | `model` with `onModelChange`, `onSdChange`, `onSdFocus`, `onSdBlur` |
| `(sdImportWarning)`, `importDiagnostics` | `onImportWarning`, `importDiagnostics` of the ref |
| `key` | `configurationKey`, since React uses `key` itself |
| The token `SD_EDITOR_CONFIGURATION` | `SdEditorProvider` |
| `upload()`, `focusEditor()` | Same methods on the ref. |
| `EditorOption` and other names from CKEditor | Not in React. |
| `sd-ckeditor-styles` | Not in React. The styles come with `sd-core.css`. |

Different on purpose:

- An edit marks the field as dirty. In Angular the control stays pristine.
- `upload()` before the editor has loaded answers with the value. Angular answers with an empty text.
- `onModelChange` comes before `upload()` answers. In Angular it comes up to 100 ms later and looks like a new edit.
- A failed upload is also written to the console, with the reason of the backend.
- On a server there is no counter, because the letters are counted in the browser.

## Status

The [component tests](src/editor.component.spec.tsx) and the [browser tests](../../../../e2e/writing.spec.ts) pass. The behavior was [compared side by side](../../../../scripts/parity/README.md#compare-side-by-side) with Angular, and the [known differences](../../../../docs/parity/known-differences.md#texts-pictures-and-print) are intended. Input methods for Asian languages, Firefox, Safari, phones and screen readers have not been tested.
