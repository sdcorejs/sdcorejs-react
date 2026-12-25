# SdAiChat

One conversation with an assistant, beside a page, on its own page, in a corner, inside a form or as a quick question. Your application connects it to a backend. Core brings the messages, the text field, suggestions for changes, files, questions and older conversations.

```tsx
import { SD_AI_PRESET, SdAiChat, SdAiChatProvider, type SdAiProfile } from '@sdcorejs/react/components/ai-chat';

const assistant: SdAiProfile = {
  key: 'contract',
  name: 'Lumi',
  intro: 'I can read the open contract.',
  capabilities: SD_AI_PRESET.editor,
  suggestions: [{ label: 'Summarize the contract', icon: 'file-text' }],
};

// Once, above all pages: a conversation goes on when the user leaves one.
<SdAiChatProvider adapter={adapter}>
  <App />
</SdAiChatProvider>;

// On a page:
<SdAiChat
  profile={assistant}
  context={[{ kind: 'contract', id: '118', label: 'Contract 118' }]}
  sessionKey="contract:118"
  onApply={(event) => event.complete(applyToDraft(event.changes, event.force))}
  onUndo={(event) => event.complete(removeFromDraft(event.changes))}
/>;
```

Everything the assistant writes is text to the chat. HTML in it stays text, and a link leads to the web, to a page of the application or to a place on the page, never to a script. Rights are a matter of the backend: it decides what the assistant may read and what a proposal may change.

## Adapter

```ts
import type { SdAiChatAdapter, SdAiStreamEvent } from '@sdcorejs/react/components/ai-chat';

export const adapter: SdAiChatAdapter = {
  async *send(request, signal) {
    const response = await fetch('/api/chat', { method: 'POST', body: JSON.stringify(request), signal });
    for await (const line of linesOf(response)) yield JSON.parse(line) as SdAiStreamEvent;
  },
  stop: (requestId) => void fetch('/api/chat/' + requestId, { method: 'DELETE' }),
  sessions: (key) => getJson('/api/sessions?key=' + encodeURIComponent(key)),
  load: (id, signal) => getJson('/api/sessions/' + id, signal),
  closeSession: (id) => post('/api/sessions/' + id + '/close'),
  mention: (query, context, signal) => getJson('/api/mention?q=' + encodeURIComponent(query), signal),
  upload: async (file, signal) => ({ kind: 'done', id: await uploadFile(file, signal) }),
};
```

Keep one object: another adapter starts other conversations. A function answers with an async generator, a promise, an RxJS observable or the value itself. `signal` is aborted when nobody waits for the answer any more.

| Function | What it does |
| --- | --- |
| `send(request, signal)` | Answers a message. The request has the ids of the session and of the request, the profile, its capabilities, the level of the AI, the context, the text without secrets, and the ids of the files. |
| `stop(requestId)` | The user stopped the answer. The chat keeps what came so far. |
| `resume(requestId, lastEventId, signal)` | Goes on with a lost answer. Optional: without it a lost connection ends the answer with an error. |
| `sessions(key)`, `load(id, signal)`, `closeSession(id)` | The older conversations of a key, one of them, and its end. |
| `mention(query, context, signal)` | What stands behind "@". An array, or `{ items, limit, pinned }`. |
| `upload(file, signal)` | Saves a file. `{ kind: 'done', id, href }` ends it. |

### Events of an answer

| Event | Meaning |
| --- | --- |
| A part such as `{ type: 'text', markdown }` | A new part of the answer. |
| `{ kind: 'part', id, part, append }` | The same `id` replaces the part, or with `append` its text goes on. |
| `{ kind: 'patch', index, part }` | Changes a part that is there. |
| `{ kind: 'status', status }` | `reading`, `generating`, `saving`, `reconnecting` or `resumed`. |
| `{ kind: 'done', followups }` | The end, with the next questions to suggest. The end of the stream is one too. |

Give events an `eventId` when the adapter has `resume`: the chat asks to go on after the last one and drops one that comes twice. It tries after 1, 2, 4… seconds, for 30 seconds at most.

## Parts and capabilities

A part shows only when the profile has the capability for it. Another one becomes its `fallbackText`.

| Capability | What it shows |
| --- | --- |
| `cite` | `sources`, and the numbers behind a text. A source without `href` calls `onSourceClick`. |
| `ask-back` | `choices`, a question with one answer that is sent at once, and `ask`, a group of questions that go back as one message. |
| `show-steps`, `show-table`, `generate-file` | `steps`, `table`, `file` |
| `propose`, `fill-form`, `run-action` | `proposal` |
| `attach-file`, `attach-image`, `mention`, `choose-tier` | Buttons at the text field. |

`text`, `error` and `limit` always show. `SD_AI_PRESET` has lists for `readOnly`, `assistant` and `editor`.

For a part of your own, add its name to `SdAiCapabilityMap`, to the capabilities of the profile and to `blocks`:

```tsx
declare module '@sdcorejs/react/components/ai-chat' {
  interface SdAiCapabilityMap {
    'contract-summary': true;
  }
}

<SdAiChat profile={profile} blocks={{ 'contract-summary': (data) => <Summary contract={data as Contract} /> }} />;
```

The text knows paragraphs, lists, bold text, code and links of Markdown.

## Proposals

A `proposal` has changes with `key`, `label`, `from` and `to`. The user ticks the ones to take. `onApply` gets them, puts them on the page as a draft and has to call `event.complete` before it returns, with `true`, with `{ key, ok, reason }` for each change, or with a promise of either. A change without a result counts as refused. `onUndo` gets the changes that were taken.

- `pageActions.currentValue(key)` lets the chat compare the page with `from`. When they differ the user has to press "Apply anyway", and `event.force` is `true`.
- `pageActions.save()` shows a button that saves the page. After that the chat offers to end the conversation.
- `targetRoute` belongs to another page: the user gets a link there, through the navigation of [SdNavigationProvider](../../core/README.md).
- `onReveal` asks the page to show a field.

Mark a field of the page with `SdAiDraftField` as long as it holds a draft from the chat. Its button takes back the whole proposal that the value came from:

```tsx
const chat = useRef<SdAiChatHandle>(null);

<SdAiDraftField used={drafts.has('amount')} onUndo={() => chat.current?.undoDraftField('amount')}>
  <SdInputNumber label="Amount" model={amount} onModelChange={setAmount} />
</SdAiDraftField>;
```

## Layouts

| `layout` | Where |
| --- | --- |
| `'panel'` | Beside a page, 400 pixels wide. It folds to 48 pixels with its button or Ctrl J, and the browser remembers that for each key. Below 768 pixels it fills the screen. |
| `'page'` | Fills its parent, with the older conversations at the side. On a phone they are behind a button. |
| `'inline'` | Inside a card or a form. |
| `'bubble'` | Opens from a button in the corner. |
| `'command'` | A dialog for one question at a time, with Ctrl K. |

Chats with the same key, adapter and rules show the same conversation, so it goes on when the user moves from one layout to another. `onExpand` tells the page to open a larger one. Put the id of the user and of the record into `sessionKey` when the conversations are private.

## Props

| Prop | Default | Meaning |
| --- | --- | --- |
| `profile` | – | Who answers: `key`, `name`, `avatar`, `intro`, `teaser`, `tier`, `capabilities`, `suggestions`. |
| `layout` | `'panel'` | See above. |
| `context` | – | What the user is looking at. The first one stands below the name. |
| `sessionKey` | `profile.key` | Names the conversation. |
| `tier`, `onTierChange` | the profile's, then `'standard'` | Level of the AI: `'fast'`, `'standard'` or `'strong'`. |
| `collapsed`, `onCollapsedChange` | kept by the browser | Whether the panel is folded. On a window below 1200 pixels it starts so. |
| `open`, `onOpenChange` | kept by the chat | The bubble and the dialog. |
| `notice` | – | A line above the conversation. `kind: 'offline'` and `lockInput` close the text field, `'readonly'` hides proposals. |
| `placeholder` | "Message {name}…" | `{name}` stands for the name of the profile. |
| `currentUser` | – | Shows messages of other authors with their name, on the other side. |
| `pageActions`, `blocks` | – | See above. |
| `composerTools` | – | Below the text field, in place of the level of the AI. |
| `renderMessageActions(message)` | – | Buttons below an answer. |
| `onApply`, `onUndo`, `onReveal`, `onSourceClick`, `onExpand` | – | See above. |
| `onLimitAction(event)` | – | The button of a `limit` was pressed. Call `event.complete` with whether it worked. |
| `onFeedback(feedback)` | – | `value` is `'up'`, `'down'` or `null`, with a `reason` for `'down'`. |
| `onRetryConnect()` | – | The button of the notice was pressed. |

The ref has `clearLimit()`, `markDraftsSaved()`, `markDraftsDiscarded()` and `undoDraftField(key)`.

`SdAiChatProvider` takes `adapter`, `configuration` and `labels`. What an inner provider leaves out comes from the outer one.

| `configuration` | Default | Meaning |
| --- | --- | --- |
| `shortcuts` | `{ panel: 'mod+j', command: 'mod+k' }` | `mod` is Ctrl or ⌘. |
| `maxChars`, `counterFrom` | `4000`, `3500` | Length of a message, and where the counter starts. |
| `accept`, `maxFileMB`, `maxImages` | documents and images, `10`, `4` | Files that a message can have. |
| `maxPins` | `5` | Objects that stay with a conversation. |
| `reconnectTimeoutMs` | `30000` | How long the chat tries to get an answer back. |
| `maskSecrets` | `true` | Puts dots in place of what stands after "password", "mật khẩu", "token" or "API key". It is a help and no protection: the backend has to check texts and files itself. |
| `disclaimer` | "AI can make mistakes…" | The line below the text field. |

The texts of the chat are Vietnamese or English. `labels` replaces single ones; `SD_AI_CHAT_EN` lists all names. Colors can be set with `--sd-ai-chat-primary`, `-on-primary`, `-ai`, `-ai-bg`, `-ai-line`, `-canvas`, `-raised`, `-sunken`, `-border`, `-text`, `-text-muted`, `-shadow` and `-scrim`.

## "@", limits and lost answers

- `mention` is asked 180 ms after the last letter. An item with `disabled` shows the reason and can not be chosen. One with `pin: true` stays above the text field and goes with every message as `request.pins`. `pinned` counts places that are taken elsewhere.
- A `limit` with the code `quota` closes the text field, `policy` does so with `lockInput`. The draft stays. Call `clearLimit()` when the user has more, or load the conversation with `limit: null`.
- An answer can be written again until the page has a draft from it.

## Keyboard

Enter sends and Shift Enter starts a line. While the list behind "@" is open the arrow keys move in it, Enter chooses and Escape closes it. Escape closes an image, then the bubble or the dialog; in the panel it gives the focus back to the page. The conversation is a live region: a screen reader reads new parts of it.

## Contract

Source [Angular v19 AI chat](https://github.com/sdcorejs/sdcorejs-angular/tree/085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144/versions/v19/projects/sdcorejs-angular/components/ai-chat).

| Angular | React |
| --- | --- |
| `SD_AI_CHAT_ADAPTER`, `SD_AI_CHAT_CONFIG`, `SD_AI_CHAT_I18N`, `provideSdAiChatI18n` | `adapter`, `configuration` and `labels` of `SdAiChatProvider` |
| The adapter returns observables. | Observables, promises, async generators or values. Its functions also get an `AbortSignal`. |
| `[(tier)]`, `[(collapsed)]`, `[(open)]` | `tier` with `onTierChange`, `collapsed` with `onCollapsedChange`, `open` with `onOpenChange` |
| `(apply)`, `(undo)`, `(reveal)`, `(sourceClick)`, `(limitAction)`, `(feedback)`, `(expand)`, `(retryConnect)` | `onApply`, `onUndo`, `onReveal`, `onSourceClick`, `onLimitAction`, `onFeedback`, `onExpand`, `onRetryConnect` |
| `sdAiBlock`, `sdAiComposerTools`, `sdAiMessageActions` | `blocks`, `composerTools`, `renderMessageActions` |
| `[sdAiDraftField]`, `(sdAiDraftUndo)` | `SdAiDraftField` with `used` and `onUndo` |
| `clearLimit()`, `markDraftsSaved()`, `markDraftsDiscarded()`, `undoDraftField()` | Same methods on the ref. |
| `SdAiChatStore` | Not exported. The provider keeps the conversations. |

Different on purpose:

- The texts follow the language of `SdCoreProvider`: Vietnamese, or English for every other one. In Angular they are Vietnamese until labels are given.
- The shortcuts in the texts are those of the configuration. In Angular they always say Ctrl J.
- On a phone the `page` layout has buttons for the older conversations and for a new one. In Angular the sidebar is hidden there and nothing takes its place.
- In the dialog the list behind "@" opens below the text field, where there is room for it.
- Folding the panel moves the focus to the button that opens it again.
- The two votes are buttons that stay pressed, and a second press takes the vote back.
- A proposal whose `targetRoute` is not safe can not be applied. An address that differs only in its query is the same page.
- A late answer of the page stays with the conversation it belongs to.

## Status

The [component tests](src/ai-chat.component.spec.tsx) and the [browser tests](../../../../e2e/writing.spec.ts) pass. The behavior was [compared side by side](../../../../scripts/parity/README.md#compare-side-by-side) with Angular, and the [known differences](../../../../docs/parity/known-differences.md#ai-chat) are intended. A real assistant, Firefox, Safari, phones and screen readers have not been tested.
