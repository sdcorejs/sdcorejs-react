# SdOrgChart

Show who reports to whom, or any other tree of cards, from the top down.

```tsx
import { SdOrgChart, type SdOrgChartItem } from '@sdcorejs/react/components/org-chart';

const items: SdOrgChartItem[] = [
  {
    id: 'ceo',
    title: 'Lan Pham',
    description: 'Director',
    image: '/people/lan.jpg',
    children: [
      { id: 'cto', title: 'Minh Tran', description: 'Technology' },
      { id: 'cfo', title: 'Ha Nguyen', description: 'Finance', expanded: false, children: [{ id: 'tax', title: 'Tax' }] },
    ],
  },
];

<SdOrgChart items={items} ariaLabel="Our company" onToggle={({ item, expanded }) => track(item.id, expanded)} />;
```

A card with children has a button below it that opens and closes them. `expanded: false` closes a card at first. What the user does wins and follows the `id`, also when the data changes.

A wide chart scrolls sideways inside its own box and starts in the middle, where the root is. Opening or closing keeps the pressed button in place.

`color` takes any CSS color. The card uses a pale shade of it, or a dark one in the dark theme, so the text stays readable.

## Props

| Prop | Default | Meaning |
| --- | --- | --- |
| `items` | – | The roots, each with `children`. |
| `itemTemplate(context)` | – | Takes the place of the content of every card. |
| `collapsible` | `true` | `false` leaves out the buttons and shows everything. |
| `onToggle({ item, expanded })` | – | The user opened or closed a card. |
| `ariaLabel` | – | Name of the chart. |
| `autoId` | – | `data-autoid="components-org-chart-<autoId>-…"` on each part. |
| `option` | – | The same settings in one object. It wins over the props. |

`itemTemplate` gets `item`, `depth`, `parent`, `expanded`, `hasChildren`, `isLeaf` and `toggle()`.

## Contract

Source [Angular v19 org chart](https://github.com/sdcorejs/sdcorejs-angular/tree/085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144/versions/v19/projects/sdcorejs-angular/components/org-chart).

| Angular | React |
| --- | --- |
| `items`, `option`, `collapsible`, `autoId` | Same names. |
| `itemTemplate`, `sdOrgChartItemDef` | `itemTemplate`, a function that returns the content. |
| `onToggle` of the option | Same name, also as a prop. |
| `$implicit` of the context | `item` |
| `role="tree"` without the keys of a tree | Nested lists. Every button is a tab stop. |
| The names of the buttons are English. | In the language of the user, with the title of the card. |
| – | `ariaLabel` |

## Status

The [component tests](src/org-chart.component.spec.tsx) and the [browser checks](../../../../e2e/planning.spec.ts) cover the behavior. The [same steps](../../../../scripts/parity/README.md#compare-side-by-side) gave the same result in Angular, apart from the [known differences](../../../../docs/parity/known-differences.md#planning). Firefox, Safari, phones and screen readers have not been tested.
