// The data and the answers of an application for the planning components. A scenario can send data only, so everything
// with a function lives here. The same settings give the same object: another one would load again.

type Say = (name: string, value: unknown) => void;
interface Settings {
  answer?: 'accept' | 'nothing' | 'reject' | 'cancel' | 'error';
  /** Milliseconds until the answer. */
  delay?: number;
  create?: boolean;
  move?: boolean;
  axis?: string;
  reorder?: boolean;
  remote?: boolean;
  auto?: boolean;
  suggest?: boolean;
  fail?: boolean;
  /** Another value loads again. */
  key?: unknown;
}

const wait = (ms = 0) => new Promise<void>((done) => setTimeout(done, ms));
const MONDAY = '2026/11/';
const day = (number: number, time = '') => MONDAY + String(number).padStart(2, '0') + (time && ` ${time}:00`);

export const calendarEvents = () => [
  {
    id: 'standup',
    title: 'Họp đầu tuần',
    start: day(9, '09:00'),
    end: day(9, '09:30'),
    data: { room: 'Sen' },
  },
  {
    id: 'budget',
    title: 'Duyệt ngân sách',
    start: day(11, '14:00'),
    end: day(11, '15:30'),
    color: 'warning',
  },
  { id: 'client', title: 'Đón khách', start: day(12, '09:30'), end: day(12, '10:30'), color: 'success' },
  { id: 'one', title: 'Trao đổi riêng', start: day(12, '10:00'), end: day(12, '10:30'), color: '#663399' },
  { id: 'leave', title: 'Nghỉ phép', start: day(12), end: day(13), allDay: true, color: 'secondary' },
  { id: 'deadline', title: 'Hạn báo cáo', start: day(13), allDay: true, color: 'error' },
  { id: 'night', title: 'Ca đêm', start: day(12, '22:00'), end: day(13, '06:00') },
  {
    ...{ id: 'weekly', title: 'Kiểm kho', start: day(10, '13:00'), end: day(10, '14:00'), color: 'info' },
    occurrence: { seriesId: 'stock', originalStart: day(10, '13:00') },
  },
  { id: 'far', title: 'Tháng sau', start: '2026/12/02 09:00:00', end: '2026/12/02 10:00:00' },
];
export const rooms = [
  { id: 'a', title: 'Phòng Sen', description: '12 chỗ', group: 'Tầng 1', icon: 'meeting_room' },
  { id: 'b', title: 'Phòng Lan', description: '6 chỗ', group: 'Tầng 1' },
  { id: 'c', title: 'Phòng Cúc', group: 'Tầng 2', workingHours: { 1: [{ from: '10:00', to: '16:00' }] } },
];
export const roomEvents = () => [
  { id: 'e1', title: 'Phỏng vấn', resourceId: 'a', start: day(9, '08:00'), end: day(9, '09:30') },
  {
    id: 'e2',
    title: 'Đào tạo',
    resourceId: 'a',
    start: day(9, '09:00'),
    end: day(9, '11:00'),
    color: 'success',
  },
  {
    id: 'e3',
    title: 'Họp nhóm',
    resourceId: 'b',
    start: day(9, '13:00'),
    end: day(9, '14:00'),
    color: 'warning',
  },
  { id: 'e4', title: 'Bảo trì', resourceId: 'c', start: day(10), end: day(11), allDay: true, color: 'error' },
  { id: 'e5', title: 'Trực đêm', resourceId: 'b', start: day(9, '22:00'), end: day(10, '02:00') },
];
export const jobs = [
  {
    ...{ id: 'j/1', title: 'Đơn 101', description: 'Tây Hồ · 1,2 tấn', duration: 90, data: { weight: 1.2 } },
    badges: [{ label: 'Gấp', color: 'error' }, { label: 'Lạnh' }, { label: 'Thứ ba' }],
  },
  { id: 'j2', title: 'Đơn 102', description: 'Hà Đông · 0,4 tấn', duration: 60, data: { weight: 0.4 } },
  { id: 'j3', title: 'Đơn 103', locked: true, data: { weight: 0.5 } },
  { id: 'j4', title: 'Đơn 104', data: { weight: 9 } },
];
export const trucks = [
  { id: 'a', title: 'Xe 01', description: '2,5 tấn', data: { payload: 2.5 } },
  { id: 'b', title: 'Xe 02', description: '1 tấn', data: { payload: 1 } },
];
const loads = () => [
  {
    id: 'x1',
    title: 'Đơn 90',
    resourceId: 'a',
    start: day(9, '08:00'),
    end: day(9, '09:00'),
    data: { weight: 1 },
  },
  {
    id: 'x2',
    title: 'Đơn 91',
    resourceId: 'a',
    start: day(9, '13:00'),
    end: day(9, '14:00'),
    data: { weight: 1.3 },
  },
];
export const columns = [
  { id: 'new', label: 'Mới', color: 'info' },
  { id: 'doing/1', label: 'Đang làm', color: 'warning', prefixIcon: 'build', summary: '2 người' },
  { id: 'done', label: 'Xong', color: 'success' },
  { id: 'old', label: 'Lưu trữ', disabled: true },
];
export const cards = [
  { id: 'c1', columnId: 'new', title: 'Sửa trang chủ', searchText: 'Sửa trang chủ Lan' },
  { id: 'c2', columnId: 'doing/1', title: 'Viết tài liệu' },
  { id: 'c3', columnId: 'new', title: 'Đổi màu nút' },
  { id: 'c4', columnId: 'new', title: 'Kiểm tra biểu mẫu' },
  { id: 'c5', columnId: 'old', title: 'Việc cũ' },
];
export const people = [
  {
    ...{ id: 1, title: 'Lan Phương', description: 'Giám đốc', color: '#4f6bed' },
    children: [
      {
        ...{ id: 2, title: 'Văn Sơn', description: 'Xưởng' },
        children: [
          { id: 3, title: 'Minh Đức' },
          { id: 4, title: 'Thị Hạnh', expanded: false, children: [{ id: 5, title: 'Thu Hà' }] },
        ],
      },
      { id: 6, title: 'Ngọc Anh', description: 'Kế toán', color: 'tomato' },
    ],
  },
];
export const entries = [
  {
    ...{ id: 't1', at: '2026-11-08T10:20:00Z', actor: { name: 'Lê Minh' }, source: 'Web' },
    content: { layout: 'comment', data: { text: 'Khách muốn nhận vào buổi chiều.', edited: true } },
  },
  {
    ...{ id: 't2', at: '2026-11-08T08:00:00Z', actor: { name: 'Trần Hà' } },
    content: {
      layout: 'change',
      data: {
        ...{ title: 'đã sửa đơn', badge: { title: 'Gấp', color: 'error' }, note: 'Qua điện thoại' },
        changes: [
          { label: 'Tổng tiền', from: 1200000, to: 1350000.5 },
          { label: 'Ghi chú', from: null, to: 'Giao tầng 2' },
          {
            label: 'Trạng thái',
            from: { badge: { title: 'Mới' } },
            to: { badge: { title: 'Xong', color: 'success' } },
          },
          { label: 'Kho', from: 'A', to: 'B' },
          { label: 'Xe', from: 'X1', to: 'X2' },
        ],
      },
    },
  },
  {
    ...{ id: 't3', at: '2026-11-06T01:00:00Z', icon: 'payments', color: 'success' },
    content: { layout: 'event', data: { title: 'Đã đặt cọc', note: 'Chuyển khoản' } },
  },
];
export const spots = [
  {
    ...{ id: 's1', title: 'Xe 01', subtitle: 'Hoàng Mai', label: '1', layer: 'busy', color: 'primary' },
    ...{ position: { lat: 20.98, lng: 105.86 }, updatedAt: '2020-01-01T00:00:00Z', data: null },
  },
  {
    ...{ id: 's2', title: 'Xe 02', subtitle: 'Cầu Giấy', label: '2', layer: 'free', color: 'success' },
    ...{ position: { lat: 21.03, lng: 105.79 }, data: null },
  },
  { id: 's3', title: 'Xe 03', layer: 'free', position: null, data: null },
];

/** What an application is asked, without the parts that only live here. */
export const plain = (value: unknown): unknown =>
  JSON.parse(JSON.stringify(value, (key, part) => (key === 'signal' || key === 'data' ? undefined : part)));

export function planningOption(on: Say) {
  const say = (name: string, value: unknown) => on(name, plain(value));
  const decide = async ({ answer = 'accept', delay }: Settings) => {
    await wait(delay);
    if (answer === 'error') throw new Error('offline');
    return answer === 'nothing' ? undefined : answer === 'cancel' ? 'cancel' : answer === 'accept';
  };
  const load = (events: () => unknown[]) => (settings: Settings) => ({
    onLoad: async (args: unknown) => {
      say('load', args);
      await wait(20);
      if (settings.fail) throw new Error('offline');
      return events();
    },
  });
  const made: Record<string, (settings: Settings) => unknown> = {
    calendar: (settings) => ({
      dataSource: load(calendarEvents)(settings),
      ...(settings.create && {
        create: {
          creatable: ({ start }: { start: string }) => !start.startsWith(day(13)),
          onCreate: async (args: { start: string; end: string; allDay: boolean }) => {
            say('create', args);
            const answer = await decide(settings);
            return answer === true ? { id: 'made', title: 'Mới tạo', ...args, signal: undefined } : undefined;
          },
        },
      }),
      ...(settings.move && {
        move: {
          movable: ({ id }: { id: string }) => id !== 'budget',
          onMove: async (request: unknown) => {
            say('ask', request);
            return decide(settings);
          },
        },
      }),
    }),
    scheduler: (settings) => ({
      dataSource: load(roomEvents)(settings),
      ...(settings.create && {
        create: {
          onCreate: async (args: { resourceId: string; start: string; end: string; allDay: boolean }) => {
            say('create', args);
            const { resourceId, start, end, allDay } = args;
            const event = { id: 'made', title: 'Mới tạo', resourceId, start, end, allDay };
            return (await decide(settings)) === true ? event : undefined;
          },
        },
      }),
      ...(settings.move && {
        move: {
          ...(settings.axis && { axis: settings.axis }),
          droppable: ({ event, resource }: { event: { id: string }; resource: { id: string } }) =>
            event.id !== 'e1' || resource.id !== 'b',
          onMove: async (request: unknown) => {
            say('ask', request);
            return decide(settings);
          },
        },
      }),
    }),
    dispatch: (settings) => ({
      dataSource: load(loads)(settings),
      ...(settings.remote && {
        queue: {
          pageSize: 2,
          onLoad: async (args: { cursor: string | null; keyword: string }) => {
            say('queue', args);
            await wait(20);
            const found = jobs.filter(({ title }) => title.includes(args.keyword));
            const start = Number(args.cursor ?? 0);
            const next = start + 2 < found.length ? String(start + 2) : null;
            return { items: found.slice(start, start + 2), nextCursor: next, total: found.length };
          },
        },
      }),
      assignable: (job: { data: { weight: number } }, truck: { data: { payload: number } }) =>
        job.data.weight <= truck.data.payload || `chỉ chở ${truck.data.payload} tấn`,
      capacity: (truck: { data: { payload: number } }, events: { data: { weight: number } }[]) => ({
        used: events.reduce((sum, event) => sum + event.data.weight, 0),
        ...{ max: truck.data.payload, unit: 'tấn' },
      }),
      ...(settings.suggest && {
        suggest: async () => [
          { resourceId: 'a', start: day(9, '10:00'), end: day(9, '11:30'), note: 'Tiện đường' },
          { resourceId: 'b', start: day(9, '15:00'), end: day(9, '16:00') },
        ],
      }),
      onAssign: async (job: { id: string; title: string; data: unknown }, slot: object) => {
        say('ask', [job.id, slot]);
        const answer = await decide(settings);
        return answer === true ? { id: job.id, title: job.title, data: job.data, ...slot } : answer;
      },
      onUnassign: async ({ id, title, data }: { id: string; title: string; data: unknown }) => {
        say('return', id);
        const answer = await decide(settings);
        return answer === true ? { id, title, data } : answer;
      },
    }),
    kanban: (settings) => ({
      ...(settings.remote && {
        pageSize: 2,
        ...(settings.auto && { loadMore: 'auto' }),
        dataSource: {
          onLoad: async (args: { columnId: string; cursor: string | null; keyword: string }) => {
            say('load', args);
            await wait(20);
            if (settings.fail) throw new Error('offline');
            const found = Array.from({ length: args.columnId === 'new' ? 5 : 1 }, (_, index) => ({
              ...{ id: `${args.columnId}-${index}`, columnId: args.columnId },
              title: `Thẻ ${index + 1} ${args.columnId}`,
            })).filter(({ title }) => title.includes(args.keyword));
            const start = Number(args.cursor ?? 0);
            const next = start + 2 < found.length ? String(start + 2) : null;
            const total = args.columnId === 'done' ? undefined : found.length;
            return {
              items: found.slice(start, start + 2),
              nextCursor: next,
              total,
              summary: `Cột ${args.columnId}`,
            };
          },
        },
      }),
      ...(settings.move && {
        move: {
          ...(settings.reorder && { reorder: true }),
          movable: ({ id }: { id: string }) => id !== 'c4',
          droppable: ({ card, to }: { card: { id: string }; to: { id: string } }) =>
            card.id !== 'c3' || to.id !== 'doing/1',
          onMove: async (request: unknown) => {
            say('ask', request);
            return decide(settings);
          },
        },
      }),
    }),
    timeline: (settings) => ({
      pageSize: 2,
      ...(settings.auto && { loadMore: 'auto' }),
      dataSource: {
        onLoad: async (args: { cursor: string | null }) => {
          say('load', args);
          await wait(20);
          if (settings.fail) throw new Error('offline');
          return args.cursor
            ? { items: entries.slice(2), nextCursor: null }
            : { items: entries.slice(0, 2), nextCursor: '2' };
        },
      },
    }),
    /** Draws a button for each marker and says what the panel wants. */
    map: (settings) => ({
      mount: async (
        host: HTMLElement,
        context: { select(id: string): void; reportError(error: unknown): void },
      ) => {
        await wait(20);
        if (settings.fail) throw new Error('offline');
        const root = host.appendChild(document.createElement('div'));
        Object.assign(window, { parityMap: context });
        return {
          setItems: (items: { id: string; title: string; stale: boolean }[]) => {
            say(
              'markers',
              items.map(({ id, stale }) => [id, stale]),
            );
            root.replaceChildren(
              ...items.map(({ id, title }) => {
                const marker = document.createElement('button');
                marker.textContent = 'Trên bản đồ: ' + title;
                marker.onclick = () => context.select(id);
                return marker;
              }),
            );
          },
          highlight: (id: string | null) => say('highlight', [id]),
          focus: (id: string) => say('focus', id),
          fitBounds: (ids?: readonly string[]) => say('fit', [ids ?? null]),
          resize: () => undefined,
          destroy: () => {
            say('destroy', []);
            root.remove();
          },
        };
      },
    }),
  };
  const kept = new Map<string, unknown>();
  return (name: string, settings: Settings = {}): never => {
    const key = name + JSON.stringify(settings);
    if (!kept.has(key)) kept.set(key, made[name]!(settings));
    return kept.get(key) as never;
  };
}
