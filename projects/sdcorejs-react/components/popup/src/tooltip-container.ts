/**
 * Keep a tooltip in the page region of its trigger, and above any popup that holds it.
 * A container closer to the trigger could clip the text.
 */
export function tooltipContainer(trigger: HTMLElement): HTMLElement {
  return trigger.closest<HTMLElement>('[popover], .sd-core') ?? trigger.ownerDocument.body;
}
