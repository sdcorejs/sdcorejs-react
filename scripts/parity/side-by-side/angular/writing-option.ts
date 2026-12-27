// What an application brings for the editors, the image editor, barcodes, print sheets and the AI chat. Both pages use
// it. A scenario drives the chat and the printer through `window.chat` and `window.printer`.

type Say = (name: string, value?: unknown) => void;
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- a scenario sends plain data
type Data = Record<string, any>;
interface Listener {
  next?(value: unknown): void;
  error?(reason: unknown): void;
  complete?(): void;
}
/** Makes what the adapter of a framework returns: an observable of RxJS, or anything with `subscribe`. */
type Make = (run: (listener: Listener) => () => void) => unknown;

const wait = (ms = 0) => new Promise<void>((done) => setTimeout(done, ms));
/** The same settings give the same object. Another one would start again. */
function keep<T>(make: (settings: Data) => T): (settings?: Data) => T {
  const known = new Map<string, T>();
  return (settings = {}) => {
    const key = JSON.stringify(settings);
    if (!known.has(key)) known.set(key, make(settings));
    return known.get(key)!;
  };
}

const people = [
  { id: 'u1', name: 'Nguyễn An' },
  { id: 'u2', name: 'Trần Bình' },
  { id: 'u3', name: 'Lê Chi' },
];
/** Not a code that can be scanned, but the same on both sides. */
const qr = {
  encode(value: string) {
    if (value === 'fail') throw new Error('too long');
    if (value === 'empty') return [];
    return Array.from({ length: 21 }, (_, row) =>
      Array.from(
        { length: 21 },
        (_, column) => (value.charCodeAt((row * 21 + column) % value.length) + row * column) % 3 === 0,
      ),
    );
  },
};
export const labels = [
  { id: 1, code: 'SO-1042', name: 'Trần Thu Hà' },
  { id: 2, code: 'SO-1045', name: 'Lê Minh Quân' },
  { id: 3, code: 'SO-1046', name: 'Hiên Nhà' },
];
export const assistant = {
  key: 'orders',
  name: 'Mộc',
  intro: 'Tôi đọc được đơn hàng đang mở.',
  teaser: 'Hỏi về đơn hàng',
  capabilities: [
    ...[
      'attach-file',
      'attach-image',
      'mention',
      'choose-tier',
      'cite',
      'ask-back',
      'show-steps',
      'show-table',
    ],
    ...['generate-file', 'propose', 'fill-form'],
  ],
  suggestions: [{ label: 'Tóm tắt đơn hàng' }, { label: 'Dời ngày giao' }],
};

export function writingOption(say: Say, make: Make) {
  const upload = (settings: Data) => async (files: File[]) => {
    say(
      'upload',
      files.map(({ name, type }) => [name, type]),
    );
    await wait(settings['delay']);
    if (settings['upload'] === 'fail') throw new Error('offline');
    return files.map(({ name }) => ({ idOrKey: 'id-' + name, name, cdn: 'https://example.test/' + name }));
  };
  const editor = keep((settings) => ({
    imageConfig: {
      ...settings['imageConfig'],
      ...(settings['upload'] && { uploadFn: upload(settings) }),
    },
  }));
  const mini = keep((settings) => ({
    outputFormat: settings['format'],
    placeholder: settings['placeholder'],
    maxHeight: settings['maxHeight'],
    enableMention: settings['mention'] ?? false,
    mentionConfig: {
      feeds: [
        {
          marker: '@',
          feed: settings['remote']
            ? async (query: string) => {
                say('query', query);
                await wait(60);
                return people.filter(({ name }) => name.toLowerCase().includes(query.toLowerCase()));
              }
            : people,
        },
        { marker: '#', feed: ['#gap', '#kho'], minimumCharacters: 1 },
      ],
    },
    onChange: (value: string) => say('optionChange', value),
    onMentionSelect: (item: Data) => say('mention', { ...item }),
  }));

  let closed = () => {};
  const printer = {
    print: () => say('print'),
    onAfterPrint: (done: () => void) => {
      closed = done;
      return () => (closed = () => {});
    },
  };

  // The backend of the chat. Everything that is asked waits for an answer of the scenario.
  let reply: Listener | undefined;
  let file: Listener | undefined;
  const once = (value: () => unknown) =>
    make((listener) => {
      const answer = value();
      if (answer instanceof Error) listener.error?.(answer);
      else if (answer !== undefined) {
        listener.next?.(answer);
        listener.complete?.();
      }
      return () => {};
    });
  const chat = {
    sessions: [] as unknown,
    loads: {} as Record<string, unknown>,
    mentions: [] as unknown,
    next: (...events: unknown[]) => events.forEach((event) => reply?.next?.(event)),
    done: () => reply?.complete?.(),
    fail: () => reply?.error?.(new Error('offline')),
    file: {
      next: (event: unknown) => file?.next?.(event),
      done: () => file?.complete?.(),
      fail: () => file?.error?.(new Error('offline')),
    },
  };
  const answer = (name: string, value: unknown) =>
    make((listener) => {
      reply = listener;
      say(name, value);
      return () => (reply = undefined);
    });
  const adapter = {
    send: (request: Data) =>
      answer('send', {
        text: request['text'],
        tier: request['tier'],
        key: request['sessionKey'],
        profile: request['profileKey'],
        context: request['context'].map((item: Data) => item['id']),
        files: request['attachments'].map((item: Data) => item['name']),
        ...(request['choiceId'] && { choice: request['choiceId'] }),
        ...(request['answers'] && { answers: request['answers'] }),
        ...(request['pins']?.length && { pins: request['pins'].map((pin: Data) => pin['id']) }),
      }),
    resume: (_request: string, last?: string) => answer('resume', last ?? null),
    stop: () => say('stop'),
    sessions: (key: string) => {
      say('sessions', key);
      return once(() => chat.sessions);
    },
    load: (id: string) => {
      say('load', id);
      return once(() => chat.loads[id]);
    },
    closeSession: () => {
      say('close');
      return once(() => null);
    },
    mention: (query: string) => {
      say('asked', query);
      return once(() => chat.mentions);
    },
    upload: ({ name }: File) =>
      make((listener) => {
        file = listener;
        say('file', name);
        return () => (file = undefined);
      }),
  };
  Object.assign(globalThis, { chat, printer: { close: () => closed() }, pictures: {} });

  /** What the page answers when changes shall go into the form. */
  const complete = (event: Data, answer: string) => {
    const keys = event['changes'].map((change: Data) => change['key']);
    say('changes', { keys, force: event['force'] });
    const results = keys.map((key: string, index: number) => ({
      key,
      ok: index > 0,
      reason: index ? undefined : 'Đã khóa',
    }));
    if (answer === 'late') event['complete'](wait(80).then(() => true));
    else if (answer !== 'nothing') event['complete'](answer === 'part' ? results : answer !== 'refuse');
  };
  return {
    ...{ editor, mini, printer, adapter, complete, qr, labels, assistant },
    /** A picture that the scenario has drawn. */
    picture: (name?: string): Blob | null =>
      name ? ((globalThis as unknown as { pictures: Record<string, Blob> }).pictures[name] ?? null) : null,
  };
}
