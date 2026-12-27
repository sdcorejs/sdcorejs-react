# SdCoreProvider

## Contract and source evidence

Catalog data was checked again at `4aa403a16790db3d544f3b005d49a7f01788a25b`. All five catalogs include `core.component.preview-pdf.open-new-tab` and `core.component.preview-pdf.more`. Use these message IDs with `useSdI18n().t` for localized PDF actions.

Compared with `sdcorejs-angular@81176b46ae4ce4642163adc8b62b9a67483c4be8` under `versions/v19/projects/sdcorejs-angular/`. These mappings cover P02-002 through P02-004. The Angular services and global styles have additional behavior outside this scope.

| Angular reference | React contract | Checks |
| --- | --- | --- |
| `configurations/src/sd-core.configuration.ts`, `core/index.ts` | `SdCoreProvider` accepts `configuration`. Hooks return the nearest resolved settings. Defaults are Vietnamese, `1,234,567.89` and local time. | Defaults, nested providers, separate roots, live updates and frozen props |
| `services/date-time/src/date-time.service.ts` | Validate the time zone with `isValidTimeZone` from `@sdcorejs/utils/fns`. Accept `local` or an IANA ID and reject offsets. | Valid UTC and named zones, rejected offsets and invalid IDs |
| `assets/THEME.md`, `assets/STYLE-GUIDE.md`, `assets/scss/themes/{default,_semantic,_scales}.scss` | The light and dark palettes supply the SD surfaces, borders, typography, radii and 28/36/44 px control heights to both the CSS variables and Ant Design. Semantic colors and explicit provider overrides remain available. See [control sizing](../../../docs/conventions/react-controls.md#sizing-and-contrast). | CSS variables, nested mode changes, token updates and contrast |
| `i18n/src/{en,vi,ja,ko,zh}.ts`, `i18n/src/i18n.types.ts` | The five locale entries preserve the canonical message data. English defines the key union and other catalogs must supply every key. | Compare key sets and representative localized values |
| `i18n/src/i18n.service.ts` and its spec | Eager message lookup, custom factory over Vietnamese, BCP-47 tags and named interpolation. Unknown keys fall back to Vietnamese then the key itself. | Ant Design Empty in five languages, missing and repeated parameters, empty translations, custom factory failures and SSR |

## Usage

Import the compiled stylesheet once at the app entry. The provider renders a `.sd-core` div with a scoped `lang`, `data-sd-theme` and CSS variables. Choose a location where a block container is valid.

```tsx
import { useState } from 'react';
import { SdCoreProvider, useSdI18n, type ISdCoreConfiguration } from '@sdcorejs/react';
import '@sdcorejs/react/assets/css/sd-core.css';

function Greeting() {
  const { t } = useSdI18n();
  return <p>{t('core.test.greet', { name: 'An' })}</p>;
}

export function Example() {
  const [english, setEnglish] = useState(false);
  const configuration = {
    language: english ? 'en' : 'vi',
    theme: english ? 'dark' : 'light',
    translations: { en: { 'core.test.greet': 'Welcome, {name}!' } },
    tokens: { controlRadius: 6 },
    timeZone: 'Asia/Ho_Chi_Minh',
  } satisfies ISdCoreConfiguration;

  return (
    <SdCoreProvider configuration={configuration}>
      <button onClick={() => setEnglish(!english)}>{english ? 'Tiếng Việt' : 'English'}</button>
      <Greeting />
    </SdCoreProvider>
  );
}
```

- `useSdCore()` exposes the same `configuration`, `theme` and `i18n` snapshots returned by the individual hooks. Without a provider the hooks use Core defaults. Mount a provider to apply the theme and Ant locale to the DOM.
- `useSdConfiguration()` returns the resolved language code, format, time zone, theme mode, explicit token overrides and localized replacements.
- `useSdTheme()` returns `mode` and the complete `tokens` object. For example, `tokens.primary` sets `--sd-primary` and Ant Design's `colorPrimary`. Supply matching `primaryContrast` for custom backgrounds. Numeric sizes use pixels.
- `useSdI18n()` exposes `language`, `locale`, `availableLanguages`, `messages` and `t(key, params?)`. Use `isI18nKey` to validate dynamic IDs. Interpolation preserves unknown placeholders and inserts parameter values as text. Return a synchronous dictionary from `configuration.language` to layer translations over Vietnamese. Keep the function pure because React may invoke it repeatedly.
- Replace the configuration object when settings change. An object written inline is fine: with the same values it counts as the same one. Nested providers inherit omitted values, merge explicit token overrides and merge translations by language and key. Changing the mode replaces the underlying palette. Check contrast when inheriting brand colors across modes.

## Navigation

`SdNavigationProvider` connects the library to the router of the application. The library does not depend on one. With it, links and menus open pages without loading them again, and components with `syncQueryParams` write to the address through the router.

```tsx
import { SdNavigationProvider } from '@sdcorejs/react/core';

// React Router
function Navigation({ children }: { children: ReactNode }) {
  const { pathname, search, hash } = useLocation();
  return (
    <SdNavigationProvider url={pathname + search + hash} onNavigate={useNavigate()}>
      {children}
    </SdNavigationProvider>
  );
}
```

| Prop | Meaning |
| --- | --- |
| `url` | The current address: path, query and fragment |
| `onNavigate(url, { replace, state })` | Go to an address of the application |
| `createHref(url)` | The address that a link shows, for a router below a base path or in the fragment. Keep the function outside the component or in a `useCallback`. |
| `search`, `onReplace(search)` | The query alone. Pass only these two when the router should not open links. |

Without the provider a link loads its page, and `syncQueryParams` uses the browser history. It follows Back and Forward, but not an address that a router changes.

## Differences and verification

React owns neither storage nor a global injector. The host selects the language and must provide the same settings for SSR and hydration. There is no automatic storage read, reload or missing-key warning. Five eager catalogs trade bundle size for synchronous rendering. Lazy loaders, retry and Angular transfer state remain outside this provider. A failing custom factory logs a warning and falls back to Vietnamese. The time zone is validated when resolving the provider, earlier than Angular's date service.

The SCSS covers foundation roles and dimensions. No global reset, Material overrides, bundled fonts, automatic system mode or named Sass presets are installed. Portals mounted outside the wrapper need their own CSS variable scope.

See [provider tests](provider.spec.tsx), [navigation tests](navigation.spec.tsx) and [catalog tests](../i18n/i18n.spec.tsx). Run `npm test -- projects/sdcorejs-react/core projects/sdcorejs-react/i18n` from the workspace root. Integration status and open gaps belong to the project parity tracker.
