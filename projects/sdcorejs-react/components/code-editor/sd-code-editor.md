# SdCodeEditor

Code with colors, to read or to edit. It has a language label and a copy button. Import it from
`@sdcorejs/react/components/code-editor`.

```tsx
<SdCodeEditor language="json" model={settings} onModelChange={setSettings} />

<SdCodeEditor language="css" model={theme} viewed maxHeight="240px" />
```

It is meant for short pieces: a template, a payload, a style sheet. It has no completion, no line numbers
and no search.

## Colors

The colors come from [Prism](https://prismjs.com), an optional package that your application installs:

```sh
npm install prismjs@1
```

The library loads it with the first editor on the page. Until then, and when the package is missing, the code
shows without colors and a warning goes to the console. The editor works the same way in both cases.

The colored code is made of React elements and never of HTML text, so code from a user cannot add markup to
the page. Loading Prism does not color other code on the page and does not replace a Prism of the page.

## Props

| Prop            | Default        | Meaning                                                                          |
| --------------- | -------------- | -------------------------------------------------------------------------------- |
| `model`         | –              | Text. With `json` it can be any value, which shows as formatted JSON.            |
| `language`      | `'typescript'` | `'html'`, `'typescript'`, `'json'`, `'css'` or `'scss'`.                         |
| `maxHeight`     | `'500px'`      | A CSS length. Longer code scrolls.                                               |
| `viewed`        | `false`        | Read only.                                                                       |
| `ariaLabel`     | the language   | Name for a screen reader.                                                        |
| `autoId`        | –              | Automation ID. The field gets `<autoId>-input` and the button `<autoId>-copy`.   |
| `onModelChange` | –              | Gets the text. With `json` it gets the parsed value, or the text if not valid.   |
| `onTextChange`  | –              | Gets the text as typed, for a field that does its own checks.                    |
| `describedBy`   | –              | Id of the help or error text of the field.                                       |
| `invalid`       | `false`        | Tells a screen reader that the text has an error.                                |
| `required`      | `false`        | Tells a screen reader that the text is required.                                 |

With `json`, keep what `onModelChange` gives you and pass it back as `model`. The editor then leaves the text
as the user typed it, also while it is not valid. Any other value replaces the text.

An object that refers to itself cannot be shown. The editor says so in place of the code.

## Contract

Ported from
[Angular v19 at 085d4788d](https://github.com/sdcorejs/sdcorejs-angular/tree/085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144/versions/v19/projects/sdcorejs-angular/components/code-editor).

| Angular                     | React                         |
| --------------------------- | ----------------------------- |
| `sd-code-editor`            | `SdCodeEditor`                |
| `[(model)]`                 | `model`, `onModelChange`      |
| `language`, `viewed`        | the same                      |
| `maxHeight`                 | the same                      |

Differences:

- `prismjs` is optional. In Angular it is always part of the application.
- The text field has a name, and code that can only be read can be reached and scrolled with the keyboard. In
  Angular the read-only code is hidden from screen readers.
- A `model` that becomes empty always clears the editor. In Angular the old text stays if nothing was typed.
- `onTextChange`, `describedBy`, `invalid` and `required` are new. The generic form uses them for a JSON field.
- The card has no outer margin. The words in the header follow the language of the application.
