# Development checkpoint · P07-PATTERNS

[Execution, evidence and recovery](../../../.sdcorejs/docs/react/2026-12-25-p07-patterns.md)

**Angular commit ported: `085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144`.** Each ported file says so in its header. To port later Angular changes, diff `085d4788d..HEAD` in the Angular repository over `modules/pattern`.

This is batch 7, the last one of the [plan for the remaining port](../../../.sdcorejs/plans/react/2026-12-22-remaining-port.md). It closes P07-005 to P07-015 and P07-041.

| Pattern | Screen | Rules (Vietnamese) |
| --- | --- | --- |
| Detail | `product/:id/detail`, `order/:id/detail` | [detail.md](../../../projects/sdcorejs-react/modules/pattern/docs/detail.md) |
| Drawer | `customer`, `category` | [drawer.md](../../../projects/sdcorejs-react/modules/pattern/docs/drawer.md) |
| Flow | `import`, `partner/create` | [flow.md](../../../projects/sdcorejs-react/modules/pattern/docs/flow.md) |
| Form | `product/create`, `order/create`, `settings` | [form.md](../../../projects/sdcorejs-react/modules/pattern/docs/form.md) |
| Header actions | every page | [header-actions.md](../../../projects/sdcorejs-react/modules/pattern/docs/header-actions.md) |
| List | `product`, `order`, `customer`, `category` | [list.md](../../../projects/sdcorejs-react/modules/pattern/docs/list.md) |
| Record 360 | `customer/:id/360`, `customer/:id/sheet` | [record-360.md](../../../projects/sdcorejs-react/modules/pattern/docs/record-360.md) |
| Relation | `order/create` | [relation.md](../../../projects/sdcorejs-react/modules/pattern/docs/relation.md) |
| Select | `order/create`, `category` | [select.md](../../../projects/sdcorejs-react/modules/pattern/docs/select.md) |
| Split | `approval` | [split.md](../../../projects/sdcorejs-react/modules/pattern/docs/split.md) |
| States | every screen | [states.md](../../../projects/sdcorejs-react/modules/pattern/docs/states.md) |

The [guide of the module](../../../projects/sdcorejs-react/modules/pattern/sd-pattern.md) says how an application mounts the screens. `npm run pattern:docs` writes the code blocks of the documents and the code behind "Xem source" from the running screens. A test fails when they no longer match.

The batch belongs to 1.0.0, which the owner releases after the whole roadmap is done.

Next action — the last check over the whole roadmap: P07-004, the symbols that are still planned or partial.
