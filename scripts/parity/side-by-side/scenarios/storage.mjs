// Storage, cache and the text format behind them.

export const scenarios = {
  async storage({ sd, step }) {
    const { storage } = sd;
    const seen = [];
    const one = storage.create('user');
    const stop = sd.watch(one.observer, (value) => seen.push(value));
    await step('empty', [one.get(), one.has()]);
    for (const value of [1, 'a', '', false, null, { a: 1 }, [1], new Date(5), new Map([['a', 1]]), NaN]) {
      one.set(value);
      await step('value', [one.get(), one.has(), one.subject.value]);
    }
    one.set(undefined);
    await step('undefined is a value', [one.get(), one.has()]);
    one.set({ a: { b: 1 } });
    one.get().a.b = 2;
    await step('a changed copy changes nothing', one.get());
    const two = storage.create('user');
    two.set('from the second');
    await step('handles of one key share', one.get());
    one.setSilent('quiet');
    await step('silent', [one.get(), two.get(), one.subject.value]);
    await step('refresh', [one.refresh(), one.subject.value]);
    await step('notified', [...seen]);
    stop();
    one.set('after stop');
    await step('stopped', seen.length);
    one.remove();
    await step('removed', [one.get(), one.has(), two.has()]);
    const defaults = storage.create('d', { default: { a: 1 } });
    await step('default', [defaults.get(), defaults.has()]);
    defaults.get().a = 5;
    await step('the default is copied', defaults.get());
    defaults.set(0);
    await step('zero wins over the default', [defaults.get(), defaults.has()]);
    defaults.remove();
    await step('back to the default', defaults.get());
    const areas = [localStorage, sessionStorage];
    const before = areas.map((area) => area.length);
    for (const type of ['local', 'session', undefined]) {
      const item = storage.create('area-' + type, { type });
      item.set('x');
      await step(
        'area ' + type,
        areas.map((area, n) => area.length - before[n]),
      );
      item.remove();
    }
  },

  async storageKeys({ sd, step, settle }) {
    const { storage } = sd;
    const pairs = {
      'object key order': [[{ a: 1, b: 2 }], [{ b: 2, a: 1 }]],
      'other args': [
        ['k', { args: { id: 1 } }],
        ['k', { args: { id: 2 } }],
      ],
      'args order': [
        ['k2', { args: { a: 1, b: 2 } }],
        ['k2', { args: { b: 2, a: 1 } }],
      ],
      'other namespace': [
        ['k3', { namespace: 'a' }],
        ['k3', { namespace: 'b' }],
      ],
      'other version': [
        ['k4', { version: 1 }],
        ['k4', { version: 2 }],
      ],
      'version as text': [
        ['k5', { version: 1 }],
        ['k5', { version: '1' }],
      ],
      'other area': [
        ['k6', { type: 'local' }],
        ['k6', { type: 'session' }],
      ],
      'empty args': [['k7'], ['k7', { args: {} }]],
      'undefined args': [
        ['k8', { args: {} }],
        ['k8', { args: { a: undefined } }],
      ],
    };
    for (const [name, [first, second]] of Object.entries(pairs)) {
      storage.create(...first).set(name);
      await step('same entry: ' + name, storage.create(...second).get() === name);
    }
    const wrong = {
      'empty key': ['', 1],
      'null key': [null, 1],
      'number key': [5, 1],
      'function value': ['f', () => 1],
      'symbol value': ['s', Symbol('a')],
      'element value': ['e', document.body],
    };
    for (const [name, [key, value]] of Object.entries(wrong)) {
      const answer = await settle((async () => storage.create(key).set(value))());
      await step(name, [answer[0], answer[1]?.name]);
    }
    const loop = { a: 1 };
    loop.self = loop;
    const circle = storage.create('loop');
    circle.set(loop);
    await step('a circle', circle.get().self === circle.get().self.self);
    const late = storage.create('late');
    const heard = [];
    sd.watch(late.observer, (value) => heard.push(value));
    late.destroy();
    for (const run of ['set', 'setSilent', 'get', 'has', 'refresh', 'remove', 'destroy'])
      await step('after destroy: ' + run, settle((async () => late[run](1))()));
    await step('heard after destroy', heard);
    storage.create('broken').set(1);
    for (const name of Object.keys(localStorage)) localStorage.setItem(name, 'broken{');
    for (const name of Object.keys(sessionStorage)) sessionStorage.setItem(name, 'broken{');
    const broken = storage.create('broken');
    await step('a broken entry', [broken.get(), broken.has(), broken.refresh(), broken.has()]);
  },

  async storageTabs({ sd, step, sleep }) {
    const seen = [];
    const own = sd.storage.create('shared');
    sd.watch(own.observer, (value) => seen.push(value));
    own.set('first');
    const name = Object.keys(localStorage).find((key) => localStorage[key].includes('first'));
    const frame = document.createElement('iframe');
    frame.src = '/log/none';
    const loaded = new Promise((resolve) => (frame.onload = resolve));
    document.body.append(frame);
    await loaded;
    const other = frame.contentWindow.localStorage;
    other.setItem(name, other.getItem(name).replace('first', 'other'));
    await sleep(150);
    await step('a change of another tab', [own.get(), [...seen]]);
    other.removeItem(name);
    await sleep(150);
    await step('a removal of another tab', [own.get(), own.has(), [...seen]]);
    own.set('again');
    other.clear();
    await sleep(150);
    await step('another tab clears everything', [own.get(), own.has(), [...seen]]);
  },

  async cache({ sd, step, sleep }) {
    const { cache } = sd;
    for (const type of ['memory', 'session', 'local', undefined]) {
      const seen = [];
      const item = cache.create('a-' + type, { type });
      sd.watch(item.observer, (value) => seen.push(value));
      const { present, value } = item.snapshot();
      await step(type + ' empty', [item.get(), item.has(), present, value]);
      for (const value of [1, 0, '', null, undefined, { a: 1 }, new Date(7)]) {
        item.set(value);
        const { present, value: kept } = item.snapshot();
        await step(type + ' value ' + JSON.stringify(value), [item.get(), item.has(), present, kept]);
      }
      item.remove();
      await step(type + ' removed', [item.get(), item.has()]);
      await step(type + ' notified', seen);
      const short = cache.create('short-' + type, { type, ttlMs: 60 });
      short.set(1);
      await step(type + ' fresh', [short.get(), short.has()]);
      await sleep(120);
      await step(type + ' over', [short.get(), short.has()]);
      const filled = cache.create('default-' + type, { type, ttlMs: 60, default: 9 });
      await step(type + ' default', [filled.get(), filled.has(), filled.snapshot().present]);
      filled.set(1);
      await sleep(120);
      await step(type + ' default after the time', filled.get());
    }
  },

  async cacheLife({ sd, step, settle, sleep }) {
    const { cache } = sd;
    const times = [{ ttlMs: 0 }, { ttlMs: -1 }, { ttlMs: NaN }, { hours: 0 }, { hours: 1, ttlMs: 50 }, {}];
    for (const time of times) {
      const name = Object.entries(time).join();
      const get = async () => {
        const item = cache.create('ttl ' + name, time);
        item.set(1);
        await sleep(90);
        return item.get();
      };
      await step('time ' + name, settle(get()));
    }
    const item = cache.create('load', { ttlMs: 80 });
    let calls = 0;
    const load = () => item.load(async () => (await sleep(20), ++calls));
    await step('load together', Promise.all([load(), load()]));
    await step('load again', load());
    await sleep(120);
    await step('load after the time', load());
    const bad = cache.create('bad');
    const fail = async () => {
      throw new Error('no');
    };
    await step('a failing load', settle(bad.load(fail)));
    await step('nothing is kept', bad.has());
    await step('the next load works', settle(bad.load(async () => 2)));
    const slow = cache.create('slow');
    const call = settle(slow.load(async () => (await sleep(50), 'loaded')));
    await sleep(10);
    slow.set('written meanwhile');
    await step('a write during a load', [await call, slow.get()]);
    const gone = cache.create('gone');
    gone.set(1);
    gone.release();
    for (const run of ['get', 'has', 'set', 'remove', 'release', 'snapshot'])
      await step('after release: ' + run, (await settle((async () => gone[run](5))()))[0]);
    await step('kept for the next one', cache.create('gone').get());
    const dead = cache.create('gone');
    dead.destroy();
    await step('destroyed', settle((async () => dead.get())()));
    await step('destroyed for all', cache.create('gone').get());
    for (let n = 0; n < 520; n++) cache.create('many' + n).set(n);
    await step('limit of memory', [cache.create('many0').has(), cache.create('many519').has()]);
  },

  async graph({ sd, step, settle }) {
    const serializer = new sd.SdGraphSerializer();
    const shared = { a: 1 };
    const loop = [];
    loop.push(loop);
    class Point {
      x = 1;
    }
    const sparse = [1];
    sparse[2] = 3;
    const values = {
      undefined: undefined,
      nan: NaN,
      infinity: -Infinity,
      'minus zero': -0,
      big: 10n ** 30n,
      date: new Date(0),
      'bad date': new Date(NaN),
      map: new Map([[{ a: 1 }, new Set([1])]]),
      regexp: /a/gi,
      url: new URL('https://a.example/x'),
      bytes: new Uint8Array([1, 2]),
      buffer: new Uint8Array([1, 2]).buffer,
      error: new TypeError('a'),
      class: new Point(),
      sparse,
      shared: [shared, shared],
      loop,
      proto: JSON.parse('{"__proto__":{"a":1},"constructor":1}'),
      'no prototype': Object.create(null),
      getter: Object.defineProperty({}, 'a', { get: () => 1, enumerable: true }),
      hidden: Object.defineProperty({}, 'a', { value: 1, enumerable: false }),
      order: { b: 1, a: 2 },
      text: 'á😀\u0000\ud800',
      symbol: Symbol('a'),
      'symbol key': { [Symbol('a')]: 1 },
      nested: { a: [{ b: new Map() }] },
      function: { a: () => 1 },
    };
    for (const [name, value] of Object.entries(values)) {
      const answer = await settle(
        (async () => {
          const text = serializer.stringify(value);
          const again = serializer.parse(text);
          return [text, again, serializer.stringify(again) === text, serializer.clone(value)];
        })(),
      );
      await step('graph ' + name, answer);
    }
    for (const text of [
      '',
      '{}',
      '[]',
      'null',
      '{"format":"sdcorejs.graph","version":2}',
      '{"format":"x","version":1}',
      '{"format":"sdcorejs.graph","version":1}',
    ])
      await step('parse ' + text, settle((async () => serializer.parse(text))()));
    for (const text of ['', 'a', 'á', '😀'.repeat(100)])
      await step('digest', sd.digestSdPersistenceKey(text));
  },

  // The entries on disk are equal, so an application can move from one library to the other.
  async entries({ sd, step }) {
    sd.storage.create('key', { args: { a: 1 }, namespace: 'n', version: 2 }).set({ a: [1, new Date(0)] });
    sd.storage.create('key', { type: 'session' }).set('x');
    sd.storage.create({ a: 1 }).set('x');
    sd.cache.create('key', { type: 'local', hours: 1 }).set('c');
    sd.cache.create('key', { type: 'session' }).set('c');
    for (const name of ['localStorage', 'sessionStorage'])
      for (const key of Object.keys(window[name]).sort())
        await step(name + ' entry', [key, window[name][key].replace(/"20\d\d-[^"\\]*/g, '"TIME')]);
  },
};
