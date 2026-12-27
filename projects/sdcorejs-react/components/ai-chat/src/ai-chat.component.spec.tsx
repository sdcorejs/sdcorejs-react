import '@testing-library/jest-dom/vitest';
import { createRef, StrictMode, type ReactNode } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ConfigProvider } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SdCoreProvider, SdNavigationProvider } from '../../../core/index.js';
import {
  SdAiChat,
  SdAiChatProvider,
  SdAiDraftField,
  type SdAiChatHandle,
  type SdAiChatProps,
  type SdAiChatProviderProps,
  type SdAiMentionItem,
  type SdAiProposal,
  type SdAiStreamEvent,
} from '../index.js';
import { fakeAdapter, pdf, profile } from './ai-chat.testing.js';

let backend: ReturnType<typeof fakeAdapter>;

const inEnglish = (children: ReactNode) => (
  <StrictMode>
    <SdCoreProvider configuration={{ language: 'en' }}>
      <ConfigProvider theme={{ token: { motion: false } }}>
        <SdNavigationProvider url="/contracts/7" onNavigate={() => undefined}>
          {children}
        </SdNavigationProvider>
      </ConfigProvider>
    </SdCoreProvider>
  </StrictMode>
);
function show(props: Partial<SdAiChatProps> = {}, provider: SdAiChatProviderProps = {}) {
  const element = (more: Partial<SdAiChatProps>) =>
    inEnglish(
      <SdAiChatProvider adapter={backend.adapter} {...provider}>
        <SdAiChat profile={profile} {...props} {...more} />
      </SdAiChatProvider>,
    );
  const view = render(element({}));
  return { ...view, update: (more: Partial<SdAiChatProps>) => view.rerender(element(more)) };
}

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const press = (name: string | RegExp) => fireEvent.click(button(name));
const log = () => screen.getByRole('log');
const field = () => screen.getByRole('textbox', { name: /^Message Lumi|^Ask Lumi/ });
const flush = () => act(async () => undefined);
/** Puts a text into the field with the caret at its end, as a user does. */
function type(text: string) {
  fireEvent.change(field(), { target: { value: text, selectionStart: text.length } });
}
function ask(text = 'Hi') {
  type(text);
  fireEvent.keyDown(field(), { key: 'Enter' });
}
/** Lets the assistant answer the last question. */
async function answer(...events: SdAiStreamEvent[]) {
  await act(async () => {
    const reply = backend.replies.at(-1)!;
    reply.next(...events);
    reply.complete();
  });
}
const part = (name: string) => log().querySelector<HTMLElement>(`[data-part='${name}']`)!;

const proposal: SdAiProposal = {
  type: 'proposal',
  id: 'p',
  title: 'New terms',
  changes: [
    { key: 'amount', label: 'Amount', from: '100', to: '120' },
    { key: 'note', label: 'Note', from: '', to: 'Paid monthly', op: 'add', selected: false },
  ],
};

beforeEach(() => {
  backend = fakeAdapter();
  localStorage.clear();
  // The test page is narrow, where the panel starts folded.
  localStorage.setItem('sd.aiChat.contracts', 'false');
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('SdAiChat', () => {
  it('welcomes the user and sends a suggestion with what is open', async () => {
    const context = [
      { kind: 'contract', id: '118', label: 'Contract 118' },
      { kind: 'customer', id: '4', label: 'Alex' },
    ];
    show({ context });
    const panel = screen.getByRole('complementary', { name: 'Lumi' });
    expect(panel).toHaveTextContent('Viewing Contract 118 · +1');
    expect(log()).toHaveTextContent('Hi, I’m Lumi. I can read the open contract.');
    press('Summarize the contract');
    expect(backend.request()).toMatchObject({
      text: 'Summarize the contract',
      sessionKey: 'contracts',
      tier: 'standard',
      context,
    });
    expect(log()).toHaveAttribute('aria-busy', 'true');
    expect(within(log()).getByRole('status')).toHaveTextContent('Working');
    expect(button('Stop')).toBeVisible();
    await answer({ type: 'text', markdown: 'It ends in May.' }, { kind: 'done', followups: ['Why in May?'] });
    expect(log()).toHaveAttribute('aria-busy', 'false');
    expect(within(log()).queryByRole('status')).toBeNull();
    press('Why in May?');
    expect(backend.request().text).toBe('Why in May?');
  });

  it('sends with Enter, but not with Shift or while a word is being composed', () => {
    show();
    type('Xin chào');
    fireEvent.keyDown(field(), { key: 'Enter', shiftKey: true });
    fireEvent.keyDown(field(), { key: 'Enter', isComposing: true });
    fireEvent.keyDown(field(), { key: 'Enter', keyCode: 229 });
    expect(backend.adapter.send).not.toHaveBeenCalled();
    fireEvent.keyDown(field(), { key: 'Enter' });
    expect(backend.request().text).toBe('Xin chào');
    expect(field()).toHaveValue('');
  });

  it('shows an answer as text, with sources and a table', async () => {
    const copy = vi.fn<(text: string) => Promise<void>>(() => Promise.resolve());
    vi.stubGlobal(
      'navigator',
      Object.create(navigator, { clipboard: { value: { writeText: copy } } }) as Navigator,
    );
    const onSourceClick = vi.fn();
    show({ onSourceClick });
    ask();
    await answer(
      { type: 'text', markdown: '<img src=x> **Bold** [In](/help)\n```\nconst a = 1;\n```', citations: [1] },
      {
        type: 'table',
        head: ['Item', 'Price'],
        rows: [['Desk', '12']],
        cellTone: [['default', 'danger']],
      },
      {
        type: 'sources',
        items: [
          { n: 1, label: 'Web', href: 'https://example.com' },
          { n: 2, label: 'Bad', href: 'javascript:alert(1)' },
          { n: 3, label: 'Clause 4', ref: { clause: 4 } },
        ],
      },
    );
    expect(log().querySelector('img')).toBeNull();
    expect(log().querySelector('strong')).toHaveTextContent('Bold');
    expect(log().querySelector('sup')).toHaveTextContent('1');
    expect(within(log()).getByRole('link', { name: 'In' })).toHaveAttribute('rel', 'noopener noreferrer');
    expect(within(log()).getByRole('region', { name: 'Results table' })).toContainElement(
      screen.getByRole('columnheader', { name: 'Price' }),
    );
    expect(screen.getByRole('cell', { name: '12' })).toHaveAttribute('data-tone', 'danger');
    expect(within(log()).getByRole('link', { name: '1 Web' })).toBeVisible();
    // An unsafe address is neither a link nor a button.
    expect(within(part('sources')).getByText('Bad').closest('a, button')).toBeNull();
    press('3 Clause 4');
    expect(onSourceClick).toHaveBeenCalledWith({
      messageId: expect.any(String) as string,
      source: { n: 3, label: 'Clause 4', ref: { clause: 4 } },
    });

    const [code, whole] = screen.getAllByRole('button', { name: 'Copy' });
    fireEvent.click(code!);
    expect(await screen.findByText('Copied')).toBeVisible();
    expect(copy).toHaveBeenLastCalledWith('const a = 1;');
    fireEvent.click(whole!);
    await flush();
    expect(copy.mock.lastCall![0]).toContain('Item\tPrice\nDesk\t12');
    expect(copy.mock.lastCall![0]).toContain('[1] Web · https://example.com\n[2] Bad\n[3] Clause 4');
  });

  it('shows only what the profile can, and the text in its place', async () => {
    show({
      profile: { ...profile, capabilities: ['summary' as 'cite'] },
      blocks: { summary: (data) => <em>{String(data)}</em>, other: () => 'hidden' },
    });
    ask();
    await answer(
      { type: 'table', head: ['A'], rows: [['1']], fallbackText: 'A is 1' },
      { type: 'sources', items: [{ n: 1, label: 'Web' }] },
      { type: 'custom', block: 'summary', data: 'Own block' },
      { type: 'custom', block: 'other', data: null, fallbackText: 'Not here' },
    );
    expect(screen.queryByRole('table')).toBeNull();
    expect(part('sources')).toBeNull();
    expect(log()).toHaveTextContent('A is 1');
    expect(part('summary')).toHaveTextContent('Own block');
    expect(log()).toHaveTextContent('Not here');
    expect(log()).not.toHaveTextContent('hidden');
    // Nothing to attach, no "@" and no level to choose.
    expect(screen.queryByRole('button', { name: /Attach|Mention/ })).toBeNull();
    expect(screen.getByRole('img', { name: 'AI level: Standard' })).toBeVisible();
  });

  it('follows the steps and says where it stopped', async () => {
    show();
    ask();
    const reply = backend.replies[0]!;
    const items = ['Read', 'Compare', 'Write'];
    act(() => reply.next({ type: 'steps', items, current: 1 }));
    const steps = button(/^Working · step 2\/3/);
    expect(steps).toHaveAttribute('aria-expanded', 'true');
    expect(log().querySelector('[aria-current=step]')).toHaveTextContent('Compare');
    act(() => reply.next({ kind: 'status', status: 'saving' }));
    // The steps say it already.
    expect(screen.queryByText('Saving the response…')).toBeNull();
    press('Stop');
    expect(button('Stopped after 2 steps')).toHaveAttribute('aria-expanded', 'false');
    expect(log()).toHaveTextContent('Stopped. Your partial response has been kept.');
    press('Retry');
    expect(backend.adapter.send).toHaveBeenCalledTimes(2);
    await answer({ type: 'steps', items, current: 2 });
    expect(button('Completed 3 steps')).toBeVisible();
  });

  it('tries a failed answer again', async () => {
    show();
    ask();
    await answer({ type: 'error', code: 'timeout', text: 'Too slow.', retryable: true });
    expect(part('error')).toHaveTextContent('AI could not respond. Too slow.');
    press('Retry');
    expect(backend.adapter.send).toHaveBeenCalledTimes(2);
    await answer({ type: 'error', code: 'quota', text: '', retryable: true, retryAt: '14:00' });
    expect(part('error')).toHaveTextContent('Your daily AI allowance has been used. Try again after 14:00.');
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
  });

  it('collects feedback with a reason, and takes it back', async () => {
    const onFeedback = vi.fn();
    show({
      onFeedback,
      renderMessageActions: ({ id }) => <button type="button">Save {id && 'reply'}</button>,
    });
    ask();
    await answer({ type: 'text', markdown: 'Yes.' });
    expect(button('Save reply')).toBeVisible();
    press('Unhelpful');
    expect(button('Unhelpful')).toHaveAttribute('aria-pressed', 'true');
    press('Missing sources');
    expect(button('Missing sources')).toHaveAttribute('aria-pressed', 'true');
    expect(onFeedback).toHaveBeenLastCalledWith({
      messageId: expect.any(String) as string,
      value: 'down',
      reason: 'Missing sources',
    });
    press('Unhelpful');
    expect(onFeedback).toHaveBeenLastCalledWith(expect.objectContaining({ value: null }));
    expect(screen.queryByRole('button', { name: 'Missing sources' })).toBeNull();
    press('Regenerate');
    expect(backend.adapter.send).toHaveBeenCalledTimes(2);
  });

  describe('a proposal', () => {
    it('applies the ticked changes, tells what was refused and takes them back', async () => {
      const onApply = vi.fn<NonNullable<SdAiChatProps['onApply']>>(({ complete }) =>
        complete([
          { key: 'amount', ok: true },
          { key: 'note', ok: false, reason: 'locked' },
        ]),
      );
      const onUndo = vi.fn<NonNullable<SdAiChatProps['onUndo']>>(({ complete }) => complete(true));
      const onReveal = vi.fn();
      show({ onApply, onUndo, onReveal });
      ask();
      await answer(proposal);
      const box = screen.getByRole('region', { name: 'New terms · 2 changes' });
      const [amount, note] = within(box).getAllByRole('checkbox');
      expect(amount).toBeChecked();
      expect(note).not.toBeChecked();
      expect(button('Apply 1 changes')).toBeEnabled();
      fireEvent.click(amount!);
      expect(button('Apply 0 changes')).toBeDisabled();
      fireEvent.click(amount!);
      fireEvent.click(note!);
      press('Show on page: Note');
      expect(onReveal).toHaveBeenCalledWith(expect.objectContaining({ proposalId: 'p', key: 'note' }));

      press('Apply all (2)');
      await flush();
      expect(onApply.mock.lastCall![0]).toMatchObject({ proposalId: 'p', force: false });
      expect(onApply.mock.lastCall![0].changes.map(({ key }) => key)).toEqual(['amount', 'note']);
      expect(box).toHaveTextContent('Could not apply: locked');
      expect(box).toHaveTextContent('Applied to the draft.');
      expect(within(box).queryByRole('checkbox')).toBeNull();
      press('Undo');
      await flush();
      expect(onUndo.mock.lastCall![0].changes.map(({ key }) => key)).toEqual(['amount']);
      expect(box).toHaveAttribute('data-state', 'undone');
      expect(screen.getByText('Undone')).toBeVisible();
    });

    it('asks again when the page has changed', async () => {
      const onApply = vi.fn<NonNullable<SdAiChatProps['onApply']>>(({ complete }) => complete(true));
      show({ onApply, pageActions: { currentValue: () => '90' } });
      ask();
      await answer(proposal);
      press('Apply 1 changes');
      expect(onApply).not.toHaveBeenCalled();
      expect(screen.getByRole('alert')).toHaveTextContent('has changed since');
      // The button takes no second press right after the first one.
      await act(() => new Promise((resolve) => setTimeout(resolve, 320)));
      press('Apply anyway');
      await flush();
      expect(onApply.mock.lastCall![0].force).toBe(true);
      expect(screen.queryByRole('alert')).toBeNull();
    });

    it('is skipped and comes back', async () => {
      show();
      ask();
      await answer(proposal);
      press('Skip');
      expect(log()).toHaveTextContent('Suggestion skipped');
      press('Review again');
      expect(button('Skip')).toBeVisible();
    });

    it('leads to its own page, and not to an unsafe one', async () => {
      const onApply = vi.fn();
      show({ onApply });
      ask();
      await answer({ ...proposal, targetRoute: '/contracts/8', targetLabel: 'Contract 8' });
      expect(screen.getByRole('link', { name: 'Open Contract 8 to apply' })).toHaveAttribute(
        'href',
        '/contracts/8',
      );
      expect(screen.queryByRole('button', { name: /^Apply/ })).toBeNull();
      ask();
      await answer({ ...proposal, targetRoute: 'javascript:alert(1)' });
      expect(button('Apply 1 changes')).toBeDisabled();
      ask();
      await answer({ ...proposal, targetRoute: '/contracts/7' });
      expect(screen.getAllByRole('button', { name: 'Apply 1 changes' }).at(-1)).toBeEnabled();
    });

    it('is a text for somebody who can only read', async () => {
      show({ notice: { kind: 'readonly', text: 'Read only' } });
      ask();
      await answer(proposal);
      expect(log()).toHaveTextContent('You cannot apply this suggestion.');
      expect(part('proposal')).toBeNull();
    });

    it('warns when the page does not answer', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      show({ onApply: () => undefined });
      ask();
      await answer(proposal);
      press('Apply 1 changes');
      expect(warn).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('event.complete()'));
      expect(button('Apply 1 changes')).toBeEnabled();
    });

    it('is saved from the chat, which then offers to end the conversation', async () => {
      const save = vi.fn(() => Promise.resolve(true));
      show({ onApply: ({ complete }) => complete(true), pageActions: { save } });
      ask();
      await answer(proposal);
      press('Apply 1 changes');
      await flush();
      expect(log()).toHaveTextContent('Unsaved draft.');
      press('Save');
      await flush();
      expect(save).toHaveBeenCalledOnce();
      expect(log()).toHaveTextContent('The changes have been saved.');
      press('Close conversation');
      expect(backend.adapter.closeSession).toHaveBeenCalledOnce();
      expect(log()).toHaveTextContent('Hi, I’m Lumi.');
    });

    it('hears from the page through the ref', async () => {
      const ref = createRef<SdAiChatHandle>();
      const onUndo = vi.fn<NonNullable<SdAiChatProps['onUndo']>>(({ complete }) => complete(true));
      show({ ref, onUndo, onApply: ({ complete }) => complete(true) });
      ask();
      await answer(proposal);
      press('Apply 1 changes');
      await flush();
      act(() => ref.current!.undoDraftField('note'));
      expect(onUndo).not.toHaveBeenCalled();
      await act(async () => ref.current!.undoDraftField('amount'));
      expect(onUndo).toHaveBeenCalledOnce();
      ask();
      await answer(proposal);
      fireEvent.click(screen.getAllByRole('button', { name: 'Apply 1 changes' }).at(-1)!);
      await flush();
      act(() => ref.current!.markDraftsDiscarded());
      expect(log()).toHaveTextContent('Discarded');
    });
  });

  it('sends the answers to a group of questions as one message', async () => {
    show();
    ask();
    await answer({
      type: 'ask',
      id: 'q',
      intro: 'Two things first.',
      questions: [
        {
          key: 'term',
          question: 'How long?',
          short: 'Term',
          options: [
            { id: '1', label: 'One year' },
            { id: '2', label: 'Two years' },
          ],
        },
        { key: 'why', question: 'Why?', options: [], allowOther: true, required: false },
      ],
    });
    expect(button('Send answers')).toBeDisabled();
    const term = screen.getByRole('radiogroup', { name: 'How long?' });
    const [one, two] = within(term).getAllByRole('radio');
    act(() => one!.focus());
    fireEvent.keyDown(one!, { key: 'ArrowDown' });
    expect(two).toHaveFocus();
    expect(two).toBeChecked();
    expect(part('ask')).toHaveTextContent('Answered 1/2');
    fireEvent.click(screen.getByRole('radio', { name: 'Other' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Why?' }), { target: { value: 'New office' } });
    press('Send answers');
    expect(backend.request()).toMatchObject({
      text: 'Term: Two years\nWhy?: New office',
      answers: [
        { questionKey: 'term', optionId: '2' },
        { questionKey: 'why', otherText: 'New office' },
      ],
    });
    expect(part('ask')).toHaveTextContent('Answers sent');
    expect(screen.getByRole('radio', { name: 'Other: New office' })).toBeDisabled();
  });

  it('goes on with a choice, and only once', async () => {
    show();
    ask();
    const options = [
      { id: 'a', label: 'The first' },
      { id: 'b', label: 'The second' },
    ];
    await answer({ type: 'choices', question: 'Which one?', options });
    const [first, second] = screen.getAllByRole('radio');
    // The arrows only move, because a choice sends something.
    fireEvent.keyDown(first!, { key: 'ArrowDown' });
    expect(second).toHaveFocus();
    expect(backend.adapter.send).toHaveBeenCalledOnce();
    fireEvent.click(second!);
    expect(backend.request()).toMatchObject({ text: 'The second', choiceId: 'b' });
    expect(second).toBeChecked();
    expect(first).toBeDisabled();
  });

  it('closes the text field at a limit until there is more', async () => {
    const ref = createRef<SdAiChatHandle>();
    const onLimitAction = vi.fn<NonNullable<SdAiChatProps['onLimitAction']>>(({ complete }) =>
      complete(Promise.resolve(true)),
    );
    show({ ref, onLimitAction });
    ask();
    const action = { id: 'more', label: 'Ask for more', doneLabel: 'The admin knows' };
    await answer({ type: 'limit', code: 'quota', text: 'No credits left.', retryAt: 'Monday', action });
    expect(part('limit')).toHaveTextContent('No credits left.Try again after Monday.');
    type('And now?');
    expect(button('Send')).toBeDisabled();
    fireEvent.keyDown(field(), { key: 'Enter' });
    expect(screen.getByText('Your monthly AI allowance has been used')).toBeVisible();
    expect(field()).toHaveValue('And now?');
    press('Ask for more');
    await flush();
    expect(onLimitAction).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ actionId: 'more' }));
    expect(part('limit')).toHaveTextContent('The admin knows');
    act(() => ref.current!.clearLimit());
    press('Send');
    expect(backend.request().text).toBe('And now?');
  });

  describe('the list behind "@"', () => {
    const items: SdAiMentionItem[] = [
      { kind: 'contract', id: '1', label: 'Rent', group: 'Contracts' },
      { kind: 'contract', id: '2', label: 'Lease', group: 'Contracts', disabled: 'No access' },
      { kind: 'file', id: '3', label: 'Plan.pdf', group: 'Files', pin: true, version: 'v2' },
    ];
    const search = async () => {
      await act(() => vi.advanceTimersByTimeAsync(200));
    };
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      backend.adapter.mention.mockResolvedValue({ items, limit: 2, pinned: 1 });
    });
    // jsdom draws no frame any more once one of them was left waiting on a fake timer.
    afterEach(() => act(() => void vi.runOnlyPendingTimers()));

    it('is looked up after a pause and used with the keys', async () => {
      const context = [{ kind: 'contract', id: '9', label: 'Open one' }];
      show({ context });
      type('Compare @l');
      type('Compare @le');
      expect(screen.getByText('Searching…')).toBeVisible();
      await search();
      expect(backend.adapter.mention).toHaveBeenCalledExactlyOnceWith('le', context, expect.any(AbortSignal));
      const list = screen.getByRole('listbox', { name: 'Mention' });
      expect(field()).toHaveAttribute('aria-controls', list.id);
      const [rent, lease, plan] = within(list).getAllByRole('option');
      expect(rent).toHaveAttribute('aria-selected', 'true');
      expect(lease).toBeDisabled();
      expect(lease).toHaveTextContent('No access');
      expect(screen.getByText('1/2 files pinned. Files being processed are unavailable.')).toBeVisible();
      fireEvent.keyDown(field(), { key: 'ArrowDown' });
      expect(field()).toHaveAttribute('aria-activedescendant', plan!.id);
      fireEvent.keyDown(field(), { key: 'Enter' });
      // A pinned one stands above the text and not in it.
      expect(field()).toHaveValue('Compare ');
      expect(button('Unpin Plan.pdf')).toBeVisible();
      expect(screen.queryByRole('listbox')).toBeNull();
      type('Compare @r');
      await search();
      fireEvent.keyDown(field(), { key: 'Enter' });
      expect(field()).toHaveValue('Compare @Rent ');
      fireEvent.keyDown(field(), { key: 'Enter' });
      expect(backend.request()).toMatchObject({
        text: 'Compare @Rent',
        context: [context[0], items[0]],
        pins: [{ id: '3', version: 'v2' }],
      });
    });

    it('opens for an "@" at the place of an object that was pinned', async () => {
      show();
      type('Compare @');
      await search();
      fireEvent.click(screen.getByRole('option', { name: /^Plan\.pdf/ }));
      expect(field()).toHaveValue('Compare ');
      // As the browser does it: React compares the text with the last one that it knows.
      const area = field() as HTMLTextAreaElement;
      area.setRangeText('@', area.selectionStart, area.selectionEnd, 'end');
      fireEvent.input(area);
      await search();
      expect(screen.getByRole('option', { name: /^Plan\.pdf/ })).toBeDisabled();
      expect(backend.adapter.mention).toHaveBeenCalledTimes(2);
    });

    it('closes with Escape and with the focus, and can be tried again', async () => {
      show();
      backend.adapter.mention.mockRejectedValueOnce(new Error('offline'));
      press('Mention (@)');
      expect(field()).toHaveValue('@');
      await search();
      expect(screen.getByText('Could not load the list.')).toBeVisible();
      fireEvent.keyDown(field(), { key: 'Enter' });
      await search();
      expect(screen.getAllByRole('option')).toHaveLength(3);
      fireEvent.keyDown(field(), { key: 'Escape' });
      expect(screen.queryByRole('listbox')).toBeNull();
      backend.adapter.mention.mockResolvedValue([]);
      type('@xyz');
      await search();
      expect(screen.getByText('No matches for “xyz”')).toBeVisible();
      fireEvent.blur(field());
      expect(screen.queryByText('No matches for “xyz”')).toBeNull();
      expect(backend.adapter.send).not.toHaveBeenCalled();
    });
  });

  it('attaches files, waits for them and takes them away', async () => {
    const { container } = show();
    const input = container.querySelector<HTMLInputElement>('input[type=file]')!;
    const pick = (...files: File[]) => fireEvent.change(input, { target: { files } });
    pick(pdf(), new File(['x'], 'tool.exe'));
    expect(screen.getByText('Uploading…')).toBeVisible();
    expect(screen.getByText('1 B · Unsupported file type')).toBeVisible();
    ask('Read it');
    expect(screen.getByText('Wait for the upload to finish before sending')).toBeVisible();
    act(() => backend.uploads[0]!.next({ kind: 'done', id: 'doc' }));
    expect(screen.getByText('5 B')).toBeVisible();
    press('Remove file tool.exe');
    press('Send');
    expect(backend.request().attachments).toMatchObject([{ id: 'doc', name: 'doc.pdf' }]);
    expect(log()).toHaveTextContent('doc.pdf 5 B');
  });

  it('takes images that are pasted or dropped, up to a number', () => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('/pasted.png');
    show({ profile: { ...profile, capabilities: ['attach-image'] } }, { configuration: { maxImages: 1 } });
    const image = new File(['x'], 'photo.png', { type: 'image/png' });
    fireEvent.paste(field(), { clipboardData: { files: [image] } });
    press('photo.png');
    const photo = screen.getByRole('dialog', { name: 'photo.png' });
    expect(photo).toHaveFocus();
    fireEvent.keyDown(photo, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    const panel = screen.getByRole('complementary');
    const dataTransfer = { types: ['Files'], files: [image, pdf()] };
    fireEvent.dragOver(panel, { dataTransfer });
    expect(panel).toHaveAttribute('data-dragging');
    fireEvent.drop(panel, { dataTransfer });
    expect(panel).not.toHaveAttribute('data-dragging');
    expect(screen.getByText('You can attach up to 1 images per message.')).toBeVisible();
    // The profile takes no other files.
    expect(screen.queryByText('doc.pdf')).toBeNull();
  });

  it('lets the user choose the level of the AI', async () => {
    const onTierChange = vi.fn();
    show({ profile: { ...profile, tier: 'fast' }, onTierChange });
    press('AI level: Fast');
    fireEvent.click(await screen.findByRole('menuitem', { name: /^Advanced/ }));
    expect(onTierChange).toHaveBeenCalledWith('strong');
    ask();
    expect(backend.request().tier).toBe('strong');
  });

  it('folds the panel with a button and a key, and remembers it', async () => {
    const onCollapsedChange = vi.fn();
    const { unmount } = show({ onCollapsedChange });
    act(() => button('Collapse (Ctrl J)').focus());
    press('Collapse (Ctrl J)');
    const rail = button('Lumi. Expand (Ctrl J)');
    await waitFor(() => expect(rail).toHaveFocus());
    expect(onCollapsedChange).toHaveBeenLastCalledWith(true);
    unmount();
    show();
    expect(button('Lumi. Expand (Ctrl J)')).toBeVisible();
    fireEvent.keyDown(document.body, { key: 'j', ctrlKey: true });
    await waitFor(() => expect(field()).toHaveFocus());
    // Another conversation has its own state.
    ask();
    fireEvent.keyDown(document.body, { key: 'j', ctrlKey: true });
    expect(button('Lumi. Expand (Ctrl J). AI is responding')).toBeVisible();
    await answer({ type: 'text', markdown: 'Yes.' });
    expect(button('Lumi. Expand (Ctrl J). New response')).toBeVisible();
  });

  it('leaves the panel to the parent when it says whether it is folded', () => {
    const onCollapsedChange = vi.fn();
    const { update } = show({ collapsed: true, onCollapsedChange });
    press(/^Lumi/);
    expect(onCollapsedChange).toHaveBeenCalledWith(false);
    expect(button(/^Lumi/)).toBeVisible();
    update({ collapsed: false });
    expect(screen.getByRole('complementary')).toBeVisible();
  });

  it('opens the bubble, goes on with the same conversation and closes with Escape', async () => {
    const onOpenChange = vi.fn();
    show({ layout: 'bubble', onOpenChange, profile: { ...profile, teaser: 'Need a hand?' } });
    expect(screen.queryByRole('dialog')).toBeNull();
    const launch = button('Lumi');
    act(() => launch.focus());
    press('Need a hand?');
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    const bubble = screen.getByRole('dialog', { name: 'Lumi' });
    expect(field()).toHaveFocus();
    ask();
    await answer({ type: 'text', markdown: 'Yes.' });
    fireEvent.keyDown(field(), { key: 'Escape' });
    expect(bubble).not.toBeInTheDocument();
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    expect(launch).toHaveFocus();
    // The user knows it now.
    expect(screen.queryByText('Need a hand?')).toBeNull();
    fireEvent.click(launch);
    expect(log()).toHaveTextContent('Yes.');
  });

  it('answers a quick question in a dialog and goes on in the panel', async () => {
    const onExpand = vi.fn();
    show({ layout: 'command', onExpand });
    fireEvent.keyDown(document.body, { key: 'k', metaKey: true });
    const dialog = await screen.findByRole('dialog', { name: 'Lumi' });
    expect(within(dialog).getByText('Suggestions for this page')).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: /Attach/ })).toBeNull();
    ask('One');
    await answer({ type: 'text', markdown: 'First.' });
    ask('Two');
    await answer({ type: 'text', markdown: 'Second.' });
    // Every question stands alone.
    expect(log()).not.toHaveTextContent('First.');
    fireEvent.keyDown(field(), { key: 'j', ctrlKey: true });
    expect(onExpand).toHaveBeenCalledWith({ sessionId: backend.request().sessionId, from: 'command' });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Lumi' })).toBeNull());
  });

  it('goes back to an older conversation', async () => {
    backend.adapter.sessions.mockResolvedValue([
      { id: 'old', label: 'Last week', updatedAt: '2026-12-01' },
      { id: 'closed', label: 'Closed one', updatedAt: '2026-12-01', closed: true },
    ]);
    backend.adapter.load.mockImplementation(async (id) => ({
      ...{ id, label: 'Last week', updatedAt: '' },
      messages: [
        {
          ...{ id: 'm', role: 'user', status: 'done', createdAt: '2026-12-01T03:00:00Z' },
          parts: [{ type: 'text', markdown: 'From last week' }],
        },
      ],
    }));
    show();
    ask('From today');
    await answer({ type: 'text', markdown: 'Yes.' });
    press('Chat history');
    const today = await screen.findByRole('button', { name: 'From today Open' });
    expect(today).toHaveAttribute('aria-current', 'true');
    expect(screen.queryByRole('button', { name: 'Closed one' })).toBeNull();
    fireEvent.click(await screen.findByRole('button', { name: 'Last week' }));
    await flush();
    expect(log()).toHaveTextContent('From last week');
    press('New conversation');
    expect(log()).toHaveTextContent('Hi, I’m Lumi.');
  });

  it('lists the conversations beside a page', async () => {
    backend.adapter.sessions.mockResolvedValue([{ id: 'old', label: 'Old', updatedAt: '', closed: true }]);
    show({ layout: 'page' });
    expect(await screen.findByRole('button', { name: 'Old' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Chat history' })).toBeNull();
    expect(button('New conversation')).toBeVisible();
  });

  it('shows who else wrote', async () => {
    const message = { id: '1', role: 'user', status: 'done', createdAt: '2026-12-01T03:00:00Z' } as const;
    backend.adapter.sessions.mockResolvedValue([{ id: 'team', label: 'Team', updatedAt: '' }]);
    backend.adapter.load.mockResolvedValue({
      ...{ id: 'team', label: 'Team', updatedAt: '' },
      messages: [
        {
          ...message,
          parts: [{ type: 'text', markdown: 'Mine' }],
          author: { id: 'me', name: 'Sam Lee' },
        },
        {
          ...{ ...message, id: '2' },
          parts: [{ type: 'text', markdown: 'Theirs' }],
          author: { id: 'alex', name: 'Alex Van Kim' },
        },
      ],
    });
    show({ layout: 'page', currentUser: { id: 'me', name: 'Sam Lee' } });
    fireEvent.click(await screen.findByRole('button', { name: 'Team' }));
    await flush();
    const [mine, theirs] = within(log()).getAllByRole('article');
    expect(mine).not.toHaveTextContent('Sam Lee');
    expect(theirs).toHaveTextContent('Alex Van Kim');
    expect(theirs!.querySelector('.sd-ai-chat__peer')).toHaveTextContent('AK');
  });

  it('says that it is not connected', () => {
    const onRetryConnect = vi.fn();
    render(inEnglish(<SdAiChat profile={profile} onRetryConnect={onRetryConnect} />));
    expect(screen.getByRole('alert')).toHaveTextContent('AI is offline.');
    expect(screen.getByRole('textbox', { name: 'AI is offline' })).toBeDisabled();
    expect(button('List the dates')).toBeDisabled();
    press('Retry');
    expect(onRetryConnect).toHaveBeenCalledOnce();
  });

  it('speaks Vietnamese, or as the application wants', () => {
    render(
      <SdAiChatProvider adapter={backend.adapter} labels={{ send: 'Gửi đi' }}>
        <SdAiChat profile={profile} placeholder="Hỏi {name}" composerTools={<i>Công cụ</i>} />
      </SdAiChatProvider>,
    );
    expect(button('Gửi đi')).toBeDisabled();
    expect(button('Thu gọn (Ctrl J)')).toBeVisible();
    expect(screen.getByRole('textbox', { name: 'Hỏi Lumi' })).toBeVisible();
    expect(screen.getByText('Công cụ')).toBeVisible();
  });

  it('counts a long text and folds a long question', () => {
    show({}, { configuration: { counterFrom: 10, maxChars: 600 } });
    type('x'.repeat(580));
    expect(screen.getByText('580 / 600')).toBeVisible();
    press('Send');
    press('Show more');
    expect(button('Show less')).toBeVisible();
  });
});

describe('SdAiDraftField', () => {
  it('marks a draft from the chat and takes it back', () => {
    const onUndo = vi.fn();
    const { rerender } = render(inEnglish(<SdAiDraftField onUndo={onUndo}>Field</SdAiDraftField>));
    expect(screen.queryByText(/From AI/)).toBeNull();
    rerender(
      inEnglish(
        <SdAiDraftField used onUndo={onUndo}>
          Field
        </SdAiDraftField>,
      ),
    );
    expect(screen.getByText(/From AI/)).toBeVisible();
    press('Undo');
    expect(onUndo).toHaveBeenCalledOnce();
  });
});
