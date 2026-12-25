// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/components/form-builder/state/builder-html), MIT.

/** Text of a user, such as a label, for a message that shows as HTML. A question of the confirm service does. */
export const escapeHtml = (value: string): string =>
  value.replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] as string,
  );
