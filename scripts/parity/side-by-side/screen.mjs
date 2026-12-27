// What a scenario reads from the page, in a form that both libraries share.

/** The words that can be seen, without the names of icons, which Angular writes as text. */
export const seen = (page, root = '#stage') =>
  page.locator(root).evaluate((root) => {
    const words = [];
    const icons = 'mat-icon, .material-icons, .material-icons-outlined, [class*=material-symbols]';
    function read(element) {
      const { display, visibility, clip, clipPath } = getComputedStyle(element);
      if (display === 'none' || element.matches(icons)) return;
      if (clipPath === 'inset(50%)' || clip === 'rect(0px, 0px, 0px, 0px)') return;
      for (const node of element.childNodes)
        if (node.nodeType === 1) read(node);
        else if (node.nodeType === 3 && visibility === 'visible') words.push(node.data);
    }
    read(root);
    return words.join(' ').replace(/\s+/g, ' ').trim();
  });
const NAMED =
  /^(button|link|heading|article|option|checkbox|searchbox|textbox|combobox|radio|tab|menuitem|spinbutton|slider|gridcell|columnheader|rowheader|cell|img|region|group|toolbar|alert|status|grid|listbox|dialog|alertdialog)(?: "((?:[^"\\]|\\.)*)")?((?: \[[^\]]+\])*)/;
/** What a screen reader finds: role, name and state, without the lists and groups around it. */
export const named = async (page, root = '#stage') =>
  (await page.locator(root).ariaSnapshot())
    .split('\n')
    .map((line) => NAMED.exec(line.trim().replace(/^- '?/, '')))
    .filter(Boolean)
    .map(([, role, name = '', state]) => (role + ' ' + name + state).trim())
    // A group without a name says nothing.
    .filter((line) => !['group', 'region', 'status', 'img'].includes(line));
export const focused = async (page) => {
  const element = page.locator(':focus');
  return (await element.count()) ? (await named(page, ':focus'))[0] : null;
};
/** The same for two objects with their fields in another order. */
export const sorted = (value) => {
  if (Array.isArray(value)) return value.map(sorted);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.keys(value)
      .sort()
      .map((key) => [key, sorted(value[key])]),
  );
};
/** Gives every scenario of a file these tools. */
export const withScreen = (steps) =>
  Object.fromEntries(
    Object.entries(steps).map(([name, run]) => [
      name,
      (tools) =>
        run({
          ...tools,
          text: (root) => seen(tools.page, root),
          aria: (root) => named(tools.page, root),
          focus: () => focused(tools.page),
          events: async () => sorted(await tools.events()),
        }),
    ]),
  );
/** For `result.accept`: compares the values themselves, and only when both sides have reached the step. */
export const both = (check) => (step, angular, react) =>
  angular !== undefined && react !== undefined && check(JSON.parse(angular), JSON.parse(react), step);
export const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
