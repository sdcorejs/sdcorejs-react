import type { SdSchedulerEvent, SdSchedulerResource } from '../../scheduler/index.js';
import type { SdDispatchJob } from './dispatch-board.model.js';

export interface Cargo {
  readonly weight: number;
}
export interface Truck {
  readonly payload: number;
}
export type Job = SdDispatchJob<Cargo>;
export type Trip = SdSchedulerEvent<Cargo>;

export const trucks = (): SdSchedulerResource<Truck>[] => [
  { id: 'a', title: 'Truck A', description: '2.5 t', icon: 'local_shipping', data: { payload: 2.5 } },
  { id: 'b', title: 'Truck B', description: '1 t', icon: 'local_shipping', data: { payload: 1 } },
  { id: 'c', title: 'Truck C', description: '5 t', data: { payload: 5 } },
];

/** On Monday 2026/11/09. */
export const trips = (): Trip[] => [
  {
    ...{ id: 'trip-1', title: 'Order 90', resourceId: 'a', data: { weight: 1 } },
    ...{ start: '2026/11/09 08:00:00', end: '2026/11/09 09:00:00' },
  },
  {
    ...{ id: 'trip-2', title: 'Order 91', resourceId: 'a', data: { weight: 0.8 } },
    ...{ start: '2026/11/09 13:00:00', end: '2026/11/09 14:00:00' },
  },
];

export const orders = (): Job[] => [
  {
    ...{ id: 'job/1', title: 'Order 101', description: 'North · 1.2 t', duration: 90 },
    ...{ badges: [{ label: 'Urgent', color: 'error' }, { label: 'Cold' }, { label: 'Third' }] },
    data: { weight: 1.2 },
  },
  { id: 'job-2', title: 'Order 102', description: 'South · 0.4 t', duration: 60, data: { weight: 0.4 } },
  { id: 'job-3', title: 'Order 103', description: 'West · 0.6 t', locked: true, data: { weight: 0.6 } },
  { id: 'job-4', title: 'Order 104', description: 'East · 2 t', data: { weight: 2 } },
];

/** What the trips of a truck weigh, against what it can take. */
export const tonnes = ({ data }: SdSchedulerResource<Truck>, events: readonly Trip[]) => ({
  used: events.reduce((sum, event) => sum + (event.data?.weight ?? 0), 0),
  max: data!.payload,
  unit: 't',
});
