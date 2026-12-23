# SdAuditDiff

Shows what changed between two versions of a record, field by field. Import it from
`@sdcorejs/react/components/audit-diff`.

```tsx
const options: SdAuditDiffOptions = {
  fields: [
    { path: 'status', label: 'Status', order: 1, enumMap: { draft: 'Draft', active: 'Active' } },
    { path: 'lines', arrayKey: 'id' },
    { path: 'lines[].quantity', label: 'Quantity' },
    { path: 'token', redacted: true },
  ],
};

<SdAuditDiff before={version1} after={version2} options={options} />;
```

Keep `options` outside the component or in `useMemo`. A new object compares the records again.

## Props

| Prop          | Default   | Meaning                                                                  |
| ------------- | --------- | ------------------------------------------------------------------------ |
| `before`      | –         | The earlier version. Usually an object. Two plain values make one row.   |
| `after`       | –         | The later version.                                                       |
| `options`     | –         | Labels, order, hidden fields and texts. See below.                       |
| `mode`        | `'table'` | `'detail-list'` puts each field in a block. It fits a side panel better. |
| `ariaLabel`   | –         | Name of the comparison for a screen reader.                              |
| `renderValue` | –         | Draws a value. Gets `{ value, row, side }`.                              |

## Options

| Option             | Meaning                                                        |
| ------------------ | -------------------------------------------------------------- |
| `fields`           | Rules for fields by `path`. Fields without a rule still show.  |
| `includeUnchanged` | Also show what stayed the same.                                |
| `redactedValue`    | Stands for the values of `redacted` fields. Defaults to dots.  |
| `rootLabel`        | Name of the row when the values are not objects.               |

A field rule has `path`, `label`, `order`, `hidden`, `redacted`, `arrayKey`, `enumMap` and `format`.

- `arrayKey` finds the same item in both lists, so a new order is not a change. It is a field name or a
  function. Without it, or when keys are missing or not unique, a list is one value.
- Rules for the items of a list use `[]`, as in `lines[].quantity`.
- `hidden` and `redacted` also cover everything below the field. A redacted value never reaches the page
  or `renderValue`. Do not use `format` to protect a value.

`sdBuildAuditDiff(before, after, options)` returns the rows without showing them.

## Differences from Angular

- The template directive `sdAuditDiffValue` is the prop `renderValue`.
- The scrolling table is a stop for the keyboard and has the name of the comparison.
- The list changes to one column when its own place is narrow, not only on a narrow screen.
