// Requests: addresses, bodies, errors, sharing, cancelling, repeating, caching and handlers.

export const scenarios = {
  async apiResponses({ sd, step, url, settle }) {
    const { api } = sd;
    const options = [
      undefined,
      { params: { a: 1, b: 'x y', c: true, d: [1, 2], e: 'á&=+' } },
      { params: { a: null, b: undefined } },
      { params: { a: [] } },
      { headers: { 'X-One': '1', 'X-Many': ['a', 'b'] } },
      { headers: { Accept: 'text/csv' } },
    ];
    for (const [k, option] of options.entries())
      await step(`get ${k} ${JSON.stringify(option)}`, settle(api.get(url({ k }), option)));
    await step('get with query', settle(api.get(url({ ms: 1 }), { params: { z: 2 } })));
    for (const responseType of ['text', 'json', 'blob', 'arraybuffer'])
      await step('type ' + responseType, settle(api.get(url({ body: '{"a":1}' }), { responseType })));
    for (const body of ['', 'null', '0', '""', 'not json', '[]', ')]}\',\n{"a":1}'])
      await step('body ' + body, settle(api.get(url({ body }))));
    await step('204', settle(api.get(url({ status: 204, body: '' }))));
    await step('json as text/plain', settle(api.get(url({ body: '{"a":1}', type: 'text/plain' }))));
  },

  async apiBodies({ sd, step, url, settle }) {
    const { api } = sd;
    const form = new FormData();
    form.append('a', '1');
    const bodies = {
      object: { a: 1, b: undefined, c: null, d: new Date(0), e: [undefined] },
      array: [1, 'a'],
      text: 'plain',
      number: 5,
      zero: 0,
      boolean: false,
      null: null,
      undefined: undefined,
      date: new Date(0),
      form,
      params: new URLSearchParams('a=1&b=x y'),
      blob: new Blob(['x'], { type: 'text/x' }),
      untyped: new Blob(['x']),
      buffer: new Uint8Array([65, 66]).buffer,
      view: new Uint8Array([65, 66]),
      empty: '',
    };
    for (const [name, body] of Object.entries(bodies))
      for (const method of name === 'object' ? ['post', 'put', 'patch'] : ['post'])
        await step(method + ' ' + name, settle(api[method](url(), body)));
    await step(
      'own content type',
      settle(api.post(url(), 'a;b', { headers: { 'Content-Type': 'text/csv' } })),
    );
    await step(
      'form with content type',
      settle(api.post(url(), form, { headers: { 'Content-Type': 'application/json' } })),
    );
    await step('delete', settle(api.delete(url())));
    for (const name of ['a.txt', 'a', '.env', 'a.b.c'])
      await step('upload ' + name, settle(api.uploadFile(url(), new File(['x'], name))));
    await step('upload nothing', settle(api.uploadFile(url(), null)));
  },

  async apiFailures({ sd, step, url, settle }) {
    const { api } = sd;
    for (const status of [400, 401, 403, 404, 409, 422, 500, 503])
      await step('status ' + status, settle(api.get(url({ status, body: '{"message":"Sai"}' }))));
    await step('text error', settle(api.get(url({ status: 400, body: 'Sai', type: 'text/plain' }))));
    await step('empty error', settle(api.get(url({ status: 400, body: '' }))));
    await step(
      'error as blob',
      settle(api.get(url({ status: 400, body: '{"a":1}' }), { responseType: 'blob' })),
    );
    for (const body of [
      { ok: false, message: 'Hết hàng' },
      { ok: false, message: ' ' },
      { ok: false },
      { ok: 0, message: 'a' },
      { ok: true, data: 1 },
      { ok: false, message: 5 },
    ])
      await step('envelope ' + JSON.stringify(body), settle(api.get(url({ body: JSON.stringify(body) }))));
    await step('no server', settle(api.get('http://127.0.0.1:9/x')));
  },

  async apiSharing({ sd, step, url, settle, sleep, log }) {
    const { api } = sd;
    const both = (first, second) => Promise.all([settle(first()), settle(second())]);
    const count = async (name, run) => {
      const before = (await log()).length;
      await run();
      await step(name, (await log()).length - before);
    };
    await count('two reads at once', () =>
      both(
        () => api.get(url({ ms: 30, k: 1 })),
        () => api.get(url({ ms: 30, k: 1 })),
      ),
    );
    await count('a read within the window', () => api.get(url({ ms: 30, k: 1 })));
    await sleep(1100);
    await count('a read after the window', () => api.get(url({ ms: 30, k: 1 })));
    await count('other headers', () =>
      both(
        () => api.get(url({ ms: 30, k: 2 }), { headers: { 'X-A': '1' } }),
        () => api.get(url({ ms: 30, k: 2 }), { headers: { 'X-A': '2' } }),
      ),
    );
    await count('header names in another case', () =>
      both(
        () => api.get(url({ ms: 30, k: 3 }), { headers: { 'X-A': '1' } }),
        () => api.get(url({ ms: 30, k: 3 }), { headers: { 'x-a': '1' } }),
      ),
    );
    await count('params in another order', () =>
      both(
        () => api.get(url({ ms: 30, k: 4 }), { params: { a: 1, b: 2 } }),
        () => api.get(url({ ms: 30, k: 4 }), { params: { b: 2, a: 1 } }),
      ),
    );
    await count('params in the address and in the option', () =>
      both(
        () => api.get(url({ ms: 30, k: 5, a: 1 })),
        () => api.get(url({ ms: 30, k: 5 }), { params: { a: 1 } }),
      ),
    );
    await count('two writes', () =>
      both(
        () => api.post(url({ ms: 30, k: 6 }), { a: 1 }),
        () => api.post(url({ ms: 30, k: 6 }), { a: 1 }),
      ),
    );
    await count('two writes that share', () =>
      both(
        () => api.post(url({ ms: 30, k: 7 }), { a: 1, b: 2 }, { dedupe: true }),
        () => api.post(url({ ms: 30, k: 7 }), { b: 2, a: 1 }, { dedupe: true }),
      ),
    );
    await count('autoCache', () =>
      both(
        () => api.post(url({ ms: 30, k: 8 }), 1, { autoCache: true }),
        () => api.post(url({ ms: 30, k: 8 }), 1, { autoCache: true }),
      ),
    );
    await count('dedupe false', () =>
      both(
        () => api.get(url({ ms: 30, k: 9 }), { dedupe: false }),
        () => api.get(url({ ms: 30, k: 9 }), { dedupe: false }),
      ),
    );
    await count('no window', async () => {
      await api.get(url({ k: 10 }), { dedupeWindowMs: 0 });
      await api.get(url({ k: 10 }), { dedupeWindowMs: 0 });
    });
    await count('a failure is not replayed', async () => {
      await settle(api.get(url({ k: 11, status: 500, body: '{}' })));
      await settle(api.get(url({ k: 11, status: 500, body: '{}' })));
    });
    await count('two forms', () => {
      const form = () => {
        const data = new FormData();
        data.append('a', '1');
        return data;
      };
      return both(
        () => api.post(url({ ms: 30, k: 12 }), form(), { dedupe: true }),
        () => api.post(url({ ms: 30, k: 12 }), form(), { dedupe: true }),
      );
    });
    const [one, two] = await Promise.all([api.get(url({ ms: 30, k: 13 })), api.get(url({ ms: 30, k: 13 }))]);
    await step('both get the same object', one === two);
  },

  async apiCancel({ sd, step, url, settle, sleep, log }) {
    const { api } = sd;
    const one = new AbortController();
    const two = new AbortController();
    const calls = [
      settle(api.get(url({ ms: 200, k: 1 }), { signal: one.signal })),
      settle(api.get(url({ ms: 200, k: 1 }), { signal: two.signal })),
    ];
    await sleep(30);
    one.abort();
    await step('one of two leaves', Promise.all(calls));
    const three = new AbortController();
    const call = settle(api.get(url({ ms: 300, k: 2 }), { signal: three.signal }));
    await sleep(60);
    three.abort();
    await step('the last one leaves', call);
    await sleep(60);
    await step('the request is closed', (await log()).at(-1).closed);
    await step('already aborted', settle(api.get(url({ k: 3 }), { signal: AbortSignal.abort() })));
    const n = (await log()).length;
    await settle(api.get(url({ k: 4 }), { signal: AbortSignal.abort() }));
    await step('no request when already aborted', (await log()).length - n);
    const started = performance.now();
    await step('timeout', settle(api.get(url({ ms: 2000, k: 5 }), { timeout: 100 })));
    await step('timeout is punctual', performance.now() - started < 600);
    await step('timeout 0', settle(api.get(url({ ms: 50, k: 6 }), { timeout: 0 })));
    for (const timeout of [-5, NaN, Infinity])
      await step('timeout ' + timeout, settle(api.get(url({ ms: 20, k: 7, timeout }), { timeout })));
    await step('empty address', settle(api.get('')));
  },

  async apiRetry({ sd, step, url, settle, log }) {
    const { api } = sd;
    let k = 0;
    const run = async (name, query, retry, method = 'get') => {
      const before = (await log()).length;
      const address = url({ ...query, k: ++k });
      const options = { retry, dedupe: false };
      const result = await settle(
        method === 'get' || method === 'delete'
          ? api[method](address, options)
          : api[method](address, {}, options),
      );
      await step(name, [(await log()).length - before, result[0], result[1]?.status]);
    };
    for (const status of [400, 401, 404, 408, 409, 425, 429, 500, 501, 502, 503, 504])
      await run('retry ' + status, { status, body: '{}' }, { attempts: 2 });
    for (const attempts of [0, 1, 2.9, -1, NaN, 20, undefined])
      await run('attempts ' + attempts, { status: 503, body: '{}' }, { attempts });
    for (const method of ['post', 'put', 'patch', 'delete']) {
      await run(method, { status: 503, body: '{}' }, { attempts: 2 }, method);
      await run(method + ' allowed', { status: 503, body: '{}' }, { attempts: 2, mutations: true }, method);
    }
    await run('retryWhen', { status: 404, body: '{}' }, { attempts: 3, retryWhen: (_, n) => n < 2 });
    await run('envelope', { body: '{"ok":false}' }, { attempts: 2 });
    const seen = [];
    await run(
      'attempt numbers',
      { status: 503, body: '{}' },
      { attempts: 3, retryWhen: (error, n) => seen.push(n) > 0 },
    );
    await step('seen', seen);
    const started = performance.now();
    await run('delay and backoff', { status: 503, body: '{}' }, { attempts: 3, delayMs: 100, backoff: 2 });
    const took = performance.now() - started;
    await step('100 + 200 + 400', took > 690 && took < 1200);
  },

  async apiCache({ sd, step, url, settle, sleep, log }) {
    const { api } = sd;
    let k = 0;
    const twice = async (name, option, again = option, wait = 0, query = {}) => {
      const address = url({ k: ++k, ...query });
      const before = (await log()).length;
      const first = await settle(api.get(address, { dedupe: false, ...option }));
      if (wait) await sleep(wait);
      const second = await settle(api.get(address, { dedupe: false, ...again }));
      await step(name, [(await log()).length - before, JSON.stringify(first) === JSON.stringify(second)]);
    };
    for (const type of ['memory', 'session', 'local', undefined])
      await twice('cache ' + type, { cacheOption: { type } });
    await twice('ttl', { cacheOption: { ttlMs: 50 } }, undefined, 120);
    await twice('ttl not over', { cacheOption: { ttlMs: 5000 } }, undefined, 60);
    await twice('hours', { cacheOption: { hours: 1 } }, undefined, 20);
    await twice('other type', { cacheOption: { type: 'memory' } }, { cacheOption: { type: 'session' } });
    await twice('other headers', { cacheOption: {} }, { cacheOption: {}, headers: { 'X-A': '1' } });
    await twice('failure', { cacheOption: {} }, undefined, 0, { status: 500, body: '{}' });
    await twice('envelope', { cacheOption: {} }, undefined, 0, { body: '{"ok":false}' });
    await twice('null', { cacheOption: {} }, undefined, 0, { body: 'null' });
    await twice('default', { cacheOption: { default: 5 } });
    await twice('blob', { cacheOption: { type: 'session' }, responseType: 'blob' });
    const address = url({ k: ++k, ms: 1 });
    const value = await api.get(address, { cacheOption: {}, dedupe: false });
    value.changed = true;
    const again = await api.get(address, { cacheOption: {}, dedupe: false });
    await step('a changed answer does not change the cache', again.changed ?? null);
  },

  async apiHandlers({ sd, step, settle, setup }) {
    const { api } = sd;
    const name = 'apiHandlers';
    for (const path of [
      `/api/${name}`,
      `/api/${name}/deep`,
      `/api/${name}/deep/er?x=1`,
      `/api/${name}/deeper`,
      `/api/${name}/fail?status=500&body={}`,
      `${location.origin}/api/${name}/deep`,
      `/api/${name}/ok?body={"ok":false,"message":"Sai"}`,
      `/api/${name}/slow?ms=400`,
      `api/${name}/deep`,
    ]) {
      setup.seen.length = 0;
      await step('call ' + path.replace(location.origin, 'ORIGIN'), settle(api.get(path, { dedupe: false })));
      await step('hooks ' + path.replace(location.origin, 'ORIGIN'), [...setup.seen]);
    }
    setup.seen.length = 0;
    await step('a failing hook', settle(api.get(`/api/${name}/broken`)));
    await step('hooks of the failing one', [...setup.seen]);
    await step('a failing mapper', settle(api.get(`/api/${name}/mapper`)));
    await step(
      'own header wins or loses',
      settle(api.get(`/api/${name}/deep`, { dedupe: false, headers: { 'X-By': 'call' } })),
    );
  },
};

export const setups = {
  apiHandlers: () => {
    const seen = [];
    const handler = (id, path, more = {}) => ({
      hosts: [path],
      intercept: () => ({ setHeaders: { 'X-By': id } }),
      beforeRemote: () => void seen.push(id + ' before'),
      afterRemote: (response) => void seen.push(`${id} after ${response.status ?? response.name}`),
      ...more,
    });
    const root = '/api/apiHandlers';
    window.paritySetup = {
      seen,
      api: {
        handlers: [
          handler('root', root, { mapResponse: (body) => ({ root: body.url ?? body }) }),
          handler('deep', root + '/deep'),
          handler('slow', root + '/slow', { timeout: 100 }),
          handler('ok', location.origin + root + '/ok', { mapResponse: () => 'mapped' }),
          handler('broken', root + '/broken', {
            beforeRemote() {
              throw new Error('before');
            },
          }),
          handler('mapper', root + '/mapper', {
            mapResponse() {
              throw new Error('map');
            },
          }),
        ],
      },
    };
  },
};

export function accept(result) {
  result.accept('apiResponses', 'The same parameters and headers, written in another way.', (step) =>
    ['x y', 'X-Many'].some((part) => step.includes(part)),
  );
  result.accept('apiBodies', 'The browser adds the charset to text.', (step) =>
    /^post (text|empty)$/.test(step),
  );
  result.accept(
    'apiBodies',
    'URL parameters are sent with their own content type, not as JSON.',
    (step) => step === 'post params',
  );
  result.accept(
    'apiBodies',
    'A view of a buffer is sent as bytes, not as a JSON object.',
    (step) => step === 'post view',
  );
  result.accept(
    'apiSharing',
    'Two requests that are equal on the wire are sent once.',
    (step, angular, react) =>
      ['header names in another case', 'params in the address and in the option'].includes(step) &&
      angular === '2' &&
      react === '1',
  );
}
