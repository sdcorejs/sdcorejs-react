# SdIcon

One icon by name. It is the way to use the icons of the library in your own markup.

```tsx
import { SdIcon } from '@sdcorejs/react/modules/icon';

<SdIcon name="calendar-days" />
<SdIcon name="delete" size="sm" color="error" aria-label="Deleted" />;
```

Icons come from Lucide. `name` accepts a Lucide name (`trash-2`) or a Material name (`delete`), so names from an Angular application keep working. A name without an icon draws a question mark.

An icon is hidden from screen readers. Give it an `aria-label` when it is the only thing that says something.

| Prop | Default | Meaning |
| --- | --- | --- |
| `name` | – | Lucide or Material name. Without it nothing is drawn. |
| `size` | `'md'` | `sm` 16, `md` 20, `lg` 24 pixels, or a CSS length. |
| `color` | text color | A theme color such as `primary`, or any CSS color. |
| `strokeWidth`, `absoluteStrokeWidth` | Lucide | Stroke of a Lucide icon. |
| `fontSet` | `'lucide'` | A Material font for this icon. The application loads the font. |

## Provider

Lucide has many icons, and the library carries only the ones it uses. Register the others where the application starts. All components then know them, for example `prefixIcon` of a button.

```tsx
import { SdIconProvider, type ISdIconConfiguration } from '@sdcorejs/react/modules/icon';
import { Rocket, Trash2 } from 'lucide-react';

const icons: ISdIconConfiguration = {
  lucideIcons: { rocket: Rocket, bin: Trash2 },
  lucideAliases: { launch: 'rocket' },
  defaultShape: 'circle',
};

<SdIconProvider configuration={icons}>
  <App />
</SdIconProvider>;
```

- An object gives each icon its name. A list, `[Rocket]`, uses the name Lucide gives the icon. That can differ from the import: `Trash2` is called `trash`.
- `defaultShape` is the tile behind the icon of a section, an empty state, a toast or a confirm dialog: `square`, `circle` or `none`.
- `defaultFontSet` changes the set for every icon. `materialAliases` translates names for a Material font.
- `lucideConfig` sets the stroke of every icon.

Put the provider outside `SdServicesProvider`, or toasts and confirm dialogs do not see it. A provider inside another one adds to it. Keep the configuration outside the component.

## Icons of data types

`sdDataTypeIcon(type)` gives the name of the icon for a kind of data, such as `email` or `date-multiple`. The query bar and the query builder use the same ones. `SD_DATA_TYPE_LABEL_KEY` has the translation keys of their names.

## Contract

Source [Angular v19 icon](https://github.com/sdcorejs/sdcorejs-angular/tree/085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144/versions/v19/projects/sdcorejs-angular/modules/icon).

| Angular | React |
| --- | --- |
| `name`, `fontSet`, `size`, `color`, `strokeWidth`, `absoluteStrokeWidth`, `ariaLabel` | Same names. |
| `provideSdIcon(config)` | `SdIconProvider` with `configuration`. |
| Material is the default set | Lucide is. |
| `set`, `fontIcon` | Not ported. Both are deprecated in Angular. |
| `SD_ICON_CONFIGURATION` | A React context with the same name. |

The [tests](src/icon.spec.tsx) cover names, sets, sizes, colors and nested providers.
