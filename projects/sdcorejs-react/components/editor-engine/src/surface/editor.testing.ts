/** What ProseMirror asks of a browser and the one of the tests does not have. */
export function fillBrowser() {
  const empty = () => new DOMRect();
  const list = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect ??= empty;
  Range.prototype.getClientRects ??= list;
  document.elementFromPoint ??= () => null;
}
