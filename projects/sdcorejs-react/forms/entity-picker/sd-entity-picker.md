# SdEntityPicker

A field for the key of an entity, or for several keys. The user picks from a table with search, in a dialog.
Import it from `@sdcorejs/react/forms/entity-picker`.

Use it when a list is too long or too rich for a select: customers, employees, products. It puts `SdQueryBar` and
`SdTable` in an `SdModal`, and adds nothing to how they search and read.

```tsx
const employees: SdEntityPickerDataProvider<Employee, number> = {
  load: ({ query, pageIndex, pageSize, orderBy, orderDirection, signal }) =>
    api.searchEmployees({ query, pageIndex, pageSize, orderBy, orderDirection, signal }),
  hydrate: (ids, signal) => api.employees(ids, signal),
};
const columns: SdTableColumn<Employee>[] = [
  { type: 'string', field: 'name', title: 'Name', sortable: true },
  { type: 'string', field: 'team.name', title: 'Team' },
];

<SdEntityPicker
  form={form}
  name="employeeIds"
  label="Employees"
  provider={employees}
  columns={columns}
  valueField="id"
  displayField="name"
  multiple
  model={ids}
  onModelChange={setIds}
/>;
```

Keep `columns` outside of the component, or in `useMemo`. With a new list the table starts over. The functions can be
new with each render.

## The provider

`load(request)` returns `{ items, total }` for one page. The next request, and closing the dialog, abort its `signal`.
An answer that comes too late is ignored, so a server call that cannot be stopped is fine too.

`hydrate(keys, signal)` finds the entities of keys that no page has brought yet. Until they are there the field shows
the keys. A key without an entity stays in the value and shows as it is. The field asks once for each key, and again
when the dialog opens or after `retry()`.

## Props

| Prop                             | Default     | Meaning                                                                    |
| -------------------------------- | ----------- | -------------------------------------------------------------------------- |
| `model`, `onModelChange`         | –           | A key, or a list of keys with `multiple`.                                  |
| `onSdChange`                     | –           | The same moment as `onModelChange`.                                        |
| `provider`                       | –           | Reads pages and names. See above.                                          |
| `columns`                        | –           | Columns of the table. Without them one column has the names.               |
| `queryFields`                    | –           | Conditions in the search, as in `SdQueryBar`.                              |
| `pageSize`                       | `20`        | Rows of a page.                                                            |
| `valueField` or `keySelector`    | –           | The key of an entity. `keySelector` wins.                                  |
| `displayField` or `displayWith`  | –           | The name of an entity. `displayWith` wins.                                 |
| `compareWith`                    | `Object.is` | Tells whether two keys are the same.                                       |
| `disabledEntity`                 | –           | Rows that cannot be picked.                                                |
| `multiple`                       | `false`     | Several keys. The checkbox in the header picks a page.                     |
| `clearable`                      | `true`      | A button that empties the field. Not in a required field.                  |
| `onAdd`                          | –           | Shows an Add button in the dialog.                                         |
| `onLoadError`                    | –           | A page or the names could not be read.                                     |
| `renderSelected`                 | –           | The value in the field. It is inside a button: no links or controls.       |
| `renderRow`                      | –           | The first cell of a row.                                                   |
| `renderDetail`                   | –           | Below the table, for what is picked in the dialog right now.               |
| `form`, `name`, `required`       | –           | Joins a form.                                                              |
| `inlineError`, `hideInlineError` | –           | Your own message, or no message under the field.                           |
| `disabled`, `readonly`, `viewed` | –           | A read-only field can have the focus and does not open.                    |
| `label`, `ariaLabel`, `size`     | –           | As in the other fields, also `helperText`, `placeholder` and `appearance`. |
| `modalTitle`                     | –           | Title of the dialog.                                                       |

The ref has `formControl`, `focus`, `open`, `cancel`, `applySelection`, `clear`, `retry`, `keyOf` and `displayEntity`.

## Picking

- Nothing changes before Apply. Cancel, `Esc` and the close button keep the value.
- A click anywhere on a row picks it.
- Keys of other pages stay when the page or the search changes.
- The search stays when the dialog opens again.
- When the field is locked while its dialog is open, Apply only closes.

A new entity of `onAdd` is not picked by itself. Call `retry()` to read the page again.

## Differences from Angular

- The three templates are `renderSelected`, `renderRow` and `renderDetail`. An empty field shows its placeholder and not
  `renderSelected`.
- `addable` and `sdAdd` are one property, `onAdd`.
- `hydrate` gets only keys without a known entity. Angular asks for all keys after each change.
- When the names cannot be read the table still works. In Angular the error takes its place.
- Apply without a change sends no event.
- A pick that was cancelled is gone when the dialog opens again. Angular still shows it, and Apply ignores it.
- The trigger is a combobox with a dialog, like in `SdTreeSelect`. Several entities show as chips.
