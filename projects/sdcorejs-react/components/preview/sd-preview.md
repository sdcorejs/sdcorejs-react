# Previews

Three viewers for images, videos and PDF documents. Import them from `@sdcorejs/react/components/preview`.
Each one fills the place it stands in. Put it in a dialog, a panel or a page, and give that place a height.

## SdPreviewImage

```tsx
<div style={{ height: 480 }}>
  <SdPreviewImage items={['/shelf-1.jpg', { url: '/shelf-2.jpg', caption: 'After the count' }, file]} />
</div>
```

| Prop                  | Default    | Meaning                                                                          |
| --------------------- | ---------- | -------------------------------------------------------------------------------- |
| `items`               | –          | Addresses, files, or `{ url, name, caption, alt }` and `{ file, … }`.            |
| `startIndex`          | `0`        | The first image on show.                                                         |
| `title`               | –          | Names the viewer.                                                                |
| `thumbnailPosition`   | `'bottom'` | `'top'`, `'left'`, `'right'`, `'dots'` or `'none'`.                              |
| `showToolbar`         | `true`     | Zoom, fit, rotate, save and fullscreen.                                          |
| `downloadable`        | `true`     | Lets people save the image.                                                      |
| `zoomable`            | `true`     | Zoom with the wheel, the keys, two fingers or a double click.                    |
| `loop`                | `true`     | The first image follows the last one.                                            |
| `theme`               | `'dark'`   | `'light'` follows the colors of the application.                                 |
| `autoFocus`           | `false`    | Takes the focus at the start, so the keys work at once.                          |
| `onActiveIndexChange` | –          | Another image shows.                                                             |
| `onDownload`          | –          | `{ index, item }`                                                                |
| `onImageError`        | –          | `{ index, reason }`                                                              |

Keys: `←` `→` another image, `+` `-` zoom, `0` fit, `r` and `R` rotate, `f` fullscreen, `d` save.

The ref has `goTo`, `updateCurrentImage(1 | -1)`, `zoomIn`, `zoomOut`, `fitToScreen`, `rotate`, `downloadCurrent`,
`toggleFullscreen`, `retryActive` and `focus`.

## SdPreviewVideo

```tsx
<SdPreviewVideo source={file} poster="/poster.jpg" fileName="conveyor.mp4" />
```

`source` is an address or a file. The video has the controls of the browser and does not start on its own. After an
error the viewer offers another try and, with `downloadable`, the file itself. `onLoadError` gets the `MediaError` of
the browser, or `null` for an address that is not safe.

## SdPreviewPdf

It needs the package `pdfjs-dist` 6.5 or later:

```sh
npm install pdfjs-dist@6
```

Without it the viewer shows that something went wrong. `onLoadError` and a warning in the console name the package.

PDF.js reads a document in a worker. Its address depends on the bundler, so tell the viewer once, near the root of the
application. This is for Vite:

```tsx
import workerSrc from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';

const pdfFiles = { workerSrc };

<SD_PREVIEW_PDF_CONFIGURATION value={pdfFiles}>
  <App />
</SD_PREVIEW_PDF_CONFIGURATION>;
```

Without `workerSrc` the viewer works too, but on the main thread, so the page can stall while a large document opens.
The configuration also takes `cMapUrl`, `standardFontDataUrl` and `wasmUrl`: the addresses of the folders `cmaps/`,
`standard_fonts/` and `wasm/` of `pdfjs-dist`, each with a slash at the end. Some files show gaps without them, mostly
Chinese, Japanese and Korean ones without their own fonts and scans in JPEG 2000 or JBIG2.

```tsx
<div style={{ height: 640 }}>
  <SdPreviewPdf source={{ key: contract.id, load: () => api.signedUrl(contract.id) }} title={contract.name} />
</div>
```

| Prop             | Default        | Meaning                                                                                 |
| ---------------- | -------------- | --------------------------------------------------------------------------------------- |
| `source`         | –              | An address, a `File` or `Blob`, bytes, `{ url, httpHeaders?, withCredentials? }`, `{ data }`, or a loader. |
| `title`          | –              | Name of the file. Defaults to the name of the source.                                   |
| `startPage`      | `1`            | The first page on show.                                                                 |
| `initialZoom`    | `'page-width'` | A number (1 is 100%), `'page-fit'` or `'page-actual'`.                                  |
| `sidebar`        | `'thumbnails'` | `'outline'`, `'search'` or `'none'`.                                                    |
| `sidebarOpen`    | `true`         | Opens the side panel at the start, from a width of 960 pixels.                          |
| `scrollMode`     | `'continuous'` | `'page'` shows one page at a time.                                                      |
| `showToolbar`    | `true`         | Controls for pages, zoom and view. The panel, search and file actions stay.             |
| `downloadable`   | `true`         | Save and open in a new tab. Hiding them does not protect the file.                      |
| `password`       | –              | For a protected document.                                                               |
| `httpHeaders`    | –              | Headers for an address. Those of the source win.                                        |
| `theme`          | `'dark'`       | `'light'` follows the colors of the application.                                        |
| `autoFocus`      | `false`        | Takes the focus at the start.                                                           |
| `onLoaded`       | –              | `{ totalPages, meta }`                                                                  |
| `onPageChange`   | –              | The page, from 1.                                                                       |
| `onZoomChange`   | –              | The zoom as a number.                                                                   |
| `onDownload`     | –              | `{ fileName }`, after the file was saved.                                               |
| `onLoadError`    | –              | `{ reason, message? }`. The reason is `invalid`, `password`, `network` or `unknown`.    |
| `onSearchChange` | –              | `{ term, total, current, truncated }`                                                   |

### Loader

Addresses with a signature expire. A loader `{ key, load }` asks for a new one: after a network failure the viewer calls
`load` up to two more times, also while the document is open, and keeps the page, the zoom and the rotation. The viewer
opens the document again when `key` changes, not when the function does. Messages never hold the address.

### Keys

| Key                              | Action                                    |
| -------------------------------- | ----------------------------------------- |
| `↑` `↓` `Space`                  | Scroll                                    |
| `←` `→`, `PageUp` `PageDown`     | Previous and next page                    |
| `Home`, `End`                    | First and last page                       |
| `+`, `-`, `0`                    | Zoom in, zoom out, fit the page           |
| `Ctrl` and the wheel             | Zoom at the pointer                       |
| `r`, `R`                         | Rotate right, left                        |
| `f`                              | Fullscreen                                |
| `Ctrl+F`, `Ctrl+P`               | Search and print the document             |
| `Enter`, `F3`, with `Shift` back | Go through the results                    |
| `Esc`                            | Close the search. A dialog around it stays open. |

The ref has `page`, `totalPages`, `zoom`, `goToPage`, `nextPage`, `prevPage`, `zoomIn`, `zoomOut`, `setZoom`, `rotate`,
`setScrollMode`, `setSidebar`, `search`, `searchNext`, `searchPrev`, `clearSearch`, `download`, `openInNewTab`, `print`,
`toggleFullscreen`, `retry` and `focus`. Call `openInNewTab` during a click, or the browser can block the tab.

### Good to know

- Only the pages near the visible part are drawn. The search keeps 1,000 results and then says that there are more.
- While there are matches the first page starts lower, so that the search bar does not cover a match at its top.
- A scan has no text to select or find.
- Accents count in a search, however the file stores them. Upper and lower case count with the button `Aa` only.
- The viewer does not ask for a password. Show your own field when `reason` is `password` and pass `password`.
- Links and forms inside of a page do nothing. Links in the outline work.

## Differences from Angular

- Events are `onLoaded`, `onPageChange` and so on. Nothing closes the viewer, so there is no `close`.
- A changing source is a loader with a `key`. Angular takes a function or a signal.
- `openInNewTab` and `download` of the ref replace `downloadFile`, `downloadFileAsync` and `openInNewTab`. `setSidebar`
  replaces `toggleSidebar` and `setSidebarMode`, `print` replaces `printFile`.
- `SD_PREVIEW_PDF_CONFIGURATION` replaces the tokens for PDF.js, the browser and printing.
- The viewer does not take the focus on its own. Set `autoFocus`.
- PDF.js 6 instead of 4, and the application gives the address of the worker. Angular has the worker inside its package.
- `↑`, `↓` and `Space` scroll the document at once, and the arrow keys walk through the small pages.
- `onZoomChange` runs once per zoom, and the first page is no `onPageChange`. A search starts at the page in view. An
  entry of the contents says its page.
- Another image can be reached with a swipe, and two fingers zoom an image.
- A broken video says whether the browser cannot play the format or the file did not arrive.
