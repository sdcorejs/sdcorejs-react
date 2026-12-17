// Services that work on the page: loading, messages, window size, errors and interceptors.

export const scenarios = {
  async loading({ sd, step, settle, sleep }) {
    const { loading } = sd;
    document.body.insertAdjacentHTML(
      'beforeend',
      '<section id="a" aria-busy="false">a</section><section class="b">b</section><section class="b">c</section>',
    );
    const overlays = () =>
      [...document.querySelectorAll('[class*=loading]')].map(
        ({ parentElement: host }) => host.id || host.className || host.localName,
      );
    const state = () => [
      overlays(),
      ['body', '#a', '.b'].map((selector) => document.querySelector(selector)?.getAttribute('aria-busy')),
      [undefined, '#a', '.b', '#none'].map((selector) => !!loading.isLoading(selector)),
    ];
    await step('idle', state());
    const first = loading.start('#a');
    const second = loading.start('#a');
    await step('twice', state());
    first.close();
    first.close();
    await step('one closed', [state(), first.closed, second.closed]);
    second.close();
    await step('both closed', state());
    loading.start('.b');
    await step('several elements', state());
    loading.stop('.b');
    await step('stopped', state());
    loading.start();
    await step('page', state());
    loading.stop();
    loading.stop();
    await step('page stopped', state());
    const none = loading.start('#none');
    await step('missing element', [state(), none.closed]);
    none.close();
    await step('bad selector', settle((async () => (loading.start('##'), state()))()));
    const gone = loading.start('#a');
    document.querySelector('#a').remove();
    gone.close();
    await step('element left the page', overlays());
    const run = async () => {
      await sleep(5);
      return state();
    };
    const fail = () => {
      throw new Error('x');
    };
    await step('run', settle(loading.run(run, '.b')));
    await step('run fails', settle(loading.run(fail, '.b')));
    await step('run with a promise', settle(loading.run(Promise.resolve(4), '.b')));
    await step('after run', state());
  },

  async notify({ sd, step, sleep }) {
    const { notify } = sd;
    const list = () =>
      sd
        .read(notify.toasts)
        .map(({ type, title, message, duration, actionLabel, iconShape }) => [
          ...[type, title, message, duration, actionLabel, iconShape],
        ]);
    notify.success('Đã lưu');
    notify.info('Tin', { title: 'Tiêu đề', duration: 0, actionLabel: 'Xem', iconShape: 'circle' });
    await step('at once', list());
    notify.error('Lỗi 1');
    notify.error(['Lỗi 2', 'Lỗi 1']);
    notify.warning('Cảnh báo', { duration: 100 });
    await step('collected', list());
    await sleep(700);
    await step('shown', list());
    notify.clearByType('info');
    await step('without info', list());
    for (let n = 0; n < 7; n++) notify.success('n' + n);
    await step('limit', list());
    notify.error('mất');
    notify.clearAll();
    await sleep(700);
    await step('cleared', list());
    notify.error([]);
    await sleep(700);
    await step('an empty list', list());
    notify.error('');
    await sleep(700);
    await step('an empty error', list());
    notify.clearAll();
    notify.success('');
    await step('an empty success', list());
    notify.clearAll();
    for (const duration of [undefined, 0, -1, 5000, NaN]) notify.success('d', { duration });
    await step('durations', list());
  },

  async notifyScreen({ sd, step, sleep, text }) {
    const { notify } = sd;
    const texts = () => text('toast, .sd-toast');
    const polite = () => text('[aria-live=polite], [role=status]');
    const urgent = () => text('[aria-live=assertive], [role=alert]');
    const button = (part) =>
      [...document.querySelectorAll('toast button, .sd-toast button')].find((node) =>
        node.textContent.includes(part),
      );
    notify.success('Đã lưu');
    await sleep(400);
    await step('success', [texts(), polite(), urgent()]);
    notify.clearAll();
    await sleep(400);
    notify.error(['Một', 'Hai', 'Ba', 'Bốn']);
    await sleep(1000);
    await step('several errors', [texts(), urgent()]);
    button('thêm')?.click();
    await sleep(100);
    await step('opened', texts());
    notify.clearAll();
    await sleep(300);
    let clicks = 0;
    notify.info('Có việc', { actionLabel: 'Xem', onAction: () => clicks++, duration: 0 });
    await sleep(400);
    button('Xem')?.click();
    await sleep(500);
    await step('action', [clicks, texts()]);
    notify.clearAll();
    notify.success('Ngắn', { duration: 400 });
    await sleep(200);
    await step('still here', texts());
    await sleep(900);
    await step('gone', [texts(), sd.read(notify.toasts).length]);
    notify.info('<b>a</b>');
    await sleep(400);
    await step('markup is text', texts());
  },

  async viewport({ sd, step }) {
    const { width, height, currentBreakpoint, isMobile, isTablet, isDesktop } = sd.viewport();
    await step('size', [width, height, currentBreakpoint, isMobile, isTablet, isDesktop]);
  },

  async handler({ sd, step }) {
    const { handler } = sd;
    const log = [];
    console.error = (...values) => log.push(values[0]);
    window.confirm = (text) => (log.push(text), false);
    const errors = {
      'chunk as text': 'Loading chunk 5 failed',
      chunk: new Error('Loading chunk main failed.'),
      module: new TypeError('Failed to fetch dynamically imported module: https://a/x.js'),
      safari: new TypeError('Importing a module script failed.'),
      firefox: new TypeError('error loading dynamically imported module'),
      'source map': new Error('missing source map'),
      rejection: { rejection: new Error('Loading chunk 1') },
      'rejection as text': { rejection: 'Loading chunk 1' },
      other: new Error('other'),
      null: null,
      number: 5,
      object: {},
    };
    for (const [name, error] of Object.entries(errors)) {
      log.length = 0;
      handler.handleError(error);
      await step('error: ' + name, [...log]);
    }
  },

  async interceptors({ sd, step, url, settle, sleep, setup, log, text }) {
    const { api, notify } = sd;
    const texts = () => [...new Set(text('mat-snack-bar-container, .sd-toast'))];
    await step('401', settle(api.get(url({ status: 401, body: '{}', k: 1 }))));
    await step('signed out', setup.signouts);
    await Promise.all([2, 3, 4].map((k) => settle(api.get(url({ status: 401, body: '{}', k })))));
    await step('signed out once', setup.signouts);
    await settle(api.get(url({ k: 5 })));
    await settle(api.get(url({ status: 401, body: '{}', k: 6 })));
    await step('a good answer opens nothing', setup.signouts);
    await sleep(3000);
    await settle(api.get(url({ status: 401, body: '{}', k: 7 })));
    await step('later', setup.signouts);
    await step('503', settle(api.get(url({ status: 503, body: '{}', k: 8 }))));
    await sleep(900);
    await step('maintenance', texts());
    notify.clearAll();
    await sleep(400);
    await settle(api.get('http://127.0.0.1:9/x'));
    await sleep(900);
    await step('blocked', texts());
    await step('requests', (await log()).length);
  },

  async offline({ sd, step, settle, sleep, setup, text }) {
    const { api } = sd;
    const texts = () => [...new Set(text('mat-snack-bar-container, .sd-toast'))];
    setup.offline(true);
    await step('a failed request', settle(api.get('/api/offline?k=1')));
    await sleep(900);
    await step('told once', texts());
    await settle(api.get('/api/offline?k=2'));
    await sleep(3500);
    await step('still offline', texts());
    setup.offline(false);
    await sleep(3600);
    await step('back', texts());
    await step('a request after that', (await settle(api.get('/api/offline?k=3')))[0]);
  },
};

const interceptors = () => {
  let offline = false;
  // Both transports fail as they do without a network.
  const { fetch, XMLHttpRequest } = window;
  window.fetch = (...values) =>
    offline ? Promise.reject(new TypeError('Failed to fetch')) : fetch(...values);
  const { send, open } = XMLHttpRequest.prototype;
  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    return open.call(this, method, offline ? 'http://127.0.0.1:9/' : url, ...rest);
  };
  XMLHttpRequest.prototype.send = function (body) {
    return send.call(this, body);
  };
  window.paritySetup = {
    interceptors: true,
    signouts: 0,
    signout: () => void window.paritySetup.signouts++,
    offline: (value) => void (offline = value),
  };
};

export const setups = { interceptors, offline: interceptors };

export function accept(result) {
  result.accept(
    'notify',
    'The title of a collected message is added on screen, in the language of the page.',
    (step, angular, react) => {
      const bare = (text) => JSON.stringify(JSON.parse(text).map(([type, , ...rest]) => [type, ...rest]));
      return bare(angular) === bare(react);
    },
  );
  result.accept('notify', 'A cleared message does not come back with the next one.', (step) =>
    ['an empty list', 'an empty error'].includes(step),
  );
  const messages = ['maintenance', 'blocked', 'told once', 'still offline', 'back'];
  for (const name of ['interceptors', 'offline'])
    result.accept(name, 'The message is a toast with a title, not a snack bar.', (step, angular, react) => {
      const bare = (text) => text.replace(/ Đóng"/, '"').replace(/"(Cảnh báo|Lỗi|Thành công) /, '"');
      return messages.includes(step) && bare(angular) === bare(react);
    });
}
