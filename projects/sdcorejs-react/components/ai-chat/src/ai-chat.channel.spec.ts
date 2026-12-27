// Ported from SDCoreJS Angular v19 at 085d4788d (components/ai-chat/src/ai-chat.store.spec), MIT.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AiChatStore, keyOf, maskSecrets, type AiChatChannel } from './ai-chat.channel.js';
import {
  DEFAULT_AI_CHAT_CONFIG,
  type SdAiAsk,
  type SdAiPin,
  type SdAiProposal,
  type SdAiSession,
  type SdAiStreamEvent,
} from './ai-chat.model.js';
import { fakeAdapter, pdf, profile, secret, Source } from './ai-chat.testing.js';

const options = { profile, context: [], tier: 'standard', notice: null } as const;

let backend: ReturnType<typeof fakeAdapter>;
let store: AiChatStore;
const open = (key: string, changes: Partial<typeof DEFAULT_AI_CHAT_CONFIG> = {}) =>
  store.channel(key, backend.adapter, { ...DEFAULT_AI_CHAT_CONFIG, ...changes });
const now = (channel: AiChatChannel) => channel.state.value;
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);

beforeEach(() => {
  backend = fakeAdapter();
  store = new AiChatStore();
});
afterEach(() => vi.useRealTimers());

describe('AiChatChannel', () => {
  it('masks secrets in the request, the history and every retry', () => {
    const channel = open('record:1');
    const text = [
      secret('mật khẩu', 'thử-nghiệm', ': '),
      `${secret('token', 'sample')} and ${secret('api key', '"another secret"', ' ')}`,
    ].join(', ');
    expect(maskSecrets(text)).toBe('mật khẩu: ••••••, token=•••••• and api key ••••••');
    channel.setDraft(text);
    expect(channel.send(options)).toBe(true);
    const first = backend.request();
    expect(first.text).toBe(maskSecrets(text));
    expect(now(channel).messages[0]!.masked).toBe(true);
    expect(JSON.stringify(now(channel).messages)).not.toContain('another secret');
    channel.stop();
    expect(channel.retry(channel.lastAnswer!.id, null)).toBe(true);
    const second = backend.request();
    expect(second).toEqual({ ...first, requestId: second.requestId });
    expect(second.requestId).not.toBe(first.requestId);
  });

  it('updates steps, appends to a text and keeps the answer when it is stopped', () => {
    const channel = open('record:1');
    channel.send({ ...options, text: 'Summarize' });
    const reply = backend.replies[0]!;
    const items = ['Read', 'Compare'];
    reply.next(
      { type: 'steps', items, current: 0 },
      { kind: 'part', id: 'body', part: { type: 'text', markdown: 'A' } },
      { type: 'steps', items, current: 1 },
      { kind: 'part', id: 'body', append: true, part: { type: 'text', markdown: 'B' } },
    );
    channel.setDraft('The next one');
    expect(channel.send(options)).toBe(false);
    channel.stop();
    reply.next({ type: 'text', markdown: 'Too late' });
    expect(channel.lastAnswer).toMatchObject({
      status: 'stopped',
      parts: [
        { type: 'steps', current: 1, items },
        { type: 'text', markdown: 'AB' },
      ],
    });
    expect(now(channel).draft).toBe('The next one');
    expect(backend.adapter.stop).toHaveBeenCalledExactlyOnceWith(backend.request().requestId);
    expect(reply.isStopped).toBe(true);
    expect(backend.adapter.send.mock.lastCall![1].aborted).toBe(true);
  });

  it('keeps what came before a failure and tries again without another question', () => {
    const channel = open('record:1');
    channel.send({ ...options, text: 'Summarize' });
    backend.replies[0]!.next({ type: 'text', markdown: 'One part' });
    backend.replies[0]!.error();
    const answer = channel.lastAnswer!;
    expect(answer.status).toBe('error');
    expect(answer.parts.map(({ type }) => type)).toEqual(['text', 'error']);
    expect(channel.retry(answer.id, null)).toBe(true);
    backend.replies[1]!.next({ type: 'text', markdown: 'Done' }, { kind: 'done', followups: ['And then?'] });
    expect(now(channel).messages).toHaveLength(2);
    expect(channel.lastAnswer!.followups).toEqual(['And then?']);
  });

  it('reads an async generator and tells it to stop', async () => {
    const channel = open('record:1');
    let isClosed = false;
    backend.adapter.send.mockImplementation(async function* (): AsyncGenerator<SdAiStreamEvent> {
      try {
        yield { type: 'text', markdown: 'A' };
        yield { type: 'text', markdown: 'B' };
        await new Promise(() => undefined);
      } finally {
        isClosed = true;
      }
    });
    channel.send({ ...options, text: 'Hi' });
    await vi.waitFor(() => expect(channel.lastAnswer!.parts).toHaveLength(2));
    expect(now(channel).running).toBe(true);
    channel.stop();
    expect(backend.adapter.send.mock.lastCall![1].aborted).toBe(true);
    // A generator that waits hears of it when it goes on, so `signal` is what ends a request.
    expect(isClosed).toBe(false);
  });

  it('ends with the generator, and with an error when it throws', async () => {
    const channel = open('record:1');
    backend.adapter.send.mockImplementationOnce(async function* (): AsyncGenerator<SdAiStreamEvent> {
      yield { type: 'text', markdown: 'A' };
    });
    channel.send({ ...options, text: 'Hi' });
    await vi.waitFor(() => expect(channel.lastAnswer!.status).toBe('done'));
    backend.adapter.send.mockImplementationOnce(async function* (): AsyncGenerator<SdAiStreamEvent> {
      yield { type: 'text', markdown: 'B' };
      throw new Error('offline');
    });
    channel.send({ ...options, text: 'Again' });
    await vi.waitFor(() => expect(channel.lastAnswer!.status).toBe('error'));
    expect(channel.lastAnswer!.parts.map(({ type }) => type)).toEqual(['text', 'error']);
  });

  it('closes old choices, and does not write again what the page has a draft of', async () => {
    const channel = open('record:1');
    channel.send({ ...options, text: 'Update' });
    const choice = { id: 'new', label: 'Take the new one' };
    backend.replies[0]!.next({ type: 'choices', question: 'Which one?', options: [choice] });
    backend.replies[0]!.complete();
    const first = channel.lastAnswer!;
    expect(channel.pickChoice(first.id, choice, options)).toBe(true);
    expect(backend.request()).toMatchObject({ text: choice.label, choiceId: 'new' });
    const proposal: SdAiProposal = {
      type: 'proposal',
      id: 'p',
      title: 'Edit',
      changes: [{ key: 'amount', label: 'Price', from: '1', to: '2' }],
    };
    backend.replies[1]!.next(proposal);
    backend.replies[1]!.complete();
    const { id } = channel.lastAnswer!;
    expect(channel.pickChoice(first.id, choice, options)).toBe(false);
    expect(channel.canRegenerate(first.id)).toBe(false);

    let answer!: (value: boolean) => void;
    const result = new Promise<boolean>((resolve) => (answer = resolve));
    channel.changeProposal(id, proposal, 'apply', proposal.changes, (complete) => complete(result));
    expect(channel.regenerate(id, null)).toBe(false);
    answer(true);
    await vi.waitFor(() => expect(channel.proposalState(id, 'p')).toBe('used'));
    await vi.waitFor(() => expect(now(channel).details.pending.size).toBe(0));
    expect(channel.canRegenerate(id)).toBe(false);
    channel.setProposal(id, 'p', 'undone');
    expect(channel.canRegenerate(id)).toBe(true);
  });

  it('waits for uploads, refuses large files and sends a file without a text', () => {
    const channel = open('record:1');
    channel.addAttachment(
      new File([new Uint8Array(11 * 1024 * 1024)], 'large.pdf', { type: 'application/pdf' }),
    );
    channel.addAttachment(pdf());
    channel.addAttachment(new File(['x'], 'tool.exe'));
    expect(now(channel).attachments.map(({ status, error }) => error ?? status)).toEqual([
      'size',
      'uploading',
      'type',
    ]);
    expect(backend.adapter.upload).toHaveBeenCalledOnce();
    expect(channel.send({ ...options, text: 'This file' })).toBe(false);
    backend.uploads[0]!.next({ kind: 'progress', progress: 0.5 }, { kind: 'done', id: 'doc-1' });
    expect(channel.send(options)).toBe(true);
    expect(backend.request().text).toBe('');
    expect(backend.request().attachments.map(({ id }) => id)).toEqual(['doc-1']);
    expect(now(channel).attachments).toEqual([]);
  });

  it('takes so many images for one message', () => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('/a.png');
    const channel = open('record:1', { maxImages: 1 });
    const image = new File(['x'], 'a.png', { type: 'image/png' });
    expect(channel.addAttachment(image)).toBeUndefined();
    expect(channel.addAttachment(image)).toBe('limit');
    expect(now(channel).attachments).toHaveLength(1);
  });

  it('stops an upload whose file is taken away', () => {
    const channel = open('record:1');
    channel.addAttachment(pdf());
    channel.removeAttachment(now(channel).attachments[0]!.id);
    expect(backend.uploads[0]!.isStopped).toBe(true);
    expect(backend.adapter.upload.mock.lastCall![1].aborted).toBe(true);
    expect(now(channel).attachments).toEqual([]);
  });

  it('keeps a draft for each key, and stops and keeps the answer before a new conversation', () => {
    const first = open('record:1');
    const second = open('record:2');
    expect(open('record:1')).toBe(first);
    first.send({ ...options, text: 'The one before' });
    const id = now(first).sessionId;
    second.setDraft('Another record');
    first.newSession();
    expect(now(first).messages).toEqual([]);
    expect(now(second).draft).toBe('Another record');
    expect(now(first).sessions[0]).toMatchObject({ id, label: 'The one before' });
    first.openSession(id);
    expect(first.lastAnswer!.status).toBe('stopped');
  });

  it('goes on with a lost answer, drops what came twice and applies a patch', async () => {
    vi.useFakeTimers();
    const resume = vi.fn(async function* (): AsyncGenerator<SdAiStreamEvent> {
      yield { kind: 'part', eventId: 'a', part: { type: 'text', markdown: 'twice' } };
      yield { kind: 'patch', eventId: 'b', index: 0, part: { markdown: 'AB' } };
      yield { kind: 'done' };
    });
    backend.adapter.resume = resume;
    const channel = open('resume');
    channel.send({ ...options, text: 'Hi' });
    backend.replies[0]!.next(
      { kind: 'part', eventId: 'a', part: { type: 'text', markdown: 'A' } },
      { kind: 'status', status: 'reconnecting' },
    );
    expect(now(channel)).toMatchObject({ running: true, streamStatus: 'reconnecting' });
    await wait(999);
    expect(resume).not.toHaveBeenCalled();
    await wait(1);
    expect(resume).toHaveBeenCalledExactlyOnceWith(backend.request().requestId, 'a', expect.any(AbortSignal));
    expect(channel.lastAnswer!.parts).toEqual([{ type: 'text', markdown: 'AB' }]);
    expect(now(channel)).toMatchObject({ running: false, streamStatus: null });
    expect(backend.adapter.send).toHaveBeenCalledOnce();
  });

  it('waits longer each time and gives up in the end, also when nothing answers', async () => {
    vi.useFakeTimers();
    const resume = vi
      .fn<NonNullable<typeof backend.adapter.resume>>(() => new Source<SdAiStreamEvent>().stream)
      .mockImplementationOnce(() => {
        throw new Error('offline');
      });
    backend.adapter.resume = resume;
    const channel = open('timeout', { reconnectTimeoutMs: 5000 });
    channel.send({ ...options, text: 'Hi' });
    backend.replies[0]!.next({ type: 'text', markdown: 'kept' });
    backend.replies[0]!.error();
    await wait(1000);
    expect(resume).toHaveBeenCalledTimes(1);
    await wait(1999);
    expect(resume).toHaveBeenCalledTimes(1);
    await wait(1);
    expect(resume).toHaveBeenCalledTimes(2);
    await wait(2000);
    expect(channel.lastAnswer!.status).toBe('error');
    expect(channel.lastAnswer!.parts.map(({ type }) => type)).toEqual(['text', 'error']);
    expect(resume.mock.lastCall![2].aborted).toBe(true);
    // The user does not wait for it.
    channel.send({ ...options, text: 'Again' });
    backend.replies[1]!.error();
    channel.stop();
    await wait(30_000);
    expect(resume).toHaveBeenCalledTimes(2);
    expect(channel.lastAnswer!.status).toBe('stopped');
  });

  it('wants the required answers, and masks what was typed in them', () => {
    const channel = open('ask', { maxChars: 8 });
    const ask: SdAiAsk = {
      type: 'ask',
      id: 'q',
      questions: [
        { key: 'owner', question: 'Owner?', short: 'Owner', options: [], allowOther: true },
        { key: 'optional', question: 'Extra?', options: [], required: false },
      ],
    };
    channel.send({ ...options, text: 'question' });
    backend.replies[0]!.next(ask);
    backend.replies[0]!.complete();
    const { id } = channel.lastAnswer!;
    channel.setAnswer(id, ask, { questionKey: 'owner', otherText: '  ' });
    expect(channel.submitAnswers(id, ask, options)).toBe(false);
    channel.setAnswer(id, ask, { questionKey: 'owner', otherText: secret('token', 'sample') });
    channel.setDraft('next');
    channel.addAttachment(pdf('notes.pdf'));
    expect(channel.submitAnswers(id, ask, options)).toBe(true);
    // The draft waits for the next message, with its file.
    expect(now(channel).draft).toBe('next');
    expect(channel.uploading).toBe(true);
    backend.uploads[0]!.next({ kind: 'done', id: 'draft' });
    expect(now(channel).attachments[0]!.uploaded?.id).toBe('draft');
    const request = backend.request();
    expect(request.attachments).toEqual([]);
    expect(request.answers).toEqual([{ questionKey: 'owner', otherText: 'token=••••••' }]);
    expect(request.text).toBe('Owner: token=••••••');
    expect(now(channel).details.answers.get(keyOf(id, 'q'))).toEqual(request.answers);
    expect(channel.submitAnswers(id, ask, options)).toBe(false);
    channel.stop();
    channel.retry(channel.lastAnswer!.id, null);
    expect(backend.request().answers).toEqual(request.answers);
  });

  it('keeps pinned objects and a limit with their conversation', () => {
    const channel = open('quota');
    const session = now(channel).sessionId;
    const pin: SdAiPin = { id: 'p', kind: 'file', label: 'Plan' };
    channel.pin(pin);
    channel.send({ ...options, text: 'quota', author: { id: 'me', name: 'Alex' } });
    expect(backend.request().pins).toEqual([pin]);
    expect(now(channel).messages[0]!.author?.id).toBe('me');
    backend.replies[0]!.next({ type: 'limit', code: 'quota', text: 'No credits' });
    backend.replies[0]!.complete();
    expect(channel.send({ ...options, text: 'new' })).toBe(false);
    expect(channel.regenerate(channel.lastAnswer!.id, null)).toBe(false);
    channel.newSession();
    expect(now(channel).details).toMatchObject({ pins: [], limit: null });
    channel.openSession(session);
    expect(now(channel).details).toMatchObject({ pins: [pin], limit: { code: 'quota' } });
    channel.clearLimit();
    expect(channel.send({ ...options, text: 'new' })).toBe(true);
    channel.unpin(pin);
    expect(now(channel).details.pins).toEqual([]);
  });

  it('shares a conversation under the same rules only', () => {
    const plain = open('same', { maskSecrets: false });
    const safe = open('same');
    const { shortcuts } = DEFAULT_AI_CHAT_CONFIG;
    expect(open('same', { shortcuts: { ...shortcuts } })).toBe(safe);
    expect(plain).not.toBe(safe);
    expect(store.channel('same', fakeAdapter().adapter)).not.toBe(safe);
    expect(store.channel('same', null)).toBe(store.channel('same', null));
    plain.send({ ...options, text: secret('token', 'first') });
    safe.send({ ...options, text: secret('token', 'second') });
    expect(backend.request().text).toBe('token=••••••');
    expect(JSON.stringify(now(safe).messages)).not.toContain('first');
  });

  it('takes the limit of a loaded conversation from the backend', () => {
    const channel = open('remote');
    const quota = { type: 'limit', code: 'quota', text: 'Limit' } as const;
    const base: Omit<SdAiSession, 'id'> = {
      label: 'Old',
      updatedAt: '',
      messages: [{ id: 'm', role: 'ai', status: 'done', createdAt: '', parts: [quota] }],
    };
    const isOpen = ([undefined, null, { ...quota, lockInput: false }, quota] as const).map((limit, index) => {
      backend.adapter.load.mockImplementation((id) => ({ ...base, id, limit }));
      channel.openSession('remote-' + index);
      expect(now(channel).messages).toHaveLength(1);
      return channel.canSend({ text: 'go', notice: null });
    });
    expect(isOpen).toEqual([false, true, true, false]);
  });

  it('forgets a conversation that is still on its way when another one opens', async () => {
    const channel = open('remote');
    let answer!: (value: SdAiSession) => void;
    backend.adapter.load.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    channel.openSession('slow');
    expect(now(channel).loading).toBe(true);
    expect(channel.send({ ...options, text: 'Hi' })).toBe(false);
    channel.newSession();
    expect(backend.adapter.load.mock.lastCall![1].aborted).toBe(true);
    answer({ id: 'slow', label: 'Slow', updatedAt: '', messages: [] });
    await Promise.resolve();
    expect(now(channel)).toMatchObject({ loading: false });
    expect(now(channel).sessionId).not.toBe('slow');
  });

  it('starts a proposal afresh when the answer is written again', async () => {
    const channel = open('replay');
    channel.send({ ...options, text: 'review' });
    const changes = [{ key: 'old', label: 'Old', from: '', to: '1' }];
    const proposal: SdAiProposal = { type: 'proposal', id: 'p', title: 'Review', changes };
    backend.replies[0]!.next(proposal);
    backend.replies[0]!.complete();
    const message = channel.lastAnswer!;
    const key = keyOf(message.id, 'p');
    channel.toggleChange(message, proposal, 'old');
    channel.changeProposal(message.id, proposal, 'apply', changes, (complete) => complete([]));
    await vi.waitFor(() =>
      expect(now(channel).details.results.get(key)).toEqual([{ key: 'old', ok: false }]),
    );
    await vi.waitFor(() => expect(now(channel).details.pending.size).toBe(0));
    expect(now(channel).details.selection.get(key)).toEqual([]);
    expect(channel.regenerate(message.id, null)).toBe(true);
    backend.replies[1]!.next(proposal);
    expect(now(channel).details.selection.has(key)).toBe(false);
    expect(now(channel).details.results.has(key)).toBe(false);
  });

  it('counts the changes that the page took, one by one', async () => {
    const channel = open('partial');
    channel.send({ ...options, text: 'review' });
    const change = (key: string) => ({ key, label: key, from: '', to: '1' });
    const changes = [change('a'), change('b'), change('c')];
    const proposal: SdAiProposal = { type: 'proposal', id: 'p', title: 'Review', changes };
    backend.replies[0]!.next(proposal);
    backend.replies[0]!.complete();
    const { id } = channel.lastAnswer!;
    const key = keyOf(id, 'p');
    const settled = () => vi.waitFor(() => expect(now(channel).details.pending.size).toBe(0));
    const answer = Promise.resolve([
      { key: 'a', ok: true },
      { key: 'b', ok: false, reason: 'locked' },
    ]);
    channel.changeProposal(id, proposal, 'apply', changes, (complete) => complete(answer));
    await settled();
    expect(
      now(channel)
        .details.applied.get(key)!
        .map((item) => item.key),
    ).toEqual(['a']);
    // One that the page did not mention was refused.
    expect(now(channel).details.results.get(key)).toEqual([
      { key: 'a', ok: true },
      { key: 'b', ok: false, reason: 'locked' },
      { key: 'c', ok: false },
    ]);
    const undone = vi.fn();
    channel.changeProposal(id, proposal, 'undo', [change('a')], (complete) => complete(false), undone);
    await settled();
    expect(channel.proposalState(id, 'p')).toBe('used');
    channel.changeProposal(id, proposal, 'undo', [change('a')], (complete) => complete(true), undone);
    await settled();
    expect(channel.proposalState(id, 'p')).toBe('undone');
    expect(undone).toHaveBeenCalledOnce();
  });

  it('files a late answer of the page with the conversation that asked', async () => {
    const channel = open('late');
    channel.send({ ...options, text: 'review' });
    const changes = [{ key: 'a', label: 'A', from: '', to: '1' }];
    const proposal: SdAiProposal = { type: 'proposal', id: 'p', title: 'Review', changes };
    backend.replies[0]!.next(proposal);
    backend.replies[0]!.complete();
    const { id } = channel.lastAnswer!;
    const session = now(channel).sessionId;
    let answer!: (value: boolean) => void;
    const result = new Promise<boolean>((resolve) => (answer = resolve));
    channel.changeProposal(id, proposal, 'apply', changes, (complete) => complete(result));
    channel.newSession();
    answer(true);
    await vi.waitFor(() => {
      channel.openSession(session);
      expect(channel.proposalState(id, 'p')).toBe('used');
    });
    channel.setDrafts('saved');
    expect(channel.proposalState(id, 'p')).toBe('saved');
  });

  it('asks the page for more once, and again when the page could not do it', async () => {
    const channel = open('more');
    channel.send({ ...options, text: 'quota' });
    const action = { id: 'ask', label: 'Ask for more' };
    backend.replies[0]!.next({ type: 'limit', code: 'quota', text: 'No credits', action });
    backend.replies[0]!.complete();
    const { id } = channel.lastAnswer!;
    const key = keyOf(id, 'ask');
    const state = () => now(channel).details.limitActions.get(key);
    // A page that does not answer.
    channel.requestLimitAction(id, 'ask', () => undefined);
    expect(state()).toBe('pending');
    await vi.waitFor(() => expect(state()).toBeUndefined());
    const tell = vi.fn((complete: (result: Promise<boolean>) => void) => complete(Promise.resolve(true)));
    channel.requestLimitAction(id, 'ask', tell);
    channel.requestLimitAction(id, 'ask', tell);
    await vi.waitFor(() => expect(state()).toBe('done'));
    expect(tell).toHaveBeenCalledOnce();
  });

  it('puts the conversations of this visit into the list of the backend', async () => {
    const channel = open('list');
    channel.send({ ...options, text: 'Newest' });
    channel.newSession();
    const old = { id: 'old', label: 'Old', updatedAt: '2020-01-01' };
    backend.adapter.sessions.mockReturnValue(Promise.resolve([old]));
    channel.refreshSessions();
    await vi.waitFor(() =>
      expect(now(channel).sessions.map(({ label }) => label)).toEqual(['Newest', 'Old']),
    );
    expect(backend.adapter.sessions).toHaveBeenLastCalledWith('list');
  });

  it('closes the conversation on the backend', () => {
    const channel = open('close');
    channel.closeSession();
    expect(backend.adapter.closeSession).not.toHaveBeenCalled();
    channel.send({ ...options, text: 'Hi' });
    backend.replies[0]!.next({ kind: 'done' });
    channel.closeSession();
    expect(backend.adapter.closeSession).toHaveBeenCalledExactlyOnceWith(now(channel).sessionId);
    expect(now(channel).sessions[0]!.closed).toBe(true);
  });

  it('sends nothing without a connection, and marks an upload without an answer', () => {
    const channel = open('record:1');
    const offline = { kind: 'offline', text: 'No connection' } as const;
    expect(channel.send({ ...options, text: 'A', notice: offline })).toBe(false);
    channel.addAttachment(pdf());
    backend.uploads[0]!.complete();
    expect(now(channel).attachments[0]).toMatchObject({ status: 'error', error: 'upload' });
    expect(now(channel).running).toBe(false);
    expect(store.channel('nobody', null).send({ ...options, text: 'A' })).toBe(false);
  });
});
