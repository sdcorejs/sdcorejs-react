# SdOperator

Compared with Angular v19 [components/operator](https://github.com/sdcorejs/sdcorejs-angular/tree/81176b46ae4ce4642163adc8b62b9a67483c4be8/versions/v19/projects/sdcorejs-angular/components/operator) and forms/input at the same SHA. See operator.component, operator-items, operator-chip, the template, styles, handoff specs and input selection handler. Status is partial.

| Angular behavior | React mapping and check |
| --- | --- |
| model, operators and modelChange | Controlled Operator from @sdcorejs/utils/models. Resolve only known values from OPERATORS, in caller order. Group families for lists longer than four. |
| size, active, autoId and showCode | Default md. The trigger names the current condition. Use xs for the glyph alone, showCode for internal operator names, active for the primary tint. Use the wrapper automation ID. |
| readonly and disabled | A read-only glyph is named and outside the tab order. Disabled takes precedence and blocks the menu. |
| open() and select(value) | The public ref also exposes focus(). Keyboard activation, wrapping, Escape, native focus and popover placement use the SD action menu. |
| forms/input prefix | Multiple operators display a chip. A single operator is synchronized without a menu. Selecting NULL or NOT_NULL clears a nonempty model, locks the editor and keeps the menu usable. Regular choices return focus to the input. Parent-driven changes remain silent. |

```tsx
import { useState } from 'react'
import type { Operator } from '@sdcorejs/utils/models'
import { SdOperator } from '@sdcorejs/react/components/operator'

export function Condition() {
  const [op, change] = useState<Operator>()
  return <SdOperator operators={['CONTAIN', 'EQUAL', 'NULL']} model={op} onModelChange={change} />
}
```

## SdOperatorGroup

Shows every operator at once, as chips with an icon and a name. Use it where a menu would hide the choice, such as the filter sheet of a phone. `SdTable` uses it in the [filters of phone cards](../table/sd-table.md#phone-cards).

```tsx
import { SdOperatorGroup } from '@sdcorejs/react/components/operator';

<SdOperatorGroup label="Điều kiện" operators={['CONTAIN', 'EQUAL', 'NULL']} model={op} onModelChange={change} />;
```

| Prop | Meaning |
| --- | --- |
| `operators` | The choices, in your order. Unknown names are left out. |
| `model`, `onModelChange` | The chosen operator. A press on it does not report it again. |
| `label` | Above the chips, and the name of the group. Without it only a screen reader hears a name. |
| `disabled` | Locks every choice |
| `readonly` | Shows only the current operator |
| `autoId` | `data-autoid` of the group. Each chip adds its operator, as in `code-EQUAL`. |

A single operator is a chip to read. Without operators there is nothing.

It is a radio group: Tab goes to the chosen chip, and the arrow keys choose another one. Ported from Angular `f10b97102`.

## Differences

The private Angular ɵ helpers stay internal. The trigger uses the SD button primitive. Menu offsets, hover treatment, exact Material geometry and auto-ID placement differ. An external disabled or read-only state guards both the field and the chip. Number, date and selection integrations need independent handler tests.
