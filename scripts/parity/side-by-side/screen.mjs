// What a scenario reads from the page, in a form that both libraries share.

/** The words that can be seen, without the names of icons, which Angular writes as text, and without `left`. */
export const seen = (page, root = '#stage', left = []) =>
  page.locator(root).evaluate((root, left) => {
    const words = [];
    const icons = [
      'mat-icon, .material-icons, .material-icons-outlined, [class*=material-symbols]',
      ...left,
    ].join();
    function read(element) {
      const { display, visibility, clip, clipPath, overflow, width } = getComputedStyle(element);
      if (display === 'none' || element.matches(icons)) return;
      if (clipPath === 'inset(50%)' || clip === 'rect(0px, 0px, 0px, 0px)') return;
      if (overflow === 'hidden' && width === '0px') return;
      // React writes "3/10" in three pieces.
      let beside = false;
      for (const node of element.childNodes)
        if (node.nodeType === 1) {
          read(node);
          beside = false;
        } else if (node.nodeType === 3 && visibility === 'visible') {
          words.push(beside ? words.pop() + node.data : node.data);
          beside = true;
        }
    }
    read(root);
    return words.join(' ').replace(/\s+/g, ' ').trim();
  }, left);
/**
 * What the fields show as their value. Angular writes it in the input, or in the box of a select. Ant Design writes it
 * beside an input.
 */
export const shown = (page, root = '#stage') =>
  page.locator(root).evaluate((root) => {
    const words = (one) => {
      const copy = one.cloneNode(true);
      for (const icon of copy.querySelectorAll('mat-icon')) icon.remove();
      return copy.textContent.replace(/\s+/g, ' ').trim();
    };
    const seen = (one) =>
      !one.closest('[aria-hidden=true]') &&
      one.getBoundingClientRect().width > 0 &&
      getComputedStyle(one).visibility === 'visible';
    return [...root.querySelectorAll('input, textarea, mat-select')]
      .filter((one) => one.type !== 'checkbox' && one.type !== 'radio' && one.type !== 'hidden')
      .map((one) => {
        if (one.localName === 'mat-select') {
          const value = one.querySelector('.mat-mdc-select-value-text');
          return value ? words(value) : '';
        }
        // The autocomplete of Angular shows what is chosen as its placeholder.
        if (one.closest('sd-autocomplete') && one.dataset.empty === 'false')
          return one.value || one.placeholder;
        const box = one.closest('.ant-select');
        if (!box || one.value) return one.value;
        const items = [...box.querySelectorAll('.ant-select-selection-item-content')].filter(seen);
        if (items.length) return items.map(words).join(', ');
        const value = box.querySelector('.ant-select-content-has-value');
        return value ? words(value) : '';
      });
  });
/** Where a field writes its value and its placeholder, and the mark of a required one, which the role tells too. */
export const written = [
  'textarea',
  '[role=listbox]',
  '.ant-select-content',
  '.mat-mdc-select-value',
  '.sd-tree-select__chips',
  '.sd-operator',
  '.mat-mdc-form-field-required-marker',
  '.sd-label__required',
];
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
          text: (root, left) => seen(tools.page, root, left),
          shown: (root) => shown(tools.page, root),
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
const tones = {
  oá: 'óa',
  oà: 'òa',
  oả: 'ỏa',
  oã: 'õa',
  oạ: 'ọa',
  oẻ: 'ỏe',
  oẹ: 'ọe',
  uý: 'úy',
  uỳ: 'ùy',
  uỷ: 'ủy',
  uỵ: 'ụy',
};
/** Angular writes both "Huỷ" and "Hủy", also in one screen. React writes the second one everywhere. */
export const oneSpelling = (text) =>
  text?.replace(/(?<!q)(oá|oà|oả|oã|oạ|oẻ|oẹ|uý|uỳ|uỷ|uỵ)(?!\p{L})/gu, (part) => tones[part]);
