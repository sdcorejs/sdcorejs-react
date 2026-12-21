# SdQueryBuilder

Ported from Angular `sd-query-builder` in `versions/v19/projects/sdcorejs-angular/components/query-builder` at `085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144`. Status is partial; see [Differences](#differences).

Builds nested AND / OR groups of `field operator value` conditions. The result is one SD `Filter`, so a server can read it as it is. `mode: 'view'` shows the same filter as read-only SQL-like text.

## Use

```tsx
import { SdQueryBuilder, type SdQueryBuilderField } from '@sdcorejs/react/components/query-builder';
import type { Filter } from '@sdcorejs/utils/models';

const fields: SdQueryBuilderField[] = [
  { key: 'code', label: 'Code', type: 'string' },
  { key: 'total', label: 'Total', type: 'number', min: 0 },
  { key: 'cost', label: 'Cost', type: 'number' },
  { key: 'paid', label: 'Paid', type: 'boolean' },
  { key: 'createdAt', label: 'Created', type: 'date' },
  {
    key: 'status',
    label: 'Status',
    type: 'values',
    values: [
      { value: 'new', display: 'New' },
      { value: 'paid', display: 'Paid' },
    ],
  },
];

export function Rules() {
  const [value, setValue] = useState<Filter | null>(null);
  return <SdQueryBuilder option={{ fields, value, onValueChange: setValue, comparisonMode: 'value-or-field' }} />;
}
```

`onValueChange` receives the root group, for example `{ operator: 'AND', data: [{ field: 'code', operator: 'CONTAIN', data: 'A' }] }`, or `null` when no condition is complete. `onFiltersChange` receives the children of the root group, and `onRootLogicChange` its connector. Pass `filters` and `rootLogic` instead of `value` to start from a flat list.

## Editing

- The "+" button of a group adds a **Condition** or a nested **Group**. ✕ removes a condition or a group; the focus moves to the next row, the row before, or "+".
- The AND / OR switch joins the children of each group.
- A condition picks a field, then an operator (shown as a glyph, only when the field has more than one), then a value.
- Changing the field resets the operator to its default and empties the value. The field can be swapped, never cleared.
- Changing the operator keeps the value when it still fits: a list for `IN` / `NOT_IN`, `{ from, to }` for `BETWEEN`, nothing for `NULL` / `NOT_NULL`.
- Incomplete conditions stay on screen and are left out of the emitted filter. Empty groups are left out too.

## Fields

| Type | Value editor | Default operator | Operators |
| --- | --- | --- | --- |
| `string` | text | `CONTAIN` | contains, not contains, equals, not equal, starts with, ends with, empty, not empty |
| `number` | number, two numbers for `BETWEEN` | `EQUAL` | the six comparisons, `BETWEEN`, empty, not empty |
| `boolean` | Yes / No (`trueLabel`, `falseLabel`) | `EQUAL` | equals, not equal |
| `date`, `datetime` | a date, "Today" or a relative date; two dates for `BETWEEN` | `BETWEEN` | equals, not equal, after, before, between, empty, not empty |
| `values` | a list (`values`), several for `IN` / `NOT_IN` | `IN` | in, not in, equals, not equal, empty, not empty |

- `operators` replaces the list and `defaultOperator` the start operator.
- `icon` replaces the icon of the type in the field list.
- **Today** emits `{ dataType: 'date-today', data: 'TODAY' }`. **Relative** emits `{ dataType: 'date-relative', data: { amount, direction, unit } }` with days, weeks or months. Both work with single-value operators only.

## Comparing fields

With `comparisonMode: 'value-or-field'`, a condition with a single-value operator can compare with another field. It emits `{ field, operator, dataType: 'field', data: otherField }`.

- Only fields of the same type are offered, never the field itself.
- `compareGroup` limits the choice to fields of the same group. `allowFieldCompare: false` keeps a field out on both sides.
- A seeded field comparison shows even in `'value-only'` mode.

## View mode

`mode: 'view'` renders `filterToTokens(value)`, for example `Code like '%A%' and (Total > 5 or Status in ('Paid'))`. Fields show their label, values their display text. Nested groups of more than one condition get parentheses.

The serializer is public: `treeToFilter`, `filterToTree` and `filterToTokens(filter, fields, translate)`.

## Differences

- React takes one `option` object. Angular also keeps separate inputs and two-way `[(value)]`, `[(filters)]`, `[(rootLogic)]` bindings.
- The builder emits on user edits. Angular also emits once when a new `value` arrives.
- Legacy `{ rel: 'now' | 'offset' }` payloads are still read, as in Angular.
- Icons are Lucide; Angular uses Material.

See `src/query-builder.component.spec.tsx`, `src/query-builder.serializer.spec.ts` and `src/query-builder.model.spec.ts` for executable examples.
