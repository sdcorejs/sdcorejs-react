// What a scenario can use.
import { oneSpelling } from './screen.mjs';

/** Run a scenario inside the page. It is sent as text, so it can only use its own code and `tools`. */
export const inPage = async ([source, name]) => {
  const steps = [];
  const plain = (value, above = []) => {
    if (value === undefined) return 'undefined';
    if (typeof value === 'number' && !Number.isFinite(value)) return String(value);
    if (typeof value === 'bigint' || typeof value === 'symbol') return String(value);
    if (value instanceof RegExp || value instanceof URL) return String(value);
    if (ArrayBuffer.isView(value)) return [value.constructor.name, ...value];
    if (above.includes(value)) return 'circle';
    const inner = (item) => plain(item, [...above, value]);
    if (value instanceof Blob) return `Blob ${value.type} ${value.size}`;
    if (value instanceof ArrayBuffer) return `ArrayBuffer ${value.byteLength}`;
    if (value instanceof Date) return 'Date ' + value.getTime();
    if (value instanceof Map) return ['Map', ...[...value].map(inner)];
    if (value instanceof Set) return ['Set', ...[...value].map(inner)];
    if (typeof value === 'function') return 'function';
    if (Array.isArray(value)) return Array.from(value, inner);
    if (value && typeof value === 'object')
      return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, inner(item)]));
    return value;
  };
  const { sd, paritySetup } = window;
  const labels = new Map();
  /** The plain state of a task. The time differs between two runs. */
  sd.taskView = (view) => {
    // React has one snapshot of the view. Angular has one signal for each part of it.
    if (view.value) view = { ...view.value, destroyed: view.destroyed };
    const keys = ['connection', 'error', 'subscriberCount', 'canCancel', 'canRetry', 'destroyed'];
    const { updatedAt, error, ...state } = sd.read(view.state);
    return {
      ...Object.fromEntries(keys.map((key) => [key, sd.read(view[key]) ?? null])),
      error: String(sd.read(view.error)),
      state: { ...state, error: String(error), updatedAt: typeof updatedAt },
    };
  };
  const tools = {
    sd,
    setup: paritySetup,
    plain,
    /** The visible text of every match, without the names of icons. */
    text: (selector) =>
      [...document.querySelectorAll(selector)]
        .map((node) => {
          const copy = node.cloneNode(true);
          for (const icon of copy.querySelectorAll('mat-icon, .material-icons-outlined, svg')) icon.remove();
          const walker = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
          const parts = [];
          while (walker.nextNode()) parts.push(walker.currentNode.data.replace(/^\s*[×-]/, ''));
          return parts.join(' ').replace(/\s+/g, ' ').replace(/ :/g, ':').trim();
        })
        .filter(Boolean),
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    url: (query = {}) => `/api/${name}?${new URLSearchParams(query)}`.replace(/\?$/, ''),
    log: async () => (await fetch(`/log/${name}`)).json(),
    step: async (label, value) => {
      const count = (labels.get(label) ?? 0) + 1;
      labels.set(label, count);
      steps.push([
        count > 1 ? `${label} (${count})` : label,
        JSON.stringify(plain(await value))?.replaceAll(location.origin, 'ORIGIN'),
      ]);
    },
    settle: (promise) =>
      Promise.resolve(promise).then(
        (value) => ['value', value],
        (error) => [
          'failed',
          sd.failure(error) ?? {
            name: error?.name,
            message: error?.name === 'TimeoutError' ? undefined : error?.message,
          },
        ],
      ),
  };
  try {
    await new Function('tools', `return ({ ${source} })[${JSON.stringify(name)}](tools)`)(tools);
  } catch (error) {
    steps.push(['stopped', String(error?.stack).slice(0, 400)]);
  }
  return steps;
};

/** The same text on both sides, whatever the order of attributes or the names of icons. */
const bare = (tree) =>
  tree.replace(
    /\b(close|check|edit|remove|fullscreen_exit|open_in_full|expand_more|expand_less|chevron_right|more_horiz|error|content_copy)\b ?/g,
    '',
  );

/** Run a scenario with Playwright. */
export async function drive(page, scenario) {
  page.setDefaultTimeout(4000);
  page.setDefaultNavigationTimeout(20_000);
  const steps = [];
  const labels = new Map();
  const send = async (method, name, props = {}, data = {}) => {
    const source = typeof props === 'function' ? `(${props})(data)` : 'props';
    await page.evaluate(
      ([method, name, source, props, data]) => {
        data.angular = !!document.querySelector('[ng-version]');
        const value = new Function('props', 'data', 'return ' + source)(props, data);
        if (method === 'show') window.sd.show(name, value);
        else window.sd.patch(value);
      },
      [method, name, source, typeof props === 'function' ? null : props, data],
    );
    await page.waitForTimeout(60);
  };
  const tools = {
    page,
    wait: (ms) => page.waitForTimeout(ms),
    step: async (label, value) => {
      const count = (labels.get(label) ?? 0) + 1;
      labels.set(label, count);
      steps.push([count > 1 ? `${label} (${count})` : label, oneSpelling(JSON.stringify(await value))]);
    },
    /** Mount a demo. `props` can be a function of `data` that runs in the page. */
    show: async (name, props, data) => {
      await send('show', 'nothing');
      await page.evaluate(() => void (window.sd.events.length = 0));
      await send('show', name, props, data);
    },
    patch: (props, data) => send('patch', undefined, props, data),
    call: async (method, ...args) => {
      await page.evaluate(([method, args]) => window.sd.ref()[method](...args), [method, args]);
      await page.waitForTimeout(30);
    },
    /** The events since the last call. */
    events: () => page.evaluate(() => window.sd.events.splice(0)),
    /** The page as a screen reader sees it. */
    aria: async (selector = '#stage') => {
      const found = page.locator(selector);
      return (await found.count()) ? bare(await found.first().ariaSnapshot()) : 'nothing';
    },
    text: async (selector = '#stage') =>
      bare(await page.locator(selector).first().innerText())
        .replace(/\s+/g, ' ')
        .trim(),
    focus: () =>
      page.evaluate(() => {
        const node = document.activeElement;
        if (!node || node === document.body) return 'nothing';
        const labels = node.getAttribute('aria-labelledby')?.split(' ') ?? [];
        const name =
          node.getAttribute('aria-label') ??
          (labels.map((id) => document.getElementById(id)?.textContent.trim()).join(' ') ||
            node.labels?.[0]?.textContent ||
            node.textContent);
        return [
          node.getAttribute('role') ?? node.localName,
          name
            .replace(/\s+/g, ' ')
            .replace(/ \*\s*$/, '')
            .trim(),
        ].join(' ');
      }),
    /** Ask a question. Returns a function that reads the answer. */
    ask: (method, ...args) => {
      let answer = 'waiting';
      page
        .evaluate(
          ([method, args]) =>
            window.sd.confirm[method](...args).then(
              (value) => ['yes', value ?? null],
              (reason) => ['no', String(reason)],
            ),
          [method, args],
        )
        .then(
          (value) => (answer = value),
          // The scenario can end while the question is still open.
          () => {},
        );
      return async () => answer;
    },
  };
  try {
    await scenario(tools);
  } catch (error) {
    // Not a difference between the two sides. The scenario itself must be repaired.
    page.problems.push('stopped after "' + (steps.at(-1)?.[0] ?? 'nothing') + '": ' + error?.message);
  }
  return steps;
}
