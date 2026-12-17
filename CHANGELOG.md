# Changelog

## Unreleased

Changed defaults, worth a visual check in applications that use the preview:

- New colors, IBM Plex Sans first in the font stack, control heights of 28, 36 and 44 px, 8 px control corners and one focus outline. The library does not ship the font. Load it in the application, or the system font is used.
- `SdButton` defaults to the medium size.
- `SdModal` uses fixed widths of 400, 520, 720 and 960 px for `sx`, `sm`, `md` and `lg`. The modal and drawer footer aligns its actions to the right.
- Number columns in `SdTable` align to the right unless the column sets `align`.
- `SdCheckbox` draws 16 and 20 px squares at the medium and large sizes.
- The time, tree selection and badge pickers open under their field instead of in a dialog.

Added:

- `SdTable`: a filter bar (`filter.mode`), quick search (`filter.quickSearch`), actions for selected rows (`selector.actions`, `selector.message`) and phone cards (`mobile`).
- `SdInput.prefix`, `SdTree.selectionCounts` and common periods in `SdDateRange`.

## 0.1.0-beta.0 · Showcase preview

- The showcase uses the package version for its header and local installation instructions on desktop and mobile.
- The static build supports GitHub Pages project paths, including asset loading, direct links and reloads.
- This preview has no npm release. Check the [parity tracker](docs/angular-parity.md) before adopting a component.

## 0.1.0-alpha.0 · Development snapshot

- Added an ESM library with TypeScript declarations, opt-in CSS, five locales, theme configuration and scoped providers.
- Added standalone labels, accessible time-only and range editors, and local calendar value transformations.
- Added controlled form fields, selection, action menus, guarded overlays, status feedback, table and tree adapters.
- Added scoped HTTP, loading, storage, cache and graph persistence, plus local customer and product workflows.
- Added an interactive API reference, Angular inventory checks, packed consumer verification, Vitest and Chromium coverage.
- This is an initial alpha. No stable compatibility claim or automatic upgrade from Angular is available. Read the [compatibility notes](docs/parity/known-differences.md) before adoption.
