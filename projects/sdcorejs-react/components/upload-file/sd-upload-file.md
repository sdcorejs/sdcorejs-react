# SdUploadFile

A field for files: pick them, drop them, put them in order, look at them and send them when the record is saved.
Import it from `@sdcorejs/react/components/upload-file`.

The value is a list of ids. A file that is not sent yet has a temporary key in that list, so an order counts for old and
new files alike.

```tsx
const field = useRef<SdUploadFileRef>(null);
const [files, setFiles] = useState<SdUploadFileKey[]>(record.files);

<SdUploadFile
  ref={field}
  form={form}
  name="files"
  label="Documents"
  extensions={['pdf', 'docx', 'png']}
  maxSize={5}
  model={files}
  onModelChange={setFiles}
/>;

async function save() {
  // Sends the new files and returns the ids of all files, in order.
  const ids = await field.current!.upload();
  await api.save({ ...record, files: ids });
}
```

Save the list that `upload()` returns. The state of the page changes with the next render only. When a file does not
arrive, `upload()` rejects, the files that did arrive keep their ids, and the next call sends the others again.

## The server

Tell every field below a provider how to reach the server:

```tsx
const files: ISdUploadFileConfiguration = {
  upload: (list) => api.upload(list), // one id for each file, in the same order
  details: (ids) => api.fileDetails(ids), // { idOrKey, name, size, extension, cdn }
  download: (id) => api.download(id),
};

<SdUploadFileProvider configuration={files}>
  <App />
</SdUploadFileProvider>;
```

Without `details` an id that is an address shows as it is. Without `download` the field saves the address of the file.
Several configurations have a `key` each, and a field picks one with `configurationKey`. The props `upload`, `details`
and `download` of a field win over the provider. `args` goes to all three.

## Props

| Prop                            | Default     | Meaning                                                                         |
| ------------------------------- | ----------- | ------------------------------------------------------------------------------- |
| `model`, `onModelChange`        | –           | The ids and temporary keys.                                                     |
| `onFilesChanged`                | –           | The files behind the value: new ones as `File`, others by id.                   |
| `type`                          | `'file'`    | `'image'` shows tiles, `'document'` rows, `'file'` both.                        |
| `variant`                       | `'default'` | `'inline'` is one line for a table cell. The rest is behind `+2`.               |
| `max`                           | `10`        | Largest number of files. With 1 a new file replaces the old one.                |
| `extensions`                    | –           | Allowed extensions, with or without the dot.                                    |
| `maxSize`                       | –           | Largest size of one file in MB.                                                 |
| `maxWidth`, `maxHeight`         | –           | Largest size of an image in pixels, for `type="image"`.                         |
| `scaleToPixel`                  | –           | Makes larger images smaller, down to this number of pixels.                     |
| `imageValidator`                | –           | Returns a message to refuse an image.                                           |
| `maxOfImage`                    | `3`         | Images on show in a disabled field, and files on show in an inline field.       |
| `previewWidth`, `previewHeight` | –           | Size of a tile.                                                                 |
| `align`                         | `'left'`    | `'center'`                                                                      |
| `label`, `renderLabel`          | –           | Text or your own label.                                                         |
| `description`                   | –           | Text under the label. Defaults to the allowed formats and size.                 |
| `helperText`                    | –           | Text behind an information mark.                                                |
| `form`, `name`                  | –           | Joins a form.                                                                   |
| `required`, `disabled`          | –           | A disabled field still shows and saves its files.                               |
| `inlineError`                   | –           | Your own error message.                                                         |
| `hideInlineError`               | `false`     | Leaves the message out.                                                         |

The ref has `items`, `failures`, `formControl`, `upload`, `getFiles`, `add`, `browse`, `preview` and `focus`.

## Files that are refused

A file that is too large or has the wrong format stays on show with the reason until someone closes it. It is not part
of the value.

## Order

Drag a tile or a row, or use its handle: `Space` picks it up, the arrows move it, `Space` puts it down and `Esc` brings
it back. The viewer of the field shows images, videos, sound and PDF files. For others it offers to save them.

## Differences from Angular

- `key` is `configurationKey`, because React keeps `key` for itself.
- Every id keeps its place. Angular leaves an id without details out of its lists, so the button to remove a file can
  remove another one.
- An image that is broken is refused. In Angular the check of its size never ends.
- The messages about the size of an image are translated.
- 100% in the viewer is the image as it fits, like in `SdPreviewImage`.
- `loaded` is missing. Angular has it and never sends it.
- Icons of file types are the ones of Lucide.
