// Permissions, sign-in, icon names and the store of saved views.

export function accept(result) {
  result.accept(
    'permission',
    'With several sources, Angular runs the first onForbiden of the list. React prefers the one of the source that refused.',
    (step, angular, react) =>
      step === 'page of crm' &&
      react === '[["value",false],["forbidden crm"]]' &&
      angular === react.replace('crm', 'undefined'),
  );
  result.accept(
    'permissionToken',
    'React says "no token" in one way, and names what is missing in the error.',
    (step, angular, react) =>
      (step === 'token null' && angular === '["value",null]' && react === '["value","undefined"]') ||
      (step === 'no token' &&
        angular.includes('Method getToken') &&
        react.includes('getToken is not configured')),
  );
}

export const scenarios = {
  async iconNames({ sd, step }) {
    await step('icons of data types', sd.SD_DATA_TYPE_ICON);
    await step('names of data types', sd.SD_DATA_TYPE_LABEL_KEY);
    for (const key of [...Object.keys(sd.SD_DATA_TYPE_ICON), '', 'x', null, undefined, 'toString'])
      await step('icon of ' + key, sd.sdDataTypeIcon(key));
  },

  async permission({ sd, step, settle }) {
    const events = [];
    const source = (key, codes, more) => {
      const refuse = () => events.push('forbidden ' + key);
      return {
        key,
        loadPermissions: () => (events.push('load ' + key), codes()),
        // Angular keeps an older spelling.
        onForbiden: refuse,
        onForbidden: refuse,
        ...more,
      };
    };
    const asked = [
      'A',
      'a',
      'X',
      ['X', 'B'],
      ['X', 'Y'],
      [],
      [''],
      ['', 'A'],
      '',
      ' ',
      ' A ',
      null,
      undefined,
      sd.SD_PERMISSION_PUBLIC,
      ['X', sd.SD_PERMISSION_PUBLIC],
      'constructor',
    ];
    const one = sd.permission(source(undefined, () => ['A', 'B', 'A']));
    await step(
      'before loading',
      asked.slice(0, 4).map((code) => one.hasPermission(code)),
    );
    await step('public before loading', one.hasPermission(sd.SD_PERMISSION_PUBLIC));
    await step('load', settle(one.loadPermissions()));
    await step('load again', [await one.loadPermissions(), events.splice(0)]);
    for (const code of asked) await step('has ' + JSON.stringify(code), one.hasPermission(code));
    await step('unknown source', one.hasPermission('A', 'other'));
    const pages = {
      allowed: { permission: 'A' },
      refused: { permission: 'X' },
      'one of several': { permission: ['X', 'B'] },
      forgotten: {},
      misspelled: { permision: 'A' },
      empty: { permission: '' },
      undefined: { permission: undefined },
      public: { permission: sd.SD_PERMISSION_PUBLIC },
    };
    for (const [name, data] of Object.entries(pages))
      await step('page ' + name, [await settle(one.page(data, '/x')), events.splice(0)]);
    one.reset();
    await step('after reset', [one.hasPermission('A'), await one.loadPermissions(), events.splice(0)]);
    one.invalidate();
    await step('after invalidate', [one.hasPermission('A'), await one.loadPermissions(), events.splice(0)]);

    const several = sd.permission([
      source(undefined, () => Promise.resolve(['A'])),
      source('crm', () => ({
        subscribe: ({ next }) => {
          next(['C']);
          return { unsubscribe: () => events.push('unsubscribed') };
        },
      })),
      source('off', () => ['O'], { disabled: true }),
      source('bad', () => Promise.reject(new Error('no'))),
      source('worse', () => {
        throw new Error('no');
      }),
      source('none', () => null),
    ]);
    await step('load all', [await settle(several.loadAllPermissions()), events.splice(0).sort()]);
    for (const [code, key] of [
      ['A', undefined],
      ['A', 'crm'],
      ['C', 'crm'],
      ['C', undefined],
      ['A', 'unknown'],
      ['X', 'off'],
      ['', 'off'],
      ['A', 'bad'],
      ['A', 'worse'],
      ['A', 'none'],
    ])
      await step(`has ${code} of ${key}`, several.hasPermission(code, key));
    for (const key of ['crm', 'unknown', 'off'])
      await step('page of ' + key, [
        await settle(several.page({ permission: 'X', permissionKey: key }, '/x')),
        events.splice(0),
      ]);
    await step(
      'two sources with one key',
      settle((async () => sd.permission([source('a'), source('a')]))().then(() => 0)),
    );
  },

  async permissionToken({ sd, step, settle }) {
    const part = (value) => {
      const bytes = new TextEncoder().encode(JSON.stringify(value));
      return btoa(String.fromCharCode(...bytes))
        .replaceAll('+', '-')
        .replaceAll('/', '_')
        .replaceAll('=', '');
    };
    const token = ['e30', part({ name: 'Nguyễn Văn Đức', roles: ['a?>~'] }), 'sig'].join('.');
    const tokens = {
      good: () => token,
      later: async () => token,
      empty: () => '',
      null: () => null,
      broken: () => 'a.b.c',
      short: () => 'abc',
      failed: () => Promise.reject(new Error('no')),
    };
    for (const [name, getToken] of Object.entries(tokens)) {
      const service = sd.permission({ loadPermissions: () => [], getToken });
      await step('token ' + name, settle(service.getToken()));
      await step('claims ' + name, settle(service.readUnverifiedTokenClaims()));
    }
    const without = sd.permission({ loadPermissions: () => [] });
    await step('no token', [
      await settle(without.getToken()),
      await settle(without.readUnverifiedTokenClaims()),
    ]);
  },

  async permissionCache({ sd, step }) {
    let loads = 0;
    const make = () => sd.permission({ persistCache: true, loadPermissions: () => (loads++, ['A']) });
    await make().loadPermissions();
    const second = make();
    await step('a new page asks the cache', [
      await second.loadPermissions(),
      second.hasPermission('A'),
      loads,
    ]);
    second.reset();
    const third = make();
    await step('a sign-out forgets the cache', [await third.loadPermissions(), loads]);
    third.invalidate();
    await step('invalidate too', [await make().loadPermissions(), loads]);
  },

  async auth({ sd, step, settle, sleep }) {
    const calls = [];
    const url = (args) => args.at(-1)?.url ?? args[0];
    const user = { id: '1', username: 'an' };
    let emit;
    const full = sd.auth({
      action: {
        signout: async () => void calls.push('signout'),
        changePassword: () => void calls.push('password'),
      },
      guard: {
        auth: (...args) => url(args) === '/in',
        portal: async (...args) => url(args) === '/portal',
        authInfo: () => ({
          subscribe: ({ next }) => {
            emit = next;
            next(user);
            return { unsubscribe: () => {} };
          },
        }),
      },
    });
    full.onSignout(() => calls.push('heard'));
    await step('user', full.user());
    emit({ ...user, username: 'binh' });
    await step('another user', full.user());
    for (const address of ['/in', '/portal', '/x'])
      await step('guards of ' + address, [
        await settle(full.auth(address)),
        await settle(full.portal(address)),
      ]);
    full.signout();
    full.changePassword();
    await sleep(20);
    await step('actions', calls.splice(0).sort());
    const later = sd.auth({ guard: { authInfo: async () => user } });
    await step('before the answer', later.user());
    await sleep(20);
    await step('after the answer', later.user());
    const empty = sd.auth({});
    empty.signout();
    empty.changePassword();
    await sleep(20);
    await step('nothing configured', [
      empty.user(),
      await settle(empty.auth('/x')),
      await settle(empty.portal('/x')),
    ]);
  },

  async viewQueries({ sd, step }) {
    const by = (field, operator, data) => ({ field, operator, data });
    const queries = {
      null: null,
      empty: { filters: [] },
      a: { filters: [by('a', 'EQUAL', 1)] },
      aOr: { filters: [by('a', 'EQUAL', 1)], logic: 'OR' },
      aText: { filters: [by('a', 'EQUAL', '1')] },
      aEmptyB: { filters: [by('a', 'EQUAL', 1), by('b', 'EQUAL', '')] },
      ab: { filters: [by('a', 'EQUAL', 1), by('b', 'CONTAIN', 'x')] },
      ba: { filters: [by('b', 'CONTAIN', 'x'), by('a', 'EQUAL', 1)], logic: 'AND' },
      abOr: { filters: [by('a', 'EQUAL', 1), by('b', 'CONTAIN', 'x')], logic: 'OR' },
      in12: { filters: [by('a', 'IN', [1, 2])] },
      in21: { filters: [by('a', 'IN', [2, 1])] },
      in121: { filters: [by('a', 'IN', [1, 2, 1])] },
      inNone: { filters: [by('a', 'IN', [])] },
      isNull: { filters: [by('a', 'NULL')] },
      between: { filters: [by('a', 'BETWEEN', { from: null, to: '' })] },
      from: { filters: [by('a', 'BETWEEN', { from: 1 })] },
      fromNull: { filters: [by('a', 'BETWEEN', { from: 1, to: null })] },
      date: { filters: [by('a', 'EQUAL', new Date(0))] },
      date2: { filters: [by('a', 'EQUAL', new Date(0))] },
      dateText: { filters: [by('a', 'EQUAL', new Date(0).toISOString())] },
      search: { filters: [], search: ' x ' },
      search2: { filters: [], search: 'x' },
      blank: { filters: [], search: ' ' },
      group: { filters: [{ operator: 'OR', data: [by('a', 'EQUAL', 1), by('b', 'EQUAL', 2)] }] },
      group2: { filters: [{ operator: 'OR', data: [by('b', 'EQUAL', 2), by('a', 'EQUAL', 1)] }] },
      groupOne: { filters: [{ operator: 'OR', data: [by('a', 'EQUAL', 1)] }] },
      groupEmpty: { filters: [{ operator: 'AND', data: [] }] },
    };
    const names = Object.keys(queries);
    for (const a of names)
      await step(
        'same as ' + a,
        names.filter((b) => sd.sdViewQueryEquals(queries[a], queries[b])),
      );
  },

  async viewStore({ sd, step, settle }) {
    const view = (id, label, more) => ({ id, label, scope: 'personal', query: { filters: [] }, ...more });
    const memory = {};
    const storage = {
      getItem: (key) => memory[key] ?? null,
      setItem: (key, text) => void (memory[key] = text),
    };
    for (const [name, store] of Object.entries({
      database: sd.sdLocalViewStore(),
      own: sd.sdLocalViewStore({ storage: () => storage }),
    })) {
      const does = (label, promise) => step(name + ': ' + label, settle(promise));
      await does('empty', store.list('k'));
      await does('save', store.save('k', view('1', ' Một ', { default: true })));
      await does('save another', store.save('k', view('2', 'Hai', { scope: 'shared', shareScopeId: 's' })));
      await does('same name', store.save('k', view('3', 'mỘT')));
      await does('own name again', store.save('k', view('1', 'Một', { default: true })));
      await does('new default', store.save('k', view('2', 'Hai', { default: true })));
      await does('list', store.list('k'));
      await does('another key', store.list('k2'));
      await does('remove', store.remove('k', '1'));
      await does('remove unknown', store.remove('k', 'x'));
      await does('list after removal', store.list('k'));
    }
    const filters = 'sd-query-bar:savedFilters:';
    const query = { filters: [{ field: 'a', operator: 'EQUAL', data: 1 }] };
    localStorage.setItem(
      filters + 'good',
      JSON.stringify([{ id: '7', name: 'Lọc', query, isDefault: true }]),
    );
    localStorage.setItem(filters + 'bad', '{');
    localStorage.setItem(filters + 'odd', JSON.stringify([null, { id: 1 }, { name: 'x' }, 'y']));
    for (const key of ['good', 'bad', 'odd', 'none'])
      await step('saved filters: ' + key, sd.sdViewsFromSavedFilters(key));
  },
};
