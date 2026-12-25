# SdImageEditor

Crops, turns, mirrors and resizes one still image, and lets the user pick the format and the quality. It only edits: your page has the buttons to save and to cancel, and asks for the result. The editor never uploads, downloads or overwrites anything.

```tsx
import { useRef, useState } from 'react';
import {
  SdButton,
  SdImageEditor,
  type SdImageEditorOption,
  type SdImageEditorRef,
  type SdImageEditorState,
} from '@sdcorejs/react';

const option: SdImageEditorOption = {
  aspectRatio: 1,
  lockAspectRatio: true,
  output: { format: 'image/jpeg', quality: 0.9, width: 512, height: 512, fileName: 'avatar' },
  limits: { maxSourceSize: 10 * 1024 * 1024 },
};

export function AvatarEditor({ file, upload }: { file: File; upload: (file: File) => Promise<void> }) {
  const editor = useRef<SdImageEditorRef>(null);
  const [state, setState] = useState<SdImageEditorState>();
  const save = async () => {
    try {
      await upload(await editor.current!.getFile()); // avatar.jpg, 512 × 512
    } catch {
      // The editor shows what went wrong.
    }
  };
  return (
    <>
      <div style={{ height: 560 }}>
        <SdImageEditor ref={editor} source={file} option={option} onStateChange={setState} />
      </div>
      <SdButton title="Discard changes" disabled={!state?.dirty} onClick={() => editor.current!.reset()} />
      <SdButton
        type="fill"
        color="primary"
        title="Save"
        loading={state?.status === 'exporting'}
        disabled={state?.status !== 'ready'}
        onClick={() => void save()}
      />
    </>
  );
}
```

`source` is a `Blob` or a `File`, never an address: load a protected image yourself and pass what you got. A new `source` throws the edits away.

Use [SdPreviewImage](../preview/sd-preview.md) to only show an image. For drawing, text, filters or many images, use another tool.

## Size

The editor takes the height of its parent and is at least 520 pixels high. Give the parent a height. Below 720 pixels of its own width the settings stand under the image, and both scroll together.

It needs nothing special in an [SdModal](../modal/sd-modal.md): put your buttons in the footer, and draw the editor only while the dialog is open.

## Props

| Prop | Type | Default | Use |
| --- | --- | --- | --- |
| `source` | `Blob \| File \| null` | `null` | A still JPEG, PNG or WebP. Without one the editor is empty. |
| `option` | `SdImageEditorOption \| null` | | Ratios, output and limits. |
| `headingLevel` | `2`–`6` | `3` | Level of the headings of the panel. |
| `onStateChange` | `(state: SdImageEditorState) => void` | | `status`, `dirty`, `edits`, `sourceInfo`, `error`, `canUndo` and `canRedo`, each time one of them changes. |
| `onFailed` | `(error: SdImageEditorError) => void` | | The source could not be loaded. The editor shows the same message. |

`status` is `empty`, `loading`, `ready`, `exporting` or `error`. `sourceInfo` has the format, the width and height, the bytes, `hasAlpha` and `exifOrientation`.

### Option

`aspectRatio`, `lockAspectRatio` and the start values of `output` count when an image loads. The other values count at once.

| Field | Default | Use |
| --- | --- | --- |
| `aspectRatios` | Free, 1:1, 4:3, 16:9, 3:4 | The ratios to pick from. `value` is width / height, or `null` for a free crop. |
| `aspectRatio` | `null` | The ratio an image starts with, as the largest area in its middle. |
| `lockAspectRatio` | `false` | Keeps that ratio and hides the others. |
| `output` | | See below. |
| `limits` | | See [Limits](#limits). |
| `historyLimit` | `50` | Steps to undo. |
| `autoId` | | Starts the names for tests. |

| Field of `output` | Default | Use |
| --- | --- | --- |
| `format` | That of the source | `image/jpeg`, `image/png` or `image/webp`. When the browser can not write the format of the source, PNG for an image with transparency and JPEG for others. A `format` that you ask for stays, and `getResult()` rejects with `format-unsupported`. |
| `formats` | JPEG, PNG, WebP | What the user can pick. One format hides the picker. |
| `quality` | `0.92` | From 0 to 1, for JPEG and WebP. |
| `background` | `white` | Stands under a transparent image in a JPEG. |
| `width`, `height` | | The crop gets smaller to fit into them, until the user types a size. |
| `allowUpscale` | `false` | Lets the output be larger than the crop. |
| `fileName` | That of the source, or `image` | Without extension, which follows from the format. |
| `resultType` | `auto` | `file`, `blob`, or a file only when the source is one. |

## Ref

| Member | Use |
| --- | --- |
| `getResult()` | The image with `blob`, `file`, `fileName`, `mimeType`, `width`, `height`, `size`, `quality`, `edits` and `sizeLimited`. Rejects with an `SdImageEditorError`. |
| `getFile(fileName?)`, `getBlob()` | Only the file or its bytes. |
| `state` | The same as in `onStateChange`, as it is now. |
| `reset()`, `undo()`, `redo()`, `rotate('left' \| 'right')`, `flip('horizontal' \| 'vertical')`, `fitToView()` | As the buttons of the toolbar. |

Several calls at the same time share one encoding. A result that comes after the source changed is thrown away, and its call rejects with `not-ready`.

## Edits

The source stays as it is. What the user did is a small object that a server can apply to the original file:

```ts
interface SdImageEditorEdits {
  flip: boolean;
  rotate: 0 | 90 | 180 | 270;
  crop: { x: number; y: number; width: number; height: number };
  aspectRatio: number | null;
  resize: { width: number; height: number } | null;
}
```

The order is always the same:

1. Decode the file and apply its EXIF orientation.
2. Mirror left and right when `flip` is set.
3. Turn it clockwise by `rotate`.
4. Cut out `crop`, in pixels of the image as it is now.
5. Scale it to `resize`, or keep the size of the crop.

- Turning and mirroring act on what is on screen, and the crop area goes with the image.
- With a kept ratio, dragging, typing and turning keep the shape of the crop.
- The output always has the ratio of the crop, so nothing is stretched. Typing one side sets the other.
- Zoom only changes the view.
- Undo covers the crop, the ratio, turning, mirroring and the size. A drag is one step, and so are arrow keys in quick succession. Reset can be undone too.

The picture on screen has at most 4 megapixels, so a strong zoom looks soft. The result is always drawn from the full image.

## Formats

- The bytes decide what a file is, not its type or name. Other formats fail with `unsupported-format`, animated images with `animated`, broken files with `decode-failed`.
- A format that the browser can not write is disabled. After writing, the first bytes are checked again, so a result never has the wrong type.
- PNG and WebP keep transparency.
- The result has the colors of the canvas (sRGB). Color profiles, EXIF and the place where a photo was taken are gone.

## Limits

| Field of `limits` | Default | Effect |
| --- | --- | --- |
| `maxSourceSize` | 40 MiB | A larger file fails with `source-too-large` before it is read. |
| `maxSourcePixels` | 40,000,000 | A larger image fails with `source-too-many-pixels` before it is decoded. |
| `maxOutputPixels` | 16,777,216 | Makes the output smaller. This is what Safari on iOS can draw. |
| `maxOutputSide` | 16,384 | Makes the output smaller. |

The panel says when a limit made the output smaller, and `sizeLimited` is set.

A decoded image takes 4 bytes a pixel while it is open. Everything is given back when the source changes and when the editor goes away.

The size in bytes is that of a real file, written half a second after the last change. Above 24 megapixels it is only known after `getResult()`.

## Keys

| Key | Effect |
| --- | --- |
| Arrow keys on the crop area | Move it by 1 pixel, with Shift by 10 |
| Ctrl or ⌘ and an arrow key on the crop area | Make it larger or smaller |
| Ctrl or ⌘ + Z | Undo |
| Ctrl or ⌘ + Shift + Z, Ctrl or ⌘ + Y | Redo |
| `+`, `-`, `0` | Zoom in, zoom out, show everything |
| Ctrl or ⌘ and the wheel | Zoom at the pointer |
| Escape while dragging | Back to where the drag began |

Keys for undo and zoom work while the focus is in the editor, but not in a text field, which has its own undo. Two fingers do not zoom.

## Colors

Set these on the editor or on something around it: `--sd-image-editor-accent`, `-accent-contrast`, `-surface`, `-muted-surface`, `-stage-bg`, `-border`, `-text`, `-text-secondary`, `-error`, `-warning-bg`, `-warning-fg`, `-checker-light`, `-checker-dark`, `-checker-size`, `-shade`, `-frame`, `-radius` and `-panel-width`. Without them it has the colors of the theme.

## Names for tests

`option.autoId="avatar"` gives `components-image-editor-avatar`. The parts add `-undo`, `-redo`, `-reset`, `-rotate-left`, `-rotate-right`, `-flip-horizontal`, `-flip-vertical`, `-zoom-out`, `-zoom-value`, `-zoom-in`, `-fit`, `-stage`, `-preview`, `-crop`, `-handle-nw` and so on, `-ratio-0-free`, `-keep-ratio`, `-ratio-value`, `-crop-x`, `-crop-y`, `-crop-width`, `-crop-height`, `-output-width`, `-output-height`, `-resize-reset`, `-limited`, `-format`, `-quality`, `-background`, `-export-error`, `-meta-source`, `-meta-output`, `-meta-size`, `-status` and `-error`. The buttons of the toolbar, the number fields and the list of formats have the name on the element around them.

## Contract

Source [Angular v19 image editor](https://github.com/sdcorejs/sdcorejs-angular/tree/085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144/versions/v19/projects/sdcorejs-angular/components/image-editor).

| Angular | React |
| --- | --- |
| `source`, `option` | Same names. |
| `(failed)` | `onFailed` |
| `status()`, `dirty()`, `edits()`, `sourceInfo()`, `error()`, `canUndo()`, `canRedo()` | `onStateChange`, or `state` of the ref. |
| `autoId()` and the methods | On the ref, with the same names. |
| Headings of level 3 | `headingLevel` |
| – | Escape gives up a drag. |

## Status

The [component tests](src/image-editor.component.spec.tsx) and the [browser tests](../../../../e2e/writing.spec.ts) pass. The behavior was [compared side by side](../../../../scripts/parity/README.md#compare-side-by-side) with Angular, and the [known differences](../../../../docs/parity/known-differences.md#texts-pictures-and-print) are intended. Firefox, Safari, phones and screen readers have not been tested.
