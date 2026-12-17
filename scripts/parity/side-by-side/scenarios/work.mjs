// Long tasks and forms with unsaved changes.

export const scenarios = {
  async task({ sd, step, settle }) {
    const { task, read } = sd;
    const show = (view) => view && sd.taskView(view);
    const all = () => read(task.tasks).map(show);
    const manual = task.watch({ id: 'm', source: { mode: 'manual' } });
    await step('manual', show(manual));
    await step('all', all());
    await step('update', [
      task.update('m', { status: 'running', progress: 20, message: 'a' }),
      show(task.get('m')),
    ]);
    for (const progress of [-5, 150, NaN, undefined, 33.3]) {
      task.update('m', { progress });
      await step('progress ' + progress, show(task.get('m')).state.progress);
    }
    const second = task.watch({ id: 'm', source: { mode: 'manual' } });
    await step('two watch one', [show(second), all().length]);
    await step('update of an unknown task', task.update('x', { status: 'running' }));
    second.destroy();
    await step('one left', show(task.get('m')));
    task.update('m', { status: 'succeeded', result: 5 });
    await step('done', show(task.get('m')));
    await step('update after the end', [task.update('m', { status: 'running' }), show(task.get('m'))]);
    await step('cancel after the end', settle(task.cancel('m')));
    manual.destroy();
    await step('nobody watches', [show(task.get('m')), all().length]);
    const answers = {
      nothing: () => undefined,
      true: () => true,
      false: () => false,
      state: (id) => ({ id, status: 'cancelled', message: 'x' }),
      error: () => {
        throw new Error('no');
      },
    };
    for (const [name, answer] of Object.entries(answers)) {
      const id = 'c-' + name;
      const item = task.watch({
        id,
        initialState: { id, status: 'running' },
        source: { mode: 'manual', cancel: async () => answer(id) },
      });
      await step('can cancel: ' + name, show(item));
      await step('cancel: ' + name, settle(item.cancel()));
      await step('after cancel: ' + name, show(item));
      item.destroy();
    }
    const wrong = {
      'no id': { id: '', source: { mode: 'manual' } },
      'other id': { id: 'n', initialState: { id: 'other', status: 'idle' }, source: { mode: 'manual' } },
      'other mode': { id: 'o', source: { mode: 'x' } },
    };
    for (const [name, options] of Object.entries(wrong))
      await step('watch: ' + name, settle((async () => show(task.watch(options)))()));
    for (const status of ['idle', 'queued', 'running', 'succeeded', 'failed', 'cancelled'])
      await step('terminal ' + status, sd.isSdTaskTerminal(status));
  },

  async taskPoll({ sd, step, sleep }) {
    const { task, taskView: show } = sd;
    let loads = 0;
    const seen = [];
    const poll = task.watch({
      id: 'p',
      source: {
        mode: 'poll',
        intervalMs: 40,
        load: async ({ attempt, id, state }) => {
          loads++;
          seen.push([attempt, state.status]);
          if (loads === 2) throw new Error('net');
          return { id, status: loads > 4 ? 'succeeded' : 'running', progress: loads * 10 };
        },
        retry: { initialDelayMs: 30, jitter: 0 },
      },
    });
    await step('start', show(poll));
    await sleep(600);
    await step('end', [show(poll), loads, seen]);
    poll.retry();
    await sleep(20);
    await step('retry after success', [show(poll), loads]);
    poll.destroy();
    let failures = 0;
    const failing = task.watch({
      id: 'f',
      source: {
        mode: 'poll',
        intervalMs: 20,
        load: async () => {
          failures++;
          throw new Error('net');
        },
        retry: { maxAttempts: 2, initialDelayMs: 20, jitter: 0 },
      },
    });
    await sleep(500);
    await step('gives up', [show(failing), failures]);
    failing.retry();
    await sleep(500);
    await step('again by hand', [show(failing), failures]);
    failing.destroy();
    let wrong = 0;
    const other = task.watch({
      id: 'w',
      source: { mode: 'poll', intervalMs: 20, load: async () => (wrong++, { id: 'x', status: 'running' }) },
    });
    await sleep(100);
    await step('a state of another task', [show(other), wrong]);
    other.destroy();
    const count = loads;
    await sleep(100);
    await step('quiet after destroy', loads === count);
  },

  async taskEvents({ sd, step, sleep, setup }) {
    const { task, taskView: show } = sd;
    const item = task.watch({
      id: 'e',
      source: { mode: 'sse', url: '/events', retry: { maxAttempts: 2, initialDelayMs: 30, jitter: 0 } },
    });
    await step('connecting', show(item));
    const [first] = setup.sources;
    first.onopen?.(new Event('open'));
    await step('open', show(item));
    first.onmessage?.(new MessageEvent('message', { data: '{"id":"e","status":"running","progress":10}' }));
    await sleep(20);
    await step('message', show(item));
    first.onmessage?.(new MessageEvent('message', { data: 'broken' }));
    await sleep(20);
    await step('broken message', show(item));
    first.onerror?.(new Event('error'));
    await step('lost', [show(item), setup.sources.length, first.closed]);
    await sleep(150);
    await step('reconnected', [show(item), setup.sources.length]);
    setup.sources.at(-1).onopen?.(new Event('open'));
    setup.sources
      .at(-1)
      .onmessage?.(new MessageEvent('message', { data: '{"id":"e","status":"succeeded","result":1}' }));
    await sleep(20);
    await step('done', [show(item), setup.sources.map(({ closed }) => closed)]);
    item.destroy();
  },

  async unsaved({ sd, step, settle, sleep }) {
    const { unsaved, read } = sd;
    const log = [];
    const watcher = (id, dirty, more = {}) => ({
      id,
      isDirty: dirty,
      save: async () => void log.push('save ' + id),
      reset: async () => void log.push('reset ' + id),
      discard: async () => void log.push('discard ' + id),
      cleanup: () => log.push('cleanup ' + id),
      ...more,
    });
    const state = () => [
      read(unsaved.dirty),
      read(unsaved.registrations).map((item) => [item.id, read(item.dirty), read(item.destroyed)]),
      unsaved.hasChanges(),
      unsaved.hasChanges('s'),
      [...log],
    ];
    const ask = (decision) => ({
      confirm: async ({ reason, scope, message, watchers }) => {
        log.push(['ask', reason, scope, message, watchers.map(({ id }) => id)]);
        return decision;
      },
    });
    await step('nothing', [state(), await unsaved.confirmLeave({ adapter: ask('cancel') })]);
    const one = unsaved.register(watcher('one', false));
    const two = unsaved.register(watcher('two', true, { scope: 's', message: 'Riêng' }));
    await step('two forms', state());
    one.markDirty();
    await step('marked', state());
    one.markPristine();
    await step('pristine', state());
    for (const decision of ['cancel', 'save', 'discard', true, false]) {
      two.markDirty();
      log.length = 0;
      const leave = unsaved.confirmLeave({ adapter: ask(decision), reason: 'navigation' });
      await step('leave: ' + decision, settle(leave));
      await step('after: ' + decision, state());
    }
    two.markDirty();
    one.markDirty();
    log.length = 0;
    await step('leave one scope', settle(unsaved.confirmLeave({ adapter: ask('save'), scope: 's' })));
    await step('after one scope', state());
    for (const run of ['saveAll', 'resetAll', 'discardAll']) {
      log.length = 0;
      one.markDirty();
      two.markDirty();
      await step(run, settle(unsaved[run]()));
      await step('after ' + run, state());
    }
    log.length = 0;
    const fail = async () => {
      throw new Error('no');
    };
    const bad = unsaved.register(watcher('bad', true, { save: fail }));
    await step('a failing save', settle(bad.save()));
    await step('leave with a failing save', settle(unsaved.confirmLeave({ adapter: ask('save') })));
    await step('after a failing save', state());
    const refused = unsaved.register(watcher('refused', true, { save: async () => false }));
    await step('a refused save', [await settle(refused.save()), state()]);
    for (const id of ['one', '']) {
      const again = async () => (unsaved.register(watcher(id, true)), state());
      await step('register again: ' + id, settle(again()));
    }
    for (const item of [one, two, bad, refused]) item.destroy();
    one.destroy();
    await step('destroyed', state());
    await step('mark after destroy', settle((async () => (one.markDirty(), state()))()));
    const bare = unsaved.register({ id: 'bare', isDirty: true });
    await step('without save', settle(bare.save()));
    await step('without discard', [await settle(bare.discard()), read(bare.dirty)]);
    unsaved.register({ id: 'page', isDirty: true });
    await sleep(50);
    const event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(event);
    await step('leaving the page', event.defaultPrevented);
  },
};

export const setups = {
  taskEvents: () => {
    const sources = [];
    window.EventSource = class {
      constructor(url) {
        this.url = url;
        this.closed = false;
        sources.push(this);
      }
      addEventListener(type, listener) {
        this['on' + type] = listener;
      }
      removeEventListener(type) {
        this['on' + type] = null;
      }
      close() {
        this.closed = true;
      }
    };
    window.paritySetup = { sources };
  },
};
