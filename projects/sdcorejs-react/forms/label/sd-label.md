# SdLabel

Compared with [Angular v19 forms/label](https://github.com/sdcorejs/sdcorejs-angular/tree/81176b46ae4ce4642163adc8b62b9a67483c4be8/versions/v19/projects/sdcorejs-angular/forms/label) at 81176b46. The forms barrel re-exports this standalone label. It owns no model, field registration or change event.

| Angular contract | React behavior |
| --- | --- |
| label.component.ts and label.component.html | Suppress all output for a falsy label. Keep text, optional help and optional description in order. |
| required setter | A bare prop, true or an empty string displays the mark. False, null and undefined leave it out. Apply required separately to the target control. |
| for and labelId | Use a native label with htmlFor when for is set. Otherwise expose a text span with labelId for aria-labelledby. Normalize empty IDs to absent. Both linked branches hide the nested star from the accessible name. |
| Legacy markup | With neither ID, render the optional star beside the label and helper. |
| MatTooltip below / info | Use a localized keyboard-focusable information button with an Ant Design bottom tooltip. Escape dismisses help. |
| assets/scss/core/form.scss and label-placement.spec.ts | Labels sit above the control with an 8 px gap. They use the same font, weight and text color inside forms and in standalone examples. Helpers on built-in editors remain described-by hints and validation errors take their place. |

## Usage

```tsx
import { SdLabel } from '@sdcorejs/react/forms/label';

export function Contact() {
  return <>
    <SdLabel for="contact-email" label="Email" required
      description="Use your work address" helperText="For delivery updates" />
    <input type="email" id="contact-email" required />
  </>;
}
```

Provide a unique ID for each input. For a widget that cannot use a native label, set labelId on SdLabel and use the same string for aria-labelledby on the widget. Use the label prop on built-in editors. Labels stay above the control by default, including when legacy placement flags are supplied. Avoid adding a second label. The help button uses the provider language. Callers supply their own label, description and helper translations. Visit `/#label` to try the associations and the required toggle.

## Comparison evidence

The isolated reference check used the v19 class and inline copy of its HTML from the pinned Git objects, Angular TestBed 19.2.21, Material 19.2.19 with animations disabled, and React server markup from the compiled React entry point. The icon was represented by an inert sd-icon element to isolate label behavior. The React workspace has no Angular dependency. This comparison covers the label contract, excluding icon renderer internals and pixel-level tooltip layout.

The following input matrix produced 900 combinations. The field target and label ID each varied independently.

| Input | Values |
| --- | --- |
| label | null, undefined, empty string, Họ và tên, text containing angle brackets and ampersand |
| description | null, Mô tả |
| helperText | undefined, Giải thích |
| required | true, false, empty string, null, undefined |
| for | null, empty string, input |
| labelId | null, empty string, name |

For each render, compare empty state, normalized label text and element type, ID, target, star presence and position, aria-hidden, description, help presence and the Material tooltip message against the requested text. All 900 results matched. The actual React tooltip content is asserted in the [component tests](src/label.component.spec.tsx) and the [Chromium scenario](../../../../e2e/showcase.spec.ts). The tests also check focus on star click, keyboard help, Escape dismissal, toggling the required state and use with top labels. The Ant Design tooltip mounts inside the label row to stay in the same landmark.
