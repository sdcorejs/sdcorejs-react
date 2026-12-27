// The planning pages: a furniture workshop with its appointments, deliveries and orders, kept in memory.
import { useMemo, useState } from 'react';
import { SdBadge } from '@sdcorejs/react/components/badge';
import { SdCalendar, type SdCalendarEvent, type SdCalendarOption } from '@sdcorejs/react/components/calendar';
import {
  SdDispatchBoard,
  type SdDispatchJob,
  type SdDispatchOption,
} from '@sdcorejs/react/components/dispatch-board';
import {
  SdKanban,
  type SdKanbanCard,
  type SdKanbanColumn,
  type SdKanbanOption,
} from '@sdcorejs/react/components/kanban';
import {
  SdScheduler,
  type SdSchedulerEvent,
  type SdSchedulerOption,
  type SdSchedulerResource,
} from '@sdcorejs/react/components/scheduler';
import { SdServicesProvider } from '@sdcorejs/react/services';
import { Choice, Playground, Reference, Toggle } from './ui';

const pad = (value: number) => String(value).padStart(2, '0');
/** A day of this week, counted from Monday, with an hour such as 8.5. */
function at(offset: number, hour?: number): string {
  const day = new Date();
  day.setDate(day.getDate() - ((day.getDay() + 6) % 7) + offset);
  const date = `${day.getFullYear()}/${pad(day.getMonth() + 1)}/${pad(day.getDate())}`;
  return hour === undefined ? date : `${date} ${pad(Math.floor(hour))}:${pad((hour % 1) * 60)}:00`;
}
const today = () => (new Date().getDay() + 6) % 7;
const pause = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

const answers = ['accept', 'reject', 'error'] as const;
type Answer = (typeof answers)[number];
const answerLabels = { accept: 'Đồng ý', reject: 'Từ chối', error: 'Lỗi' };

/** The part of a backend that a page needs here. */
class Backend<T extends { id: string }> {
  #rows: readonly T[];
  #answer: Answer = 'accept';
  constructor(rows: readonly T[]) {
    this.#rows = rows;
  }
  answerWith(answer: Answer) {
    this.#answer = answer;
  }
  async load(): Promise<readonly T[]> {
    await pause(250);
    return this.#rows;
  }
  async #decide(): Promise<boolean> {
    await pause(600);
    if (this.#answer === 'error') throw new Error('offline');
    return this.#answer === 'accept';
  }
  async save(id: string, change: Partial<T>): Promise<boolean> {
    const accepted = await this.#decide();
    if (accepted) this.#rows = this.#rows.map((row) => (row.id === id ? { ...row, ...change } : row));
    return accepted;
  }
  async add(row: T): Promise<T | false> {
    if (!(await this.#decide())) return false;
    this.#rows = [...this.#rows, row];
    return row;
  }
  async remove(id: string): Promise<boolean> {
    const accepted = await this.#decide();
    if (accepted) this.#rows = this.#rows.filter((row) => row.id !== id);
    return accepted;
  }
}

/** The answer of the backend, as a state of the page. */
function useAnswer(backend: Backend<never>): [Answer, (next: Answer) => void] {
  const [answer, set] = useState<Answer>('accept');
  return [
    answer,
    (next) => {
      backend.answerWith(next);
      set(next);
    },
  ];
}
const AnswerChoice = ({ value, set }: { value: Answer; set: (next: Answer) => void }) => (
  <Choice label="Backend trả lời" labels={answerLabels} values={answers} value={value} set={set} />
);

// The calendar.

const appointments = (): SdCalendarEvent[] => [
  { id: 'a1', title: 'Đo nhà anh Quân', start: at(0, 9), end: at(0, 10.5) },
  { id: 'a2', title: 'Họp xưởng', start: at(1, 8), end: at(1, 8.5), color: 'secondary' },
  { id: 'a3', title: 'Chốt mẫu tủ bếp', start: at(1, 14), end: at(1, 15), color: 'warning' },
  { id: 'a4', title: 'Giao quán Hiên Nhà', start: at(2, 9.5), end: at(2, 11.5), color: 'success' },
  { id: 'a5', title: 'Gọi nhà cung cấp gỗ', start: at(2, 10), end: at(2, 10.5) },
  {
    ...{ id: 'a6', title: 'Kiểm kho', start: at(3, 13.5), end: at(3, 15), color: 'info' },
    occurrence: { seriesId: 'kho', originalStart: at(3, 13.5) },
  },
  { id: 'a7', title: 'Hội chợ nội thất', start: at(3), end: at(4), allDay: true, color: 'warning' },
  { id: 'a8', title: 'Bảo hành khách sạn Bến Xuân', start: at(4, 15), end: at(4, 17), color: 'error' },
];

export function CalendarPage() {
  const [run, restart] = useState(0);
  return <CalendarDemo key={run} onReset={() => restart(run + 1)} />;
}
function CalendarDemo({ onReset }: { onReset: () => void }) {
  const [backend] = useState(() => new Backend(appointments()));
  const [answer, setAnswer] = useAnswer(backend as Backend<never>);
  const [readonly, setReadonly] = useState(false);
  const [hideWeekends, setHideWeekends] = useState(false);
  const [message, report] = useState('Chưa có thay đổi');
  const option = useMemo<SdCalendarOption>(
    () => ({
      dataSource: { onLoad: () => backend.load() },
      create: {
        onCreate: async ({ start, end, allDay }) => {
          const event = { id: 'new-' + start, title: 'Hẹn mới', start, end, allDay };
          return (await backend.add(event)) || undefined;
        },
      },
      move: { onMove: ({ event, to }) => backend.save(event.id, to) },
    }),
    [backend],
  );
  return (
    <>
      <Playground
        wide
        code={`const option = useMemo<SdCalendarOption>(() => ({
  dataSource: { onLoad: ({ from, to, signal }) => api.meetings(from, to, signal) },
  create: { onCreate: ({ start, end }) => openForm({ start, end }) },
  move: { onMove: ({ event, to }) => api.reschedule(event.id, to) },
}), []);

<SdCalendar option={option}${readonly ? ' readonly' : ''}${hideWeekends ? ' hideWeekends' : ''} />`}
        feedback={message}
        onReset={onReset}
        controls={
          <>
            <AnswerChoice value={answer} set={setAnswer} />
            <Toggle label="Ẩn cuối tuần" value={hideWeekends} set={setHideWeekends} />
            <Toggle label="Chỉ xem" value={readonly} set={setReadonly} />
          </>
        }
      >
        <div className="planning-frame">
          <SdCalendar
            autoId="workshop"
            option={option}
            readonly={readonly}
            hideWeekends={hideWeekends}
            onSelect={({ title }) => report('Đang chọn: ' + title)}
            onMove={({ event, to }) => report(`Đã dời ${event.title}: ${to.start}`)}
            onMoveError={({ request, reason }) => report(`Không dời được ${request.event.title} (${reason})`)}
          />
        </div>
      </Playground>
      <Reference name="SdCalendar" path="components/calendar" />
    </>
  );
}

// The scheduler.

interface Vehicle {
  payload: number;
}
interface Load {
  weight: number;
}
type Trip = SdSchedulerEvent<Load>;

const vehicles: SdSchedulerResource<Vehicle>[] = [
  {
    ...{ id: 'v1', title: '29C-118.42', description: 'Tải 2,5 tấn', group: 'Xe tải', icon: 'local_shipping' },
    data: { payload: 2.5 },
  },
  {
    ...{ id: 'v2', title: '29C-207.15', description: 'Tải 1 tấn', group: 'Xe tải', icon: 'local_shipping' },
    data: { payload: 1 },
  },
  {
    ...{ id: 'v3', title: '30H-551.09', description: 'Tải 5 tấn', group: 'Xe tải', icon: 'local_shipping' },
    data: { payload: 5 },
  },
  {
    ...{ id: 't1', title: 'Đội anh Sơn', description: '3 thợ lắp đặt', group: 'Đội lắp đặt' },
    ...{ icon: 'group', data: { payload: 0.2 } },
  },
  {
    ...{ id: 't2', title: 'Đội chị Hạnh', description: '2 thợ lắp đặt', group: 'Đội lắp đặt' },
    ...{ icon: 'group', data: { payload: 0.2 } },
  },
];
const trip = (
  id: string,
  title: string,
  resourceId: string,
  [from, to]: [number, number],
  weight: number,
  color?: string,
  day = today(),
): Trip => ({ id, title, resourceId, start: at(day, from), end: at(day, to), color, data: { weight } });
const trips = (): Trip[] => [
  trip('x1', 'DH-1041 Hoàng Mai', 'v1', [8, 9.5], 1.2),
  trip('x2', 'DH-1044 Long Biên', 'v1', [13, 15], 0.8, 'success'),
  trip('x3', 'DH-1042 Cầu Giấy', 'v2', [8.5, 10], 0.7, 'warning'),
  trip('x4', 'DH-1047 Bến Xuân', 'v3', [9, 12], 4.1),
  trip('x5', 'Lắp tủ bếp', 't1', [9, 11.5], 0.1, 'info'),
  trip('x6', 'Lắp giường', 't2', [14, 16], 0.1, 'info'),
  trip('x7', 'DH-1050 Hà Đông', 'v2', [9, 10.5], 0.6, undefined, today() + 1),
  trip('x8', 'DH-1052 Đông Anh', 'v3', [13, 17], 3.2, undefined, today() + 2),
];

const people = ['Nguyễn Văn Sơn', 'Lê Thị Hạnh', 'Phạm Minh Đức', 'Trần Thu Hà'].map((title, index) => ({
  ...{ id: 'p' + index, title, group: index < 2 ? 'Xưởng' : 'Văn phòng', icon: 'person' },
}));
interface Shift {
  code: string;
}
const shifts = (): SdSchedulerEvent<Shift>[] =>
  people.flatMap(({ id, title }, person) =>
    Array.from({ length: 45 }, (_, index) => index - 20)
      .filter((offset) => (offset + 70) % 7 < 5)
      .map((offset) => {
        const off = (offset + person * 5 + 70) % 13 === 0;
        return {
          ...{ id: `${id}-${offset}`, title, resourceId: id, start: at(offset), allDay: true },
          ...{ color: off ? 'warning' : 'success', data: { code: off ? 'P' : 'X' } },
        };
      }),
  );
const sheet: SdSchedulerOption<Shift> = { dataSource: { onLoad: shifts } };

const kinds = ['trips', 'sheet'] as const;
type Kind = (typeof kinds)[number];

export function SchedulerPage() {
  const [run, restart] = useState(0);
  return <SchedulerDemo key={run} onReset={() => restart(run + 1)} />;
}
function SchedulerDemo({ onReset }: { onReset: () => void }) {
  const [backend] = useState(() => new Backend(trips()));
  const [answer, setAnswer] = useAnswer(backend as Backend<never>);
  const [kind, setKind] = useState<Kind>('trips');
  const [readonly, setReadonly] = useState(false);
  const [message, report] = useState('Chưa có thay đổi');
  const option = useMemo<SdSchedulerOption<Load, Vehicle>>(
    () => ({
      dataSource: { onLoad: () => backend.load() },
      create: {
        onCreate: async ({ start, end, allDay, resourceId }) => {
          const event = {
            ...{ id: `new-${resourceId}-${start}`, title: 'Chuyến mới', resourceId },
            ...{ start, end, allDay, data: { weight: 0.1 } },
          };
          return (await backend.add(event as Trip)) || undefined;
        },
      },
      move: {
        droppable: ({ event, resource }) => event.data!.weight <= resource.data!.payload,
        onMove: ({ event, to }) => backend.save(event.id, to),
      },
    }),
    [backend],
  );
  return (
    <>
      <Playground
        wide
        code={
          kind === 'trips'
            ? `const option = useMemo<SdSchedulerOption<Load, Vehicle>>(() => ({
  dataSource: { onLoad: ({ from, to, resourceIds }) => api.trips(from, to, resourceIds) },
  create: { onCreate: ({ start, end, resource }) => openForm({ start, end, resource }) },
  move: {
    droppable: ({ event, resource }) => event.data.weight <= resource.data.payload,
    onMove: ({ event, to }) => api.move(event.id, to),
  },
}), []);

<SdScheduler option={option} resources={vehicles} resourceLabel="Xe và đội"${readonly ? ' readonly' : ''} />`
            : `<SdScheduler
  option={option}
  resources={people}
  resourceLabel="Nhân viên"
  view="month"
  renderCell={({ events, off }) => events[0]?.data?.code ?? (off ? '' : '–')}
  onCellSelect={({ resource, date }) => openDay(resource, date)}
/>`
        }
        feedback={message}
        onReset={onReset}
        controls={
          <>
            <Choice
              label="Dữ liệu"
              labels={{ trips: 'Chuyến giao', sheet: 'Bảng công' }}
              values={kinds}
              value={kind}
              set={setKind}
            />
            <AnswerChoice value={answer} set={setAnswer} />
            <Toggle label="Chỉ xem" value={readonly} set={setReadonly} />
          </>
        }
      >
        <div className="planning-frame">
          {kind === 'trips' ? (
            <SdScheduler
              autoId="trips"
              option={option}
              resources={vehicles}
              resourceLabel="Xe và đội"
              readonly={readonly}
              onSelect={({ title }) => report('Đang chọn: ' + title)}
              onMove={({ event, to, resource }) =>
                report(`Đã dời ${event.title}: ${resource.title}, ${to.start}`)
              }
              onMoveError={({ request, reason }) =>
                report(`Không dời được ${request.event.title} (${reason})`)
              }
            />
          ) : (
            <SdScheduler
              autoId="sheet"
              option={sheet}
              resources={people}
              resourceLabel="Nhân viên"
              view="month"
              views={['month']}
              renderCell={({ events, off }) => events[0]?.data?.code ?? (off ? '' : '–')}
              onCellSelect={({ resource, date }) => report(`${resource.title}, ${date}`)}
            />
          )}
        </div>
      </Playground>
      <Reference name="SdScheduler" path="components/scheduler" />
    </>
  );
}

// The dispatch board.

const waiting = (): SdDispatchJob<Load>[] => [
  {
    ...{ id: 'DH-1061', title: 'DH-1061 Bàn ăn 6 ghế', description: 'Tây Hồ · 0,9 tấn', duration: 90 },
    ...{ badges: [{ label: 'Gấp', color: 'error' }], data: { weight: 0.9 } },
  },
  {
    ...{ id: 'DH-1062', title: 'DH-1062 Tủ áo bốn cánh', description: 'Thanh Xuân · 0,4 tấn', duration: 60 },
    data: { weight: 0.4 },
  },
  {
    ...{ id: 'DH-1063', title: 'DH-1063 Quầy lễ tân', description: 'Bến Xuân · 3 tấn', duration: 180 },
    ...{ badges: [{ label: 'Hai người', color: 'info' }], data: { weight: 3 } },
  },
  {
    ...{ id: 'DH-1064', title: 'DH-1064 Kệ sách', description: 'Đống Đa · chờ khách xác nhận' },
    ...{ locked: true, data: { weight: 0.3 } },
  },
  {
    ...{ id: 'DH-1065', title: 'DH-1065 Giường 1m8', description: 'Hà Đông · 0,6 tấn', duration: 60 },
    data: { weight: 0.6 },
  },
];
const trucks = vehicles
  .filter(({ group }) => group === 'Xe tải')
  .map((truck) => ({ ...truck, group: undefined }));
const tonnes = (value: number) => value.toLocaleString('vi-VN') + ' tấn';

export function DispatchPage() {
  const [run, restart] = useState(0);
  return <DispatchDemo key={run} onReset={() => restart(run + 1)} />;
}
function DispatchDemo({ onReset }: { onReset: () => void }) {
  const [backend] = useState(
    () => new Backend(trips().filter(({ resourceId }) => resourceId.startsWith('v'))),
  );
  const [queue] = useState(waiting);
  const [answer, setAnswer] = useAnswer(backend as Backend<never>);
  const [readonly, setReadonly] = useState(false);
  const [message, report] = useState('Chưa có thay đổi');
  const option = useMemo<SdDispatchOption<Load, Load, Vehicle>>(
    () => ({
      dataSource: { onLoad: () => backend.load() },
      assignable: (job, { data }) =>
        job.data!.weight <= data!.payload ||
        `xe chở ${tonnes(data!.payload)}, đơn nặng ${tonnes(job.data!.weight)}`,
      capacity: ({ data }, events) => ({
        used: Math.round(events.reduce((sum, event) => sum + event.data!.weight, 0) * 10) / 10,
        ...{ max: data!.payload, unit: 'tấn' },
      }),
      suggest: async ({ duration = 60 }) => {
        await pause(300);
        const hours = [
          { id: 'v1', hour: 10, note: 'Tiện đường' },
          { id: 'v2', hour: 13 },
          { id: 'v3', hour: 15 },
        ];
        return hours.map(({ id, hour, note }) => ({
          ...{ resourceId: id, start: at(today(), hour), end: at(today(), hour + duration / 60), note },
        }));
      },
      onAssign: ({ id, title, data }, { resourceId, start, end, allDay }) =>
        backend.add({ id, title, resourceId, start, end, allDay, data: data! }),
      onUnassign: async ({ id, title, data }) => {
        const job = waiting().find((other) => other.id === id) ?? { id, title, data, duration: 60 };
        return (await backend.remove(id)) && job;
      },
      move: {
        droppable: ({ event, resource }) => event.data!.weight <= resource.data!.payload,
        onMove: ({ event, to }) => backend.save(event.id, to),
      },
    }),
    [backend],
  );
  return (
    <>
      <Playground
        wide
        code={`const option = useMemo<SdDispatchOption<Order, Order, Vehicle>>(() => ({
  dataSource: { onLoad: ({ from, to, resourceIds }) => api.trips(from, to, resourceIds) },
  assignable: (order, vehicle) => order.data.weight <= vehicle.data.payload || 'quá tải',
  capacity: (vehicle, trips) => ({ used: weightOf(trips), max: vehicle.data.payload, unit: 'tấn' }),
  suggest: (order) => api.freeSlots(order.id),
  onAssign: (order, slot) => api.assign(order.id, slot),
  onUnassign: (trip) => api.unassign(trip.id),
}), []);

<SdDispatchBoard resources={vehicles} queue={orders} option={option}${readonly ? ' readonly' : ''} />`}
        feedback={message}
        onReset={onReset}
        controls={
          <>
            <AnswerChoice value={answer} set={setAnswer} />
            <Toggle label="Chỉ xem" value={readonly} set={setReadonly} />
          </>
        }
      >
        <SdServicesProvider>
          <div className="planning-frame">
            <SdDispatchBoard
              autoId="dispatch"
              headingLevel={2}
              resources={trucks}
              queue={queue}
              option={option}
              readonly={readonly}
              onPlacementChange={(job) => report(job ? 'Đang xếp ' + job.title : 'Không xếp đơn nào')}
              onAssigned={({ job, start }) => report(`Đã xếp ${job.title} lúc ${start}`)}
              onAssignError={({ job, reason }) => report(`Không xếp được ${job.title} (${reason})`)}
              onUnassigned={({ event }) => report('Đã trả lại ' + event.title)}
            />
          </div>
        </SdServicesProvider>
      </Playground>
      <Reference name="SdDispatchBoard" path="components/dispatch-board" />
    </>
  );
}

// The kanban.

interface Order {
  customer: string;
  total: number;
  due: string;
}
const steps: SdKanbanColumn[] = [
  { id: 'new', label: 'Mới nhận', color: 'info' },
  { id: 'making', label: 'Đang đóng', color: 'warning' },
  { id: 'paint', label: 'Sơn và kiểm tra', color: 'primary' },
  { id: 'done', label: 'Đã giao', color: 'success' },
];
const customers = ['Trần Thu Hà', 'Lê Minh Quân', 'Quán Hiên Nhà', 'Phạm Ngọc Anh', 'Khách sạn Bến Xuân'];
const goods = ['Bàn ăn 6 ghế', 'Tủ áo bốn cánh', 'Kệ sách treo tường', 'Giường 1m8', 'Tủ bếp chữ L'];
const orderCard = (columnId: string, number: number): SdKanbanCard<Order> => {
  const customer = customers[number % customers.length]!;
  const title = `DH-${number} ${goods[number % goods.length]}`;
  return {
    ...{ id: 'DH-' + number, columnId, title, searchText: `${title} ${customer}` },
    data: { customer, total: 3_200_000 + ((number * 1_750_000) % 24_000_000), due: at(number % 9) },
  };
};
const orders = [
  ...[1070, 1069, 1068, 1067].map((number) => orderCard('new', number)),
  ...[1066, 1063, 1062].map((number) => orderCard('making', number)),
  ...[1061, 1059].map((number) => orderCard('paint', number)),
  ...[1058, 1057, 1055, 1054, 1052].map((number) => orderCard('done', number)),
];
/** The same columns in pages, with more cards than fit. */
const pageOf = (columnId: string, cursor: string | null, size: number, keyword: string) => {
  const column = steps.findIndex(({ id }) => id === columnId);
  const text = keyword.toLowerCase();
  const all = Array.from({ length: 23 - column * 5 }, (_, index) =>
    orderCard(columnId, 1200 - column * 40 - index),
  ).filter(({ searchText }) => searchText!.toLowerCase().includes(text));
  const start = Number(cursor ?? 0);
  return {
    ...{ items: all.slice(start, start + size), total: all.length },
    nextCursor: start + size < all.length ? String(start + size) : null,
  };
};
const money = (value: number) => value.toLocaleString('vi-VN') + ' đ';
const sources = ['items', 'pages'] as const;

const renderOrder = ({ card }: { card: SdKanbanCard<Order> }) => (
  <span className="order-card">
    <strong>{card.title}</strong> <span>{card.data!.customer}</span>{' '}
    <span className="order-card__foot">
      <SdBadge
        type="tag"
        color="secondary"
        title={'Giao ' + card.data!.due.split('/').slice(1).reverse().join('/')}
      />{' '}
      <span>{money(card.data!.total)}</span>
    </span>
  </span>
);

export function KanbanPage() {
  const [run, restart] = useState(0);
  return <KanbanDemo key={run} onReset={() => restart(run + 1)} />;
}
function KanbanDemo({ onReset }: { onReset: () => void }) {
  const [backend] = useState(() => new Backend(orders));
  const [answer, setAnswer] = useAnswer(backend as Backend<never>);
  const [source, setSource] = useState<(typeof sources)[number]>('items');
  const [reorder, setReorder] = useState(false);
  const [readonly, setReadonly] = useState(false);
  const [message, report] = useState('Chưa có thay đổi');
  const option = useMemo<SdKanbanOption<Order>>(
    () => ({
      ...(source === 'pages' && {
        pageSize: 6,
        dataSource: {
          onLoad: async ({ columnId, cursor, pageSize, keyword }) => {
            await pause(400);
            return pageOf(columnId, cursor, pageSize, keyword);
          },
        },
      }),
      move: {
        reorder,
        // What was delivered does not come back.
        droppable: ({ from }) => from.id !== 'done',
        onMove: ({ card, to }) => backend.save(card.id, { columnId: to.columnId }),
      },
    }),
    [backend, source, reorder],
  );
  return (
    <>
      <Playground
        wide
        code={`const option = useMemo<SdKanbanOption<Order>>(() => ({${
          source === 'pages'
            ? `
  pageSize: 6,
  dataSource: { onLoad: ({ columnId, cursor, keyword }) => api.orders(columnId, cursor, keyword) },`
            : ''
        }
  move: {${reorder ? '\n    reorder: true,' : ''}
    droppable: ({ from }) => from.id !== 'done',
    onMove: ({ card, to }) => api.moveOrder(card.id, to.columnId),
  },
}), []);

<SdKanban
  columns={steps}${source === 'items' ? '\n  items={orders}' : ''}
  option={option}
  searchable${readonly ? '\n  readonly' : ''}
  renderCard={({ card }) => <OrderCard order={card.data} />}
/>`}
        feedback={message}
        onReset={onReset}
        controls={
          <>
            <Choice
              label="Dữ liệu"
              labels={{ items: 'Có sẵn', pages: 'Nạp từng trang' }}
              values={sources}
              value={source}
              set={setSource}
            />
            <AnswerChoice value={answer} set={setAnswer} />
            <Toggle label="Có thứ tự trong cột" value={reorder} set={setReorder} />
            <Toggle label="Chỉ xem" value={readonly} set={setReadonly} />
          </>
        }
      >
        <SdKanban
          key={source}
          autoId="orders"
          headingLevel={2}
          columns={steps}
          items={source === 'items' ? orders : undefined}
          option={option}
          searchable
          readonly={readonly}
          renderCard={renderOrder}
          onSelect={({ title }) => report('Đang chọn: ' + title)}
          onMove={({ card, to }) =>
            report(`Đã chuyển ${card.id} sang ${steps.find(({ id }) => id === to.columnId)?.label}`)
          }
          onMoveError={({ request, reason }) => report(`Không chuyển được ${request.card.id} (${reason})`)}
        />
      </Playground>
      <Reference name="SdKanban" path="components/kanban" />
    </>
  );
}
