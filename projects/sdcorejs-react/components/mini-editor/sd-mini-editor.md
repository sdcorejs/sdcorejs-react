# SdMiniEditor

A short editor for comments and messages, with names behind "@". It holds the same documents as [SdEditor](../editor/sd-editor.md), needs the same packages and treats [content that it can not hold](../editor/sd-editor.md#content-that-the-editor-can-not-hold) the same way.

```tsx
import { SdMiniEditor, type SdMiniEditorOption } from '@sdcorejs/react/components/mini-editor';

const option: SdMiniEditorOption = {
  placeholder: 'Write a comment…',
  maxHeight: '240px',
  enableMention: true,
  mentionConfig: { feeds: [{ marker: '@', feed: (query) => api.findPeople(query) }] },
};

<SdMiniEditor option={option} value={comment} onValueChange={setComment} ariaLabel="Comment" />;
```

## Props

| Prop | Default | Meaning |
| --- | --- | --- |
| `value`, `onValueChange` | – | The event comes at once for the first change and then at most every 500 ms. Leave `value` out and the editor keeps the text. |
| `option` | – | See below. |
| `ariaLabel` | – | Name of the text field. |
| `disabled` | `false` | |
| `onFocus`, `onBlur` | – | Native events of the text, without the toolbar. |
| `onImportWarning(diagnostics)` | – | An empty list when all of the text can be edited. |
| `autoId` | – | `data-autoid="components-mini-editor-<autoId>"`. |

| `option` | Default | Meaning |
| --- | --- | --- |
| `outputFormat` | `'html'` | What `value` is. `'markdown'` can not hold everything, see below. |
| `placeholder`, `height`, `maxHeight` | – | |
| `enableMention`, `mentionConfig.feeds` | `false`, – | Lists behind a marker. |
| `onChange`, `onFocus`, `onBlur`, `onMentionSelect` | – | |

The ref has `setContent(text)`, `getContent()`, `getHtmlContent()`, `focusEditor()`, `insertMention({ id, name, marker })`, `getMentions()` and `importDiagnostics`.

## Names

A feed has a `marker`, a list or a function that gets the letters behind the marker, `minimumCharacters` and `dropdownLimit`. Only names that hold these letters are shown, also those of a function; accents do not count, so "quan" finds "Quân". An item is a text or `{ id, name, text, data }`. The arrow keys move in the list, Enter chooses, Escape and Tab close it. A name is one piece in the text; `getMentions()` lists them with their ids.

## Markdown

With `outputFormat: 'markdown'` the editor gives out a text only when nothing of the document gets lost in it. Colors or merged cells have no place in Markdown: `onImportWarning` says so and `onValueChange` waits until the document fits again. Changing the format converts the text that is there.

## Contract

Source [Angular v19 mini editor](https://github.com/sdcorejs/sdcorejs-angular/tree/085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144/versions/v19/projects/sdcorejs-angular/components/mini-editor).

| Angular | React |
| --- | --- |
| `[(value)]`, `(contentChange)`, `ngModel` | `value` with `onValueChange` |
| `(focus)`, `(blur)`, `(importWarning)` | `onFocus`, `onBlur`, `onImportWarning` |
| `importDiagnostics` | On the ref. |
| `setContent()`, `getContent()`, `getHtmlContent()`, `focusEditor()`, `insertMention()`, `getMentions()` | Same methods on the ref. |

Different on purpose:

- The list of names stands inside the editor and not at the end of the page.
- A new array of feeds with every render does not close an open list.
- `getContent()` before the editor has loaded answers with the value. Angular answers with an empty text.
- A `value` that is the same as the last one that came out is not a change. Call `setContent()` to set the text back to it.

## Status

The [component tests](src/mini-editor.component.spec.tsx) and the [browser tests](../../../../e2e/writing.spec.ts) pass. The behavior was [compared side by side](../../../../scripts/parity/README.md#compare-side-by-side) with Angular, and the [known differences](../../../../docs/parity/known-differences.md#texts-pictures-and-print) are intended. Input methods for Asian languages, Firefox, Safari, phones and screen readers have not been tested.
