// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/utils/focus-first-invalid), MIT.
/** Focuses the first field inside `host` that reports an error, in document order, and scrolls it into view. */
export function focusFirstInvalid(host: HTMLElement | null): boolean {
  const field = [...(host?.querySelectorAll<HTMLElement>('[aria-invalid="true"]') ?? [])]
    .map((element) =>
      element.matches('input, textarea, button, [tabindex]')
        ? element
        : element.querySelector<HTMLElement>('input, textarea, button, [tabindex]'),
    )
    .find((element) => element !== null);
  if (!field) return false;
  field.scrollIntoView?.({ block: 'center' });
  field.focus({ preventScroll: true });
  return true;
}
