# Initial source contracts

| Angular v19 source | React contract | Checks |
| --- | --- | --- |
| configurations/src/sd-core.configuration.ts | ISdCoreConfiguration language default vi, format.number and timeZone local. Context owns values | isolated roots, live updates, SSR |
| i18n/src/i18n.types.ts | I18nKey, I18nParams and catalogs. Resolve overrides before fallback | interpolation and locale changes |
| components/button/src/button.component.ts | light, secondary, sm, button for nullish inputs. Named type, color, size, htmlType. click becomes onClick | leading 300 ms, no trailing click, loading, disabled, accessible tooltip |
| forms/input/src/input.component.ts | valueModel alias model, size md, form connector, separate sdChange, sdFocus, sdBlur, cleared | silent parent updates, dirty or touched errors, model then change then cleared, no password data attribute |
| forms/models | controlled value and validation, viewed true or inline. Keep registration independent of Ant Form | cleanup, reset, obsolete validation responses |

See angular-inventory.json for paths, aliases, signatures and the complete static export graph. Each port adds a detailed matrix in its module.
