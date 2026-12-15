# Known differences

React callbacks, render functions, refs and context replace Angular outputs, templates, queries and DI. Angular modules have no runtime role. Material layout and animations are not visual acceptance targets. All other unported behavior remains open. Track per-feature omissions explicitly before advancing any baseline.

## Core configuration and localization

The default locale is vi. The host owns language persistence. React uses synchronous overrides and loads all five catalogs eagerly. A standalone locale import only loads that locale. Provider scope uses a wrapper so portals mounted outside it need an explicit CSS scope. Changing the configuration object updates this subtree, including its time zone. See [provider evidence](../../projects/sdcorejs-react/core/README.md).
