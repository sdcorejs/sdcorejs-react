# Editor engine

The parts that `SdEditor` and `SdMiniEditor` are made of, for an editor of your own. Use one of those two first: this entry is for a text field that neither of them can be.

```tsx
import { SdEditorSurface, type SdEditorSurfaceRef } from '@sdcorejs/react/components/editor-engine';

const surface = useRef<SdEditorSurfaceRef>(null);

<SdEditorSurface ref={surface} label="Note" content={html} onChange={setHtml} />;
```

The entry stands alone: it is not part of `@sdcorejs/react/components`, because it needs the [packages of the editor](../editor/sd-editor.md#packages).

## SdEditorSurface

The toolbar and the text, without a value of its own, a form or uploads. `content` replaces the document when it is another text than the last one. `onChange` gives out every change at once.

| Prop | Default | Meaning |
| --- | --- | --- |
| `content`, `format` | – , `'html'` | `format` is `'html'` or `'markdown'`. Another one converts the text. |
| `variant` | `'full'` | `'compact'` has a short toolbar. |
| `editable`, `disabled`, `readonly` | `true`, `false`, `false` | |
| `label`, `describedBy`, `invalid`, `id` | – | Of the text field. |
| `placeholder`, `height`, `maxHeight`, `mentionFeeds` | – | |
| `uploadEnabled`, `onFilesSelected(files)` | `false`, – | The button for pictures. Put them into the text with `insertImage` of the engine. |
| `onEngineReady(engine)` | – | Once, when the editor is there. |
| `onChange`, `onFocus`, `onBlur`, `onMentionSelected(item)` | – | |
| `onDiagnostics(diagnostics)` | – | What of the content can not be edited. |
| `onSourceChange(reason)` | – | The document was replaced (`'source'`), may not be edited any more (`'editable'`) or got another format (`'format'`). Drop changes that wait to be saved. |
| `onFormatChange(content)` | – | The text in the new format, or `undefined` when it can not hold the document. |
| `onCompositionChange(composing)` | – | An input method is composing letters. Do not save half a word. |

The ref has `engine`, which is `null` until the packages are there.

## SdEditorEngine

The document without React. `new SdEditorEngine(element, options)` draws it into an element; call `destroy()` in the end.

| Member | Meaning |
| --- | --- |
| `setContent(text, format)`, `getContent()`, `getHtml()` | Reading fails with `SdEditorImportError` when something would get lost. |
| `setEditable`, `setPlaceholder`, `setFormat`, `setMentionFeeds` | |
| `insertImage`, `replaceImage(oldSrc, attributes)`, `activeImageSources()` | Pictures. |
| `insertMention`, `getMentions`, `focus` | |
| `diagnostics`, `format`, `generation` | `generation` grows with every new document, so that a late answer can be recognized. |
| `editor` | The editor of Tiptap. What you change there can break the promise that nothing gets lost. |

## Contract

Source [Angular v19 editor engine](https://github.com/sdcorejs/sdcorejs-angular/tree/085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144/versions/v19/projects/sdcorejs-angular/components/editor-engine). The engine has the same members and options. The outputs of the surface became `on…` props.

## Status

The [tests of the engine](src/engine/editor-engine.spec.ts) and the [browser tests](../../../../e2e/writing.spec.ts) pass. The behavior was [compared side by side](../../../../scripts/parity/README.md#compare-side-by-side) with Angular, and the [known differences](../../../../docs/parity/known-differences.md#texts-pictures-and-print) are intended. Input methods for Asian languages, Firefox, Safari, phones and screen readers have not been tested.
