# Customer and product workflows

Run `npm run dev`, then use `/#customers` for a modal and `/#products` for a drawer. Both examples import the public package. See [the fixture source](../../showcase/src/records.tsx) and [the browser checks](../../e2e/showcase.spec.ts). The local list resets when the route unmounts. No API, account, customer data or storage credentials are needed.

| Scenario | Reproduction and expected result |
| --- | --- |
| Search and filter | Search with or without Vietnamese accents. Filter active records. A query with no matches offers a reset. List reload errors expose retry. |
| Read access | Switch on Chỉ xem. The add command is disabled and names become text. The switch demonstrates presentation policy only. A production service must authorize every action. |
| Create | Open a new record. Empty fields block saving. A duplicate name or whitespace fails validation. A product needs a nonnegative price. Save creates a local ID and a success announcement. |
| Detail and update | Select a name in the first data column. Edit, then save. The editor dismisses after the local write and the list shows the changed record. |
| Discard | Change a field and press Escape. Continue editing or discard explicitly. The browser unload listener only exists while a dirty form is mounted. |
| Remove | Open an existing record and choose delete. Confirm in the same panel. Cancel leaves the record intact. |
| Selection | Select rows for a summary of matching items. Selection is local to the current result set. |

## Pattern comparison

Compared to [modules/pattern/docs](https://github.com/sdcorejs/sdcorejs-angular/tree/81176b46ae4ce4642163adc8b62b9a67483c4be8/versions/v19/projects/sdcorejs-angular/modules/pattern/docs). List and detail use an interactive first column with a plain text fallback. Form actions sit above the fields. The modal offers cancel. The drawer offers the close icon, Escape and backdrop dismissal. Page data errors, empty results, saving and validation have separate states.

The demo uses a local editing surface in place of routed Angular detail pages. Use an application router blocker for in-app navigation before implementing a persistent draft. Route guards, authorization services, relations, entity selection, split views, step-based flows, record 360 and the pattern package API remain open. No baseline for that package is implied.
