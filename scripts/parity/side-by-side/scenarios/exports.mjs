// Exported constants and functions that no service scenario reaches.

export function accept(result) {
  result.accept(
    'values',
    'The React theme has no ramps such as primary-50. It has every other color token of Angular, and its own.',
    (input, angular, react) => {
      const own = JSON.parse(react);
      const covered = (token) => own.includes(token) || /-\d+$/.test(token);
      return /^(color tokens|tokens with a value)$/.test(input) && JSON.parse(angular).every(covered);
    },
  );
  result.accept(
    'objects',
    'The object functions of @sdcorejs/utils accept null, and refuse the key __proto__ with an error.',
    (input) => /\bnull[\],]|__proto__/.test(input),
  );
}

export const scenarios = {
  async persistence({ sd, step }) {
    for (const name of [
      'SD_GRAPH_FORMAT',
      'SD_GRAPH_VERSION',
      'SD_GRAPH_HARD_LIMITS',
      'SD_PERSISTENCE_ENVELOPE_FORMAT',
      'SD_PERSISTENCE_ENVELOPE_VERSION',
      'SD_PERSISTENCE_ENVELOPE_HARD_LIMITS',
      'SD_CACHE_DEFAULT_MAX_MEMORY_ENTRIES',
    ])
      await step(name, sd[name]);
    const run = async (label, action) => {
      try {
        await step(label, await action());
      } catch (error) {
        await step(label, ['failed', error.name, error.code ?? null, error.message]);
      }
    };
    for (const [base, fields] of [
      ['a', []],
      ['', []],
      ['user', [{ tag: 'id', value: '1' }]],
      [
        'a|b',
        [
          { tag: '1:a', value: '' },
          { tag: 'é', value: '日本' },
        ],
      ],
    ])
      await run('key', () => [
        sd.buildSdPersistenceKey(base, fields),
        sd.digestSdPersistenceKey(sd.buildSdPersistenceKey(base, fields)),
      ]);
    for (const text of [
      '',
      'abc',
      'é日本😀',
      'x'.repeat(55),
      'x'.repeat(56),
      'x'.repeat(64),
      'x'.repeat(1000),
    ])
      await run('digest', () => sd.digestSdPersistenceKey(text));
    const own = new sd.SdGraphIdentityCanonicalizer();
    await step('format', own.format);
    const loop = {};
    loop.self = loop;
    for (const value of [
      { b: 1, a: 2 },
      { a: 2, b: 1 },
      [1, undefined],
      new Date(0),
      new Set([1]),
      new Map([[{}, 1]]),
      NaN,
      -0,
      loop,
      null,
      undefined,
      'a',
      () => 1,
      Symbol('a'),
      1n,
      new (class Thing {})(),
    ])
      await run('canonical', () => sd.canonicalizeSdPersistenceValue(own, value, 'the key'));
    const fails = (thrown) => ({
      canonicalize: () => {
        throw thrown;
      },
    });
    await run('a failing canonicalizer', () =>
      sd.canonicalizeSdPersistenceValue(fails(new Error('x')), 1, 'the key'),
    );
    await run('a thrown text', () => sd.canonicalizeSdPersistenceValue(fails('x'), 1, 'the key'));

    const value = sd.stringifySdPersistenceValueEnvelope('i', 's', 'p');
    const tombstone = sd.stringifySdPersistenceTombstoneEnvelope('i', 's');
    await step('envelopes', [value, tombstone]);
    for (const limits of [
      { maxIdentityCharacters: 0 },
      { maxPayloadCharacters: 0 },
      { maxSerializerCharacters: 0 },
      { maxDocumentCharacters: 3 },
      { maxPayloadCharacters: -1 },
      { maxPayloadCharacters: 1.5 },
      { maxPayloadCharacters: 1e12 },
      {},
    ]) {
      await run('value with limits ' + JSON.stringify(limits), () =>
        sd.stringifySdPersistenceValueEnvelope('i', 's', 'p', limits),
      );
      await run('tombstone with limits ' + JSON.stringify(limits), () =>
        sd.stringifySdPersistenceTombstoneEnvelope('i', 's', limits),
      );
      await run('read with limits ' + JSON.stringify(limits), () =>
        sd.parseSdPersistenceEnvelope(value, 'i', 's', limits),
      );
    }
    const change = (more) => JSON.stringify({ ...JSON.parse(value), ...more });
    for (const text of [
      value,
      tombstone,
      '',
      '{',
      'null',
      '[]',
      '1',
      change({ extra: 1 }),
      change({ version: 2 }),
      change({ kind: 'other' }),
      change({ payload: 1 }),
      change({ identity: 'j' }),
      change({ serializer: 't' }),
      change({ format: 'x' }),
    ])
      await run(
        'read ' + text.slice(0, 140),
        () => sd.parseSdPersistenceEnvelope(text, 'i', 's') ?? 'nothing',
      );

    const adapter = (more) => ({
      getItem: (area, key) => (key === 'a' ? area : null),
      setItem: () => true,
      removeItem: () => true,
      ...more,
    });
    for (const [label, item] of Object.entries({
      old: adapter(),
      three: adapter({ readItem: () => ({ status: 'found', value: 'x' }) }),
      broken: adapter({
        getItem: () => {
          throw new Error('x');
        },
      }),
    }))
      for (const key of ['a', 'b'])
        await run(`stored ${label} ${key}`, () => sd.readSdPersistenceStorageItem(item, 'session', key));
    await step(
      'errors',
      [new sd.SdPersistenceError('LIMIT_EXCEEDED', 'x'), new sd.SdPersistenceIdentityError('y')].map((e) => [
        e.name,
        e.message,
        e.code ?? null,
        e instanceof Error,
      ]),
    );
  },
  async legacyCache({ sd, step }) {
    const calls = [];
    const make = (more) =>
      sd.adaptLegacySdCacheCallbacks({
        matches: (key) => key !== 'other',
        isValue: (data) => typeof data === 'string',
        set: (key, value) => void calls.push(['set', key, value.data, value.createdOn instanceof Date]),
        get: (key) => (key === 'none' ? undefined : { data: key === 'bad' ? 5 : 'x', createdOn: 5 }),
        remove: (key) => void calls.push(['remove', key]),
        ...more,
      });
    const all = make();
    const failed = (error) => [error.name, error.message];
    // Handle the promise at once. Angular reports a rejection that waits for its handler.
    const result = (action) => {
      try {
        const value = action();
        return value?.then ? value.then((item) => item ?? 'nothing', failed) : (value ?? 'nothing');
      } catch (error) {
        return failed(error);
      }
    };
    for (const key of ['a', 'other', 'none', 'bad']) {
      await step('get ' + key, await result(() => all.get(key)));
      await step(
        'set ' + key,
        await result(() => all.set(key, { data: key === 'bad' ? 5 : 'v', createdOn: 5 })),
      );
      await step('remove ' + key, await result(() => all.remove(key)));
    }
    await step('calls', calls);
    await step(
      'only what is given',
      Object.entries(make({ set: undefined, get: undefined, remove: undefined })).map(([name, value]) => [
        name,
        typeof value,
      ]),
    );
  },
  async values({ sd, step }) {
    const named = new (class Own {
      constructor() {
        this.a = 1;
      }
    })();
    const loop = [];
    loop.push(loop);
    for (const value of [
      null,
      undefined,
      '',
      0,
      -0,
      1.5,
      NaN,
      true,
      false,
      'a b',
      ' ',
      [],
      [1, null],
      {},
      { a: 1, b: undefined },
      new Date(0),
      new Map([[1, 2]]),
      named,
      loop,
      5n,
      { toJSON: () => 'x' },
      { a: 5n },
    ]) {
      let text;
      try {
        text = sd.sdSerializeDataValue(value);
      } catch (error) {
        text = [error.name];
      }
      await step('data value', text ?? 'nothing');
    }
    await step('color tokens', sd.SD_COLOR_TOKENS);
    await step('tokens of nothing', sd.readSdTokens(document.createElement('div')));
    const element = document.createElement('div');
    element.style.cssText = '--sd-primary: rebeccapurple; --sd-text: #123456; --sd-unknown: red';
    document.body.append(element);
    await step('tokens of an element', sd.readSdTokens(element, ['primary', 'text']));
    element.remove();
    const tokens = sd.readSdTokens();
    await step('tokens with a value', Object.keys(tokens));
    await step('breakpoints', sd.SD_VIEWPORT_DEFAULT_BREAKPOINTS);
    for (const value of [
      { mobile: 1, tablet: 2, desktop: 3 },
      { mobile: 3, tablet: 2, desktop: 1 },
      { mobile: 1.6, tablet: 2, desktop: 3 },
      { mobile: -1, tablet: 2, desktop: 3 },
      { mobile: NaN, tablet: 2, desktop: 3 },
      { mobile: 1, tablet: 1, desktop: 1 },
      { mobile: '5', tablet: 6, desktop: 7 },
    ]) {
      let result;
      try {
        result = sd.sdNormalizeViewportBreakpoints(value);
      } catch (error) {
        result = [error.name, error.message];
      }
      await step('breakpoints ' + JSON.stringify(value), result);
    }
  },
  async objects({ sd, step }) {
    const { isPlainObject, clone, merge, deepMerge } = sd.ObjectUtilities;
    class Own {}
    for (const value of [
      {},
      Object.create(null),
      [],
      null,
      undefined,
      1,
      'a',
      new Date(0),
      new Map(),
      new Own(),
      () => 1,
    ])
      await step('plain', isPlainObject(value));
    const source = { a: [1, { b: 2 }], d: new Date(5), n: null, u: undefined, m: new Map([['a', { b: 1 }]]) };
    const copy = clone(source);
    await step('clone', [
      copy,
      copy !== source,
      copy.a !== source.a,
      copy.a[1] !== source.a[1],
      copy.d instanceof Date,
    ]);
    for (const [name, run] of Object.entries({ merge, deepMerge }))
      for (const [left, right] of [
        [{ a: 1 }, { b: 2 }],
        [{ a: { x: 1 } }, { a: { y: 2 } }],
        [{ a: [1, 2] }, { a: [3] }],
        [{ a: 1 }, { a: undefined }],
        [{ a: 1 }, { a: null }],
        [{ a: 1 }, null],
        [null, { a: 1 }],
        [{}, JSON.parse('{"__proto__":{"bad":1},"constructor":{"x":1}}')],
      ]) {
        let result;
        try {
          result = run(left, right);
        } catch (error) {
          result = [error.name, error.message];
        }
        await step(name + ' ' + JSON.stringify([left, right]), [result ?? null, {}.bad ?? null]);
      }
    const before = { a: { x: 1 } };
    deepMerge(before, { a: { y: 2 } });
    await step('the first argument', before);
  },
  async openExternal({ sd, step }) {
    const opened = [];
    window.open = (...args) => (opened.push(args), null);
    for (const url of [
      'https://a.example/x',
      'http://a.example',
      ' https://a.example ',
      '/x',
      '',
      null,
      'javascript:alert(1)',
      'mailto:a@a.example',
      '//a.example',
      'https://user@a.example',
      'blob:https://a.example/1',
    ]) {
      const result = sd.sdOpenExternal(url);
      await step('open ' + url, [result ?? null, opened.splice(0)]);
    }
    await step('origin', sd.SD_NON_BROWSER_ORIGIN);
  },
  async closeGuard({ sd, step }) {
    const { unsaved } = sd;
    const asked = [];
    let answer = 'cancel';
    const guard = sd.createSdUnsavedChangesCloseGuard(unsaved, {
      scope: 's',
      reason: 'navigation',
      adapter: {
        confirm: async ({ reason, scope, watchers }) => {
          asked.push([reason, scope, watchers.map(({ id }) => id)]);
          return answer;
        },
      },
    });
    await step('kind', typeof guard);
    await step('nothing to lose', [await guard(), [...asked]]);
    const other = unsaved.register({ id: 'other', isDirty: true });
    await step('another scope', [await guard(), [...asked]]);
    const own = unsaved.register({ id: 'own', scope: 's', isDirty: true });
    await step('stay', [await guard(), [...asked]]);
    answer = 'discard';
    await step('leave', [await guard(), [...asked]]);
    own.destroy();
    other.destroy();
  },
};
