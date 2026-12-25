# SdStepper

Lead people through the steps of one process. Declare each step with `SdStep` as a direct child.

```tsx
import { SdStep, SdStepper, type SdStepperRef } from '@sdcorejs/react/components/stepper';

const stepper = useRef<SdStepperRef>(null);
const customer = useSdForm();

<SdStepper ref={stepper} linear aria-label="New order">
  <SdStep label="Customer" stepControl={customer}>…</SdStep>
  <SdStep label="Gift" optional>…</SdStep>
  <SdStep label="Payment" state={declined ? 'error' : undefined} errorMessage="Card declined">…</SdStep>
</SdStepper>;
<SdButton title="Continue" onClick={() => stepper.current?.next()} />;
```

With `linear` a step opens only when each step before it is visited and valid, or optional. `stepControl` takes any object with `invalid` and an optional `pending`. A step with `editable={false}` cannot be reopened.

`next()`, `previous()` and `goTo(index)` follow these rules. A controlled `selectedIndex` does not. `reset()` returns to the first step and forgets the visited ones. It does not clear your form.

Visited bodies stay mounted, so a draft survives going back. Set `eager` to mount every body at once, so that a form over several steps can check all its fields. On a narrow screen the horizontal list scrolls and keeps the current step visible.

## Contract

Source [Angular v19 stepper](https://github.com/sdcorejs/sdcorejs-angular/tree/085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144/versions/v19/projects/sdcorejs-angular/components/stepper).

| Angular | React |
| --- | --- |
| `[(selectedIndex)]`, `(selectionChange)` | `selectedIndex`, `onSelectedIndexChange` and `onSelectionChange({ selectedIndex, previouslySelectedIndex })` |
| `linear`, `orientation`, `labelPosition`, `headerPosition`, `color`, `autoId` | Same names. |
| `next()`, `previous()`, `reset()`, `goTo()` | Same methods on the ref. |
| `SdStep` with `label`, `icon`, `optional`, `editable`, `state`, `errorMessage`, `(selectChange)` | Same names, with `onSelectChange`. |
| `stepControl` as an `AbstractControl` | An object with `invalid` and `pending`, such as the result of `useSdForm`. |
| Reset of the Angular controls in `reset()` | The owner resets its form. |
| – | `eager` |
| `animationDuration`, `disableRipple` | Not ported. They configure Angular Material. |

The label position applies to the horizontal layout. A vertical stepper is a list of buttons that open their own region, in place of the tab roles.

## Status

Partial. The Material animation and ripple settings are missing. The [component tests](src/stepper.component.spec.tsx) and the [browser checks](../../../../e2e/structure.spec.ts) cover the behavior. The [same steps](../../../../scripts/parity/README.md#compare-side-by-side) gave the same result in Angular, apart from the [known differences](../../../../docs/parity/known-differences.md#found-side-by-side). Firefox, Safari, phones and screen readers have not been tested.
