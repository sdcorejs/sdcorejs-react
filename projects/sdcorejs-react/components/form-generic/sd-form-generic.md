# SdFormBuilder and SdFormRender

A form that is data and not code. An administrator puts it together in `SdFormBuilder`, your application stores the
schema as JSON, and `SdFormRender` turns that schema into a form that people fill in or read. Import both from
`@sdcorejs/react/components/form-generic`.

```tsx
const [schema, setSchema] = useState<SdFormGenericSchema>();
const [value, setValue] = useState<Record<string, unknown>>({});
const form = useRef<SdFormRenderRef>(null);

<div style={{ height: 720 }}>
  <SdFormBuilder schema={schema} onSchemaChange={setSchema} />
</div>;

{schema && (
  <SdFormRender
    ref={form}
    schema={schema}
    value={value}
    onValueChange={setValue}
    onAction={async ({ action }) => {
      if (action !== 'submit') return;
      await save(await form.current!.upload());
    }}
  />
)}
```

Use it when the fields are only known at run time. When you know them while you write the page, put `SdInput`, `SdSelect`
and the other fields into the page: you get types, and less in between.

Both components need `SdServicesProvider`. The builder fills the height of its parent, so give that parent a height.

## SdFormRender

| Prop                   | Default | Meaning                                                                                        |
| ---------------------- | ------- | ---------------------------------------------------------------------------------------------- |
| `schema`               | –       | What to show. It is never changed. Missing or repeated ids get new ones inside the form.       |
| `value`                | –       | The value by field key. Omit it to let the form keep its own.                                  |
| `onValueChange`        | –       | Gets a new object for each change, and one more when default values were added.                |
| `variables`            | –       | Values for conditions, parameters and links that are not fields.                               |
| `viewed`               | `false` | Shows the values as text. Buttons are hidden, unless they have `showWhenViewed`.               |
| `breakpoint`           | –       | Forces a layout. By default the width of the form decides, not the width of the screen.        |
| `labelPlacement`       | `'top'` | `'float'` puts the label on the border of the field.                                           |
| `keys`                 | –       | Shows only the fields with these keys, without texts and buttons.                              |
| `form`                 | –       | An `SdForm` of your own, to read the state of the fields or to add fields beside the form.     |
| `activePageId`         | –       | The page to show. Linear steps can refuse it.                                                  |
| `onActivePageIdChange` | –       | The page that is on show now.                                                                  |
| `onAction`             | –       | A button of the form, `submit()` or `reset()`: `{ action, buttonId, value, messages }`.        |

| Ref                             | Meaning                                                                                          |
| ------------------------------- | ------------------------------------------------------------------------------------------------ |
| `validate()`                    | Shows all errors, waits for slow checks, then runs the checks of the whole form.                 |
| `submit()`                      | Like a submit button. Gives `{ valid, messages, value }`.                                        |
| `reset()`                       | Goes back to the value that you gave last, with the defaults. Does nothing during a submit.      |
| `upload()`                      | Sends the files that wait in upload fields and gives the value with their results.               |
| `requestPage(id)`, `previous()`, `next()` | Open a page. Linear steps check the steps before it first.                             |
| `form`, `activePageId`, `navigationPending`, `level` | The state of the form.                                                      |

- The form never calls an API. `onAction` tells you which button was pressed, and you do the work.
- **Call `upload()` before you save.** Until then a file field holds only the local file. Save the value that `upload()`
  returns.
- A button of the kind `custom` reports at once. Its value is not checked, unless the button has `validate`.
- A hidden field is not checked, and its value stays in `value`. A field that is only read is not checked either.
- `reset()` goes back to an object that came from you and that the form had not reported itself.

## SdFormBuilder

| Prop             | Meaning                                                                                                       |
| ---------------- | ------------------------------------------------------------------------------------------------------------- |
| `schema`         | The form to edit. Another object with other content is another form: history and selection start again.        |
| `onSchemaChange` | Gets a copy after each change by the user, also after undo and redo. Not when a schema loads.                  |

The ref has `getSchema()`. There is no button to save or to publish: that belongs to your page.

- **Design, preview, schema.** The preview is the real `SdFormRender`. What is typed there never reaches the schema.
- **Desktop, tablet, mobile** choose the layout that is being edited. Width and drag change that layout only.
- A click on an entry adds it after the selected element, or into the selected group. Dragging shows one place: the top or
  bottom quarter of a row means a new row, the middle means this row.
- A field gets a key such as `email_k3x9qa`. A new key asks first, and says how many conditions change with it.
- Deleting asks first when something still uses the element. Each deletion offers **Undo** for five seconds.
- Below a width of 900 pixels the two lists lie over the canvas and open with a button.

| Keys                                         | Where                          | Action                        |
| -------------------------------------------- | ------------------------------ | ----------------------------- |
| Enter, Space                                 | element                        | select                        |
| Alt+↑, Alt+↓                                 | selected element               | move                          |
| Ctrl+D                                       | selected element               | copy                          |
| Delete, Backspace                            | selected element               | delete                        |
| Ctrl+Z, Ctrl+Y, Ctrl+Shift+Z                 | builder, outside a text field  | undo, redo                    |
| Escape                                       | during a drag                  | cancel                        |
| ↑, ↓, Home, End, Enter                       | structure                      | move, select                  |

Every drag has a way without a pointer: the keys above, the menu of an element, and the width in **Layout**.

## The schema

```ts
const schema: SdFormGenericSchema = {
  navigation: { type: 'steps', linear: true },
  pages: [
    {
      id: 'request',
      label: 'Request',
      elements: [
        { id: 'e1', type: 'heading', text: 'New request', level: 2 },
        {
          id: 'e2',
          key: 'email',
          type: 'textfield',
          subtype: 'email',
          label: 'Email',
          layout: { span: { desktop: 6 } },
          validation: { required: true },
        },
        {
          id: 'e3',
          key: 'reason',
          type: 'textarea',
          label: 'Reason',
          rules: { required: { field: 'budget', operator: 'GREATER_THAN', data: 1000 } },
        },
        { id: 'e4', type: 'button', label: 'Send', action: 'submit' },
      ],
    },
  ],
  variables: [{ key: 'userId', label: 'User' }],
  validations: [{ type: 'function', validator: 'budget', alert: 'error' }],
};
```

A page holds groups and elements. A group holds elements, and groups do not nest. An element is a field, a text or picture,
or a button. Each has an `id`. Each field also has a `key`, which is unique among all fields and variables.

**Pages.** Without `navigation` the form shows the first page only. `tabs` and `steps` show all pages, and `linear` steps
check the pages before the next one. Pages that are not open stay mounted, so their fields keep their state. A page that
a rule hides is not mounted, and its values stay.

**Fields.**

| `type`          | Also has                                                                    | Value                  |
| --------------- | --------------------------------------------------------------------------- | ---------------------- |
| `textfield`     | `subtype`: `text`, `email`, `phone`, `url`, `password`                      | text                   |
| `textarea`      | –                                                                           | text                   |
| `number`        | `subtype`: `integer`, `decimal`, `currency`, `percent`; `precision`, `currency` | number             |
| `select`        | `options`, `multiple`                                                       | text, or a list        |
| `radio`         | `options`, `direction`                                                      | text                   |
| `checkbox`      | –                                                                           | true or false          |
| `datetime`      | `subtype`: `date`, `datetime`                                               | ISO text               |
| `time`          | –                                                                           | `HH:mm`                |
| `chip-string`   | –                                                                           | list of texts          |
| `chip-calendar` | –                                                                           | list of dates          |
| `upload`        | `accept`, `source`, `extensions`, `maxFiles`, `maxSizeMb`, `params`         | what your upload gives |
| `json`          | –                                                                           | the parsed JSON        |
| `html`          | `content` with `variables`, or `definition` with `query`                    | none                   |

All of them take `label`, `placeholder`, `helperText`, `defaultValue`, `layout`, `rules`, `validation`, `disabled`,
`viewed`, `hidden` and `hyperlink`. A default only fills a key that is `undefined`, never one that the user cleared.

**Texts and pictures.** `heading`, `paragraph`, `quote`, `image`, `link`, `divider` and `notice`. Their texts are plain text
and never HTML. A link goes to `http(s)`, `mailto:`, `tel:` or a path of your site. An image comes from `http(s)`, a path
or `data:image/…`. Any other address gives the text without a link, or no image.

**Layout.** The grid has 12 columns. A tablet follows the desktop, and a phone uses the whole row, until `span.tablet` or
`span.mobile` say something else. `newRow` always starts a row. The form is a tablet below 1024 pixels and a phone below
600 pixels **of its own width**, so a form in a drawer stacks as on a phone.

**Conditions** are a `Filter` from `@sdcorejs/utils/models`, as in
[SdQueryBuilder](../query-builder/sd-query-builder.md). They read the value and the variables together. `visible` and
`hidden` work for all elements, `disabled` for fields and buttons, `required` for fields. Dates use the time zone of
`SdCoreProvider`.

An element of an unknown type is left out of the form, with a warning in the console. The builder keeps it as it is and
lets the author move or delete it.

## What your application adds

```tsx
const config: SdFormGenericConfig = {
  catalogs: [
    {
      id: 'districts',
      label: 'Districts',
      params: [{ name: 'provinceId', label: 'Province', required: true }],
      fields: [{ name: 'postalCode', label: 'Postal code' }],
      load: async ({ provinceId }) =>
        (await api.districts(provinceId)).map((d) => ({
          value: d.id,
          label: d.name,
          data: { postalCode: d.zip },
        })),
    },
  ],
  validators: [
    {
      id: 'budget',
      label: 'The budget covers the amount',
      validate: ({ amount, budget }) => (Number(amount) > Number(budget) ? 'Too expensive.' : null),
    },
  ],
};

<SD_FORM_GENERIC_CONFIGURATION value={config}>…</SD_FORM_GENERIC_CONFIGURATION>;
```

| Key               | Used for                                                                                                    |
| ----------------- | ----------------------------------------------------------------------------------------------------------- |
| `catalogs`        | Lists of a select or radio. `search` finds by text, `labels` gives the texts for view mode.                  |
| `validators`      | Checks of the whole form. A check that is not registered makes the form invalid.                             |
| `htmlDefinitions` | Content of an `html` field: a list, or a function that is called once.                                      |
| `templates`       | Ready-made fields that an author can apply.                                                                 |
| `breakpoints`     | Other widths for tablet and desktop.                                                                        |

Keep the object outside the component or in a `useMemo`. Upload fields use the
[upload configuration](../upload-file/sd-upload-file.md) of the application.

`useSdFormRenderService().viewEntities(schema, entities)` gives the text of each field of each record, as view mode shows
it. Use it for a table or an export.

## Contract

Ported from
[Angular v19 at 085d4788d](https://github.com/sdcorejs/sdcorejs-angular/tree/085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144/versions/v19/projects/sdcorejs-angular/components/form-generic).
A schema works in both libraries without a change.

| Angular                                 | React                                        |
| --------------------------------------- | -------------------------------------------- |
| `sd-form-builder`, `[(schema)]`         | `SdFormBuilder`, `schema`, `onSchemaChange`  |
| `sd-form-render`                        | `SdFormRender`                               |
| `[(value)]`                             | `value`, `onValueChange`                     |
| `[(activePageId)]`                      | `activePageId`, `onActivePageIdChange`       |
| `sdAction`                              | `onAction`                                   |
| `[form]`, a `FormGroup`                 | `form`, an `SdForm` from `useSdForm()`       |
| `provideSdFormGeneric(config)`          | `<SD_FORM_GENERIC_CONFIGURATION value>`      |
| `SdFormRenderService`                   | `useSdFormRenderService()`                   |
| types `SdFormGeneric…`                  | the same                                     |

Differences:

- A field that nobody typed in adds nothing to the value. Angular writes an empty text or `null` when such a field loses
  the focus or becomes required.
- `upload()` also returns the value, because the state of a React page only changes with the next render.
- When linear steps let the owner open a page, the owner hears nothing more. Angular first reports the old page.
- Headings are `role="heading"` with their level, so that the styles of a page for `h2` do not reach them.
- The description of a page is text above its fields. Angular also links it to the page for a screen reader.
- The list of settings shows an error as text below the field. A choice that cannot be empty has no clear button.
- The builder shows a group inside a group as a group without rows. What is in it stays in the schema.
- Entries of a page that are no elements, such as `null`, are left out when the builder writes the schema. In Angular the
  builder fails on them.

Not supported, as in Angular: repeated rows, text formats in static elements, and `required` for a checkbox.
