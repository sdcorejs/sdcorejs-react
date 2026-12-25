# Generic screens

List, detail, create, update, Excel import and configuration screens for any entity of any backend, built from one schema. Each backend is connected through an adapter.

```tsx
import { SdNavigationProvider } from '@sdcorejs/react';
import { SdGenericProvider, SdGenericRoutes, type SdGenericAdapter } from '@sdcorejs/react/modules/generic';
import { SdPermissionProvider } from '@sdcorejs/react/modules/permission';
import { SdServicesProvider } from '@sdcorejs/react/services';

const path = (entity: string, id?: string) =>
  `/tms/${encodeURIComponent(entity)}` + (id === undefined ? '' : `/${encodeURIComponent(id)}`);

const tms: SdGenericAdapter = {
  module: 'tms',
  schema: (entity) => api.get(`${path(entity)}/schema`),
  query: (entity, request) => api.post(`${path(entity)}/query`, request),
  detail: (entity, id) => api.get(path(entity, id)),
  create: (entity, data) => api.post(path(entity), data),
  update: (entity, id, data) => api.put(path(entity, id), data),
  delete: (entity, id) => api.delete(path(entity, id)),
};
const generic = { adapters: [tms] };

<SdServicesProvider>
  <SdPermissionProvider configuration={permissions}>
    <SdNavigationProvider url={url} onNavigate={navigate}>
      <SdGenericProvider configuration={generic}>
        <SdGenericRoutes basePath="/tms" />
      </SdGenericProvider>
    </SdNavigationProvider>
  </SdPermissionProvider>
</SdServicesProvider>;
```

Use it for the many screens of an application that are a table and a form. Write a screen with a workflow or a layout of its own with the components.

The permission checks decide what the page shows. They protect nothing: the backend has to check every request itself, also those of an import and of the searches in related entities.

## Screens

`SdGenericRoutes` reads the address from `SdNavigationProvider` and shows the screen for it. With a router, render it for every address below `<basePath>/generic`, for example with a route `/tms/generic/*` in React Router.

| Address | Screen | Action |
| --- | --- | --- |
| `generic/:module/:entity` | List | `LIST` |
| `generic/:module/:entity/create` | Create | `CREATE` |
| `generic/:module/:entity/:id/detail` | Detail, for reading | `DETAIL` |
| `generic/:module/:entity/:id/update` | Update | `UPDATE` |
| `generic/:module/:entity/configuration` | Configuration | `CONFIGURATION` |

| Prop | Type | Default |
| --- | --- | --- |
| `basePath` | `string` | the root |
| `loading` | `ReactNode` | `SdDataState` while the permissions load |
| `forbidden` | `ReactNode` | `SdDataState`, for a screen without permission or one that the entity hides |
| `notFound` | `ReactNode` | `SdDataState`, for an address that is no generic screen |

Each screen is an `SdPage`: it takes the height of its parent and scrolls inside it, so give the parent a height.

`sdGenericUrl({ module, entity, action, id }, basePath)` gives the address of a screen, for a menu or a link. `sdGenericRoute(url, basePath)` reads one. A module or entity name has letters, digits, `_` and `-`, with single dots between parts. Everything else is no generic screen, so an address can never reach another path of the backend.

- The first visible column that is no `system` property opens the record: its detail, or update when the user may only update.
- Edit is on the detail screen. Delete is above the table, for one selected row or several, after a question. It sends one request at a time.
- A form opens as a page or as a drawer (`display`). The list stays mounted in both cases, so filters, order and page are kept. After a save the list is read again.
- A form shows its fields when the record is there. When reading fails, the message takes the place of the form and Save stays disabled.
- Save checks the form, uploads the picked files, runs `beforeSave`, calls the adapter and runs `afterSave`. A failed save shows the message and keeps what the user typed.

## Providers

| Prop of `SdGenericProvider` | Type | Description |
| --- | --- | --- |
| `configuration` | `{ adapters, permission? }` | The adapters, one for each module. `permission: false` turns every check off, for development. |
| `entities` | `SdGenericEntityConfiguration[]` | What the application changes about single entities. |

Keep both outside the component: new objects start over with empty caches. Providers can lie inside each other. A lookup starts at the nearest one, so a part of the application can override what the application declares. The same module or entity twice in one provider is an error.

The screens need `SdServicesProvider` for messages and questions, and `SdPermissionProvider` unless `permission` is `false`.

## Permissions

Codes are `<MODULE>_<ENTITY>_C_GENERIC_<ACTION>` in upper case. `ACTION` is `LIST`, `DETAIL`, `CREATE`, `UPDATE`, `DELETE`, `IMPORT` or `CONFIGURATION`. Names such as `purchaseOrder` or `purchase-order` become `PURCHASE_ORDER`. The codes are asked from the source without a `key`. A form lies over the list, so it needs `LIST` too.

## Adapter

| Member | Description |
| --- | --- |
| `module` | Name of the backend. |
| `schema(entity)` | The schema as the backend describes it. Only `general` is required. |
| `query(entity, request)` | One page of the list. `request` is the `PagingReq` of `SdTable`. |
| `detail`, `create`, `update`, `delete` | One record. |
| `search?(entity, request)` | Search for relation fields. Without it, `query` is asked with `CONTAIN` and `IN` filters. |
| `schemaStore?` | `{ get(entity), set(entity, schema) }` for the configurations of administrators. Without it they stay in the `localStorage` of one browser. |
| `display?({ schema, action })` | `'page'` or `'side-drawer'` for each form. |

`entity` and `id` are plain text: encode them in an address. The message of an error reaches the user, so throw one that is safe and helps.

## Schema

`general.properties` is the only source of field data. `list`, `import` and the forms refer to properties by `key`. Titles are always plain text. Those of `detail` and `update` can contain `${key}`.

| `dataType` | Column | Field |
| --- | --- | --- |
| `string` | text | text, with `format` `email`, `phone`, `url` or `password`; chips with `multiple` |
| `text` | text | several lines |
| `number` | number | number, with `format` `integer`, `decimal`, `currency` or `percent` |
| `boolean` | yes or no | checkbox |
| `date`, `datetime`, `time` | the same | date, date and time, or time |
| `enum` | badge from `color` and `icon` | select |
| `relation` | name of the record | select that searches in the other entity |
| `json` | none, or short JSON when it is configured | JSON |
| `file` | none, or the names when it is configured | upload |

`insertable` and `updatable` are true unless they say otherwise. A `system` property is shown and never sent. A form without a layout of its own gets one from the properties; create and update use the layout of `detail` first.

`validateSdGenericSchema(stored, base)` checks a configuration against the schema of the backend and returns `{ code, severity, path, message }[]`. It never throws.

## Entities

```tsx
const entities: SdGenericEntityConfiguration[] = [
  {
    module: 'tms',
    entity: 'order',
    schema: (base) => ({ ...base, list: { ...base.list, pageSize: 50 } }),
    display: ({ schema }) => (schema.general.properties.length < 10 ? 'side-drawer' : 'page'),
    hooks: { beforeSave: ({ data }) => ({ ...data, channel: 'portal' }) },
    rowCommands: [
      {
        id: 'approve',
        label: 'Approve',
        icon: 'check',
        permission: 'TMS_ORDER_APPROVE',
        visible: ({ row }) => row?.['status'] === 'NEW',
        run: ({ row, reload }) => approve(row!).then(reload),
      },
    ],
    hiddenDefaults: ['import'],
  },
];
```

`listActions`, `rowCommands`, `bulkActions` and `detailActions` add buttons. They get `{ schema, row?, rows?, reload }`. `hiddenDefaults` hides `create`, `import`, `export`, `detail`, `update` or `delete`, and closes their screens. `search` is a search of this entity only.

## Configuration

A schema is built in three steps: `adapter.schema`, then `schema` of the entity, then the stored configuration.

- `key`, `dataType`, `multiple`, `system`, the values of options and the entity of a relation always come from the backend. A stored configuration can close `insertable` and `updatable`, and never open them.
- Properties that the backend removed are left out, and new ones are added at the end, hidden in the list.
- A stored configuration that is broken is ignored with a warning in the console. Users with `CONFIGURATION` see a notice with a button to the configuration.
- `list.externalFilters`, the filters above the table, come only from code. A stored configuration never has them.
- Saving refuses every problem and names each one with its path.

The screen has the tabs General, List, Form and Import. It is loaded when it is opened, because it contains the form builder.

## Import

The template has the configured columns, or every property that can be created except `json` and `file`. A cell of an `enum` takes the value or the label, one of a `relation` is looked up in `matchField`. With `upsertKey`, rows with a known key change that record and the others create one. A value that fits several records is an error of the row. At most five requests run at once. Each failed row shows its reason.

## Contract

Source: [Angular generic module](https://github.com/sdcorejs/sdcorejs-angular/tree/085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144/versions/v19/projects/sdcorejs-angular/modules/generic) at `085d4788d`.

| Angular | React |
| --- | --- |
| `provideSdGeneric({ adapters, permission })` | `<SdGenericProvider configuration={{ adapters, permission }}>` |
| `provideSdGenericEntity(entity)` | `entities` of `SdGenericProvider` |
| `sdGenericRoutes()` | `<SdGenericRoutes basePath>` |
| `validateSdGenericSchema`, all models | the same names |

Differences:

- Adapters are objects. There is no dependency injection that could create a class.
- A screen without permission shows `forbidden` at its address. Angular cancels the navigation and stays where it was.
- The permissions are loaded when they are missing, with a loading state meanwhile.
- Save uploads the files that were picked. Angular never sends them.
- After a page form closes, the heading of the list gets the focus only when nothing else has it.

Known limits: no history of changes, a relation to many records is a select with several values, and the forms use only the relation catalog of the module, not a form configuration of the application.
