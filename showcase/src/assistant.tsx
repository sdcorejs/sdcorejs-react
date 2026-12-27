// The page of the AI chat. The answers are written here: no model and no server takes part.
import { useMemo, useRef, useState } from 'react';
import { useForm } from './assistant-order';
import {
  SD_AI_PRESET,
  SdAiChat,
  SdAiChatProvider,
  SdAiDraftField,
  type SdAiChatAdapter,
  type SdAiChatHandle,
  type SdAiContext,
  type SdAiLayout,
  type SdAiMentionItem,
  type SdAiProfile,
  type SdAiRequest,
  type SdAiSession,
  type SdAiStreamEvent,
} from '@sdcorejs/react/components/ai-chat';
import { SdButton } from '@sdcorejs/react/components/button';
import { SdInput } from '@sdcorejs/react/forms/input';
import { SdServicesProvider } from '@sdcorejs/react/services';
import { Choice, Playground, Reference, Toggle } from './ui';

const pause = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

const profile: SdAiProfile = {
  key: 'orders',
  name: 'Mộc',
  intro: 'Tôi đọc được đơn hàng đang mở và gợi ý chỗ cần sửa. Bạn luôn là người lưu.',
  teaser: 'Hỏi về đơn hàng này',
  capabilities: SD_AI_PRESET.editor,
  suggestions: [
    { label: 'Tóm tắt đơn hàng', icon: 'file-text' },
    { label: 'Dời ngày giao sang thứ Sáu', icon: 'calendar' },
    { label: 'So sánh giá ba loại gỗ', icon: 'table' },
    { label: 'Soạn tin nhắn cho khách', icon: 'message-square' },
  ],
};
const context: SdAiContext[] = [{ kind: 'order', id: 'SO-1042', label: 'Đơn SO-1042' }];

const things: SdAiMentionItem[] = [
  { kind: 'order', id: 'SO-1042', label: 'Đơn SO-1042', description: 'Trần Thu Hà', group: 'Đơn hàng' },
  { kind: 'order', id: 'SO-1045', label: 'Đơn SO-1045', description: 'Lê Minh Quân', group: 'Đơn hàng' },
  {
    ...{ kind: 'order', id: 'SO-0990', label: 'Đơn SO-0990', group: 'Đơn hàng' },
    disabled: 'Bạn không có quyền xem đơn này',
  },
  {
    ...{ kind: 'price', id: 'gia-go', label: 'Bảng giá gỗ tháng 12', group: 'Tài liệu' },
    ...{ description: 'Cập nhật 01/12', pin: true },
  },
];

/** Gives a text out word by word, as a model does. */
async function* typing(id: string, text: string, citations?: number[]): AsyncGenerator<SdAiStreamEvent> {
  for (const [i, word] of (text.match(/\S+\s*/g) ?? []).entries()) {
    await pause(35);
    yield {
      kind: 'part',
      id,
      append: i > 0,
      part: { type: 'text', markdown: word, ...(citations && { citations }) },
    };
  }
}
async function* answer({ text, answers, requestId }: SdAiRequest): AsyncGenerator<SdAiStreamEvent> {
  yield { kind: 'status', status: 'reading' };
  await pause(500);
  if (/tóm tắt/i.test(text)) {
    const items = ['Đọc đơn hàng', 'Đối chiếu bảng giá'];
    yield { kind: 'part', id: 'steps', part: { type: 'steps', items, current: 0 } };
    await pause(600);
    yield { kind: 'part', id: 'steps', part: { type: 'steps', items, current: 1 } };
    await pause(600);
    yield { kind: 'part', id: 'steps', part: { type: 'steps', items, current: 2 } };
    yield* typing(
      'text',
      'Trần Thu Hà đặt **một bàn ăn gỗ sồi 6 ghế**, giao trong tuần này.\n\n- Tổng tiền 24.000.000 ₫, đã cọc một nửa\n- Địa chỉ giao có thang máy, không cần phí khuân vác',
      [1, 2],
    );
    const sources = [
      { n: 1, label: 'Đơn SO-1042', href: '#kanban' },
      { n: 2, label: 'Bảng giá gỗ tháng 12' },
    ];
    yield { type: 'sources', items: sources };
    yield { kind: 'done', followups: ['Đơn này còn thiếu gì?', 'Soạn tin nhắn cho khách'] };
  } else if (/dời|đổi/i.test(text)) {
    yield* typing('text', 'Xưởng còn chỗ vào sáng thứ Sáu. Đây là các thay đổi cho đơn đang mở:');
    yield {
      ...{ type: 'proposal', id: 'move-' + requestId, title: 'Dời ngày giao' },
      changes: [
        { key: 'due', label: 'Ngày giao', from: 'Thứ Tư', to: 'Thứ Sáu' },
        { key: 'note', label: 'Ghi chú', from: '', to: 'Giao buổi sáng, gọi trước 30 phút', op: 'add' },
      ],
    };
  } else if (/so sánh|bảng giá/i.test(text)) {
    yield* typing('text', 'Giá cho cùng một mặt bàn dài 1,8 m:');
    yield {
      type: 'table',
      head: ['Loại gỗ', 'Giá', 'Thời gian đóng'],
      rows: [
        ['Sồi', '24.000.000 ₫', '14 ngày'],
        ['Óc chó', '41.000.000 ₫', '21 ngày'],
        ['Cao su', '13.500.000 ₫', '7 ngày'],
      ],
    };
  } else if (/soạn|tin nhắn/i.test(text) && !answers) {
    yield {
      ...{ type: 'ask', id: 'message-' + requestId, intro: 'Cho tôi biết thêm hai điều:' },
      questions: [
        {
          ...{ key: 'about', question: 'Tin nhắn về việc gì?', short: 'Việc', required: true },
          options: [
            { id: 'due', label: 'Báo ngày giao' },
            { id: 'pay', label: 'Nhắc thanh toán' },
          ],
          allowOther: true,
        },
        {
          ...{ key: 'tone', question: 'Giọng văn thế nào?', short: 'Giọng văn' },
          options: [
            { id: 'close', label: 'Thân mật' },
            { id: 'formal', label: 'Trang trọng' },
          ],
        },
      ],
    };
  } else if (answers) {
    yield* typing(
      'text',
      'Chào chị Hà, bàn ăn của chị đã đóng xong. Xưởng sẽ giao trong tuần này và gọi chị trước 30 phút.',
    );
  } else if (/hết lượt/i.test(text)) {
    yield {
      ...{ type: 'limit', code: 'quota', text: 'Bạn đã dùng hết lượt hỏi của hôm nay.' },
      action: { id: 'more', label: 'Xin thêm lượt', doneLabel: 'Đã xin thêm' },
    };
  } else if (/lỗi/i.test(text)) {
    throw new Error('offline');
  } else {
    yield* typing(
      'text',
      'Đây là câu trả lời mẫu. Hãy thử một gợi ý, hoặc gõ "hết lượt" và "lỗi" để xem hai trường hợp đó.',
    );
  }
}

function sampleBackend(): SdAiChatAdapter {
  const old: SdAiSession = {
    id: 'old',
    label: 'Giá khung thép',
    updatedAt: new Date(Date.now() - 26 * 3600_000).toISOString(),
    messages: [
      {
        ...{
          id: 'q',
          role: 'user',
          status: 'done',
          createdAt: new Date(Date.now() - 26 * 3600_000).toISOString(),
        },
        parts: [{ type: 'text', markdown: 'Khung thép có đắt hơn khung gỗ không?' }],
      },
      {
        ...{
          id: 'a',
          role: 'ai',
          status: 'done',
          createdAt: new Date(Date.now() - 26 * 3600_000).toISOString(),
        },
        parts: [{ type: 'text', markdown: 'Rẻ hơn khoảng 15%, và đóng nhanh hơn hai ngày.' }],
      },
    ],
  };
  return {
    send: (request) => answer(request),
    stop: () => {},
    sessions: () => [old],
    load: async () => {
      await pause(400);
      return old;
    },
    closeSession: () => {},
    mention: async (query) => {
      await pause(200);
      return things.filter(({ label }) => label.toLowerCase().includes(query.toLowerCase()));
    },
    upload: async function* (file) {
      for (let progress = 20; progress < 100; progress += 20) {
        await pause(150);
        yield { kind: 'progress', progress };
      }
      yield { kind: 'done', id: file.name };
    },
  };
}

const layouts = ['panel', 'page', 'inline', 'bubble', 'command'] as const satisfies readonly SdAiLayout[];
const layoutNames = {
  ...{ panel: 'Khung bên', page: 'Cả trang', inline: 'Trong trang' },
  ...{ bubble: 'Bong bóng', command: 'Hộp thoại' },
};

export function AiChatPage() {
  const [run, restart] = useState(0);
  return (
    <SdServicesProvider>
      <AiChatDemo key={run} onReset={() => restart(run + 1)} />
    </SdServicesProvider>
  );
}
function AiChatDemo({ onReset }: { onReset: () => void }) {
  const chat = useRef<SdAiChatHandle>(null);
  const [adapter] = useState(sampleBackend);
  const [layout, setLayout] = useState<(typeof layouts)[number]>('panel');
  const [offline, setOffline] = useState(false);
  const [open, setOpen] = useState(false);
  const [message, report] = useState('Chưa áp dụng thay đổi nào');
  const order = useForm();
  const { read, save } = order;
  const pageActions = useMemo(() => ({ currentValue: read, save }), [read, save]);
  const beside = layout === 'panel' || layout === 'bubble' || layout === 'command';
  return (
    <>
      <Playground
        wide
        code={`<SdAiChatProvider adapter={adapter}>
  <SdAiChat
    profile={profile}
    layout="${layout}"
    context={[{ kind: 'order', id: 'SO-1042', label: 'Đơn SO-1042' }]}
    onApply={(event) => event.complete(applyToDraft(event.changes))}
    onUndo={(event) => event.complete(removeFromDraft(event.changes))}
  />
</SdAiChatProvider>`}
        feedback={message}
        onReset={onReset}
        controls={
          <>
            <Choice
              label="Cách hiển thị"
              labels={layoutNames}
              values={layouts}
              value={layout}
              set={(next) => {
                setLayout(next);
                setOpen(false);
              }}
            />
            <Toggle label="Mất kết nối" value={offline} set={setOffline} />
          </>
        }
      >
        <div className={'chat-frame chat-frame--' + layout}>
          {beside && (
            <div className="chat-order">
              <h2>Đơn SO-1042</h2>
              {(['due', 'note'] as const).map((key) => (
                <SdAiDraftField
                  key={key}
                  used={order.drafts.includes(key)}
                  onUndo={() => chat.current?.undoDraftField(key)}
                >
                  <SdInput
                    label={key === 'due' ? 'Ngày giao' : 'Ghi chú'}
                    model={order.values[key]}
                    onModelChange={(next) => order.write(key, next ?? '')}
                  />
                </SdAiDraftField>
              ))}
              <div className="chat-order__actions">
                <SdButton
                  type="fill"
                  color="primary"
                  title="Lưu đơn"
                  onClick={() => {
                    order.save();
                    chat.current?.markDraftsSaved();
                    report('Đã lưu đơn');
                  }}
                />
                {layout === 'command' && <SdButton title="Hỏi nhanh" onClick={() => setOpen(true)} />}
              </div>
            </div>
          )}
          <SdAiChatProvider adapter={adapter}>
            <SdAiChat
              ref={chat}
              profile={profile}
              layout={layout}
              context={context}
              open={open}
              onOpenChange={setOpen}
              currentUser={{ id: 'me', name: 'Bạn' }}
              pageActions={pageActions}
              notice={
                offline
                  ? {
                      kind: 'offline',
                      text: 'Không kết nối được trợ lý.',
                      actionLabel: 'Thử lại',
                      lockInput: true,
                    }
                  : undefined
              }
              onRetryConnect={() => setOffline(false)}
              onSourceClick={({ source }) => report('Mở nguồn: ' + source.label)}
              onFeedback={({ value }) =>
                report(
                  value === 'up' ? 'Câu trả lời hữu ích' : value ? 'Câu trả lời chưa tốt' : 'Đã bỏ đánh giá',
                )
              }
              onApply={(event) => {
                order.take(event.changes);
                report(`Đã đưa ${event.changes.length} thay đổi vào đơn, chưa lưu`);
                event.complete(true);
              }}
              onUndo={(event) => {
                order.giveBack(event.changes);
                report('Đã trả lại giá trị cũ');
                event.complete(true);
              }}
              onLimitAction={(event) => event.complete(pause(500).then(() => true))}
              onExpand={() => setLayout('page')}
            />
          </SdAiChatProvider>
        </div>
      </Playground>
      <Reference name="SdAiChat" path="components/ai-chat" />
    </>
  );
}
