import type { MouseEvent } from 'react';

/**
 * Keeps the focus while the label of the focused field is pressed. Otherwise the field counts as left and its
 * error can move the label away from the pointer, which loses the click.
 */
export function keepFocusOnLabelPress(event: MouseEvent<HTMLElement>) {
  const { currentTarget, target } = event;
  if (
    target instanceof Element &&
    !(target instanceof HTMLInputElement) &&
    target.closest('label') &&
    currentTarget.contains(document.activeElement)
  )
    event.preventDefault();
}
