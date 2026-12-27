import { afterEach, beforeEach, expect, it, vi, type Mock } from 'vitest';
import type { SdFormGenericSchema } from '../../models/form-generic-schema.model.js';
import { documentFromSchema, type BuilderItem } from './builder-document.js';
import { BuilderDrag, type DragStartRequest } from './builder-drag.js';
import type { CanvasGeometry } from './builder-layout.js';
import { startResize } from './builder-resize.js';
import { FormBuilderStore } from './builder-store.js';

const field = (id: string, span = 12) =>
  ({ id, key: id, type: 'textfield', label: id, layout: { span: { desktop: span } } }) as BuilderItem;

const rect = (left: number, top: number, right: number, bottom: number) => ({ left, top, right, bottom });
/** Two rows of 1200 x 100 with a gap of 20, each with one field of full width. */
const GEOMETRY: CanvasGeometry = {
  root: {
    parentId: null,
    ...rect(0, 0, 1200, 400),
    rows: [
      { key: 'a', ...rect(0, 0, 1200, 100), items: [{ id: 'a', ...rect(0, 0, 1200, 100) }] },
      { key: 'b', ...rect(0, 120, 1200, 220), items: [{ id: 'b', ...rect(0, 120, 1200, 220) }] },
    ],
  },
  groups: [],
};

let store: FormBuilderStore;
let drag: BuilderDrag;
let scroller: HTMLElement;
let changes: Mock<() => void>;
let frame: (() => void) | undefined;

const fire = (type: string, x: number, y: number, init: PointerEventInit = {}) => {
  const event = new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    pointerId: 1,
    button: 0,
    clientX: x,
    clientY: y,
    ...init,
  });
  window.dispatchEvent(event);
  return event;
};
const press = (key: string) => {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  window.dispatchEvent(event);
  return event;
};
const down = (x: number, y: number, init: PointerEventInit = {}) =>
  new PointerEvent('pointerdown', { pointerId: 1, button: 0, clientX: x, clientY: y, ...init });
const ids = () => store.doc.elements.map(({ id }) => id);
const moving = (id: string): DragStartRequest => ({
  subject: () => ({ kind: 'move', id }),
  label: id,
  icon: 'x',
  isGroup: false,
  span: 12,
});

beforeEach(() => {
  store = new FormBuilderStore((key) => key);
  store.load(
    documentFromSchema({
      pages: [{ id: 'p', elements: [field('a'), field('b')] }],
    } as unknown as SdFormGenericSchema),
  );
  changes = vi.fn<() => void>();
  store.onChange(changes);
  drag = new BuilderDrag(store);
  scroller = document.createElement('div');
  vi.spyOn(scroller, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 1200, 400));
  drag.registerTarget({ scroller, measure: () => GEOMETRY });
  frame = undefined;
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((next) => {
    frame = () => next(0);
    return 1;
  });
});
afterEach(() => drag.cancel());

it('takes a small movement for a click', () => {
  const subject = vi.fn(moving('b').subject);
  drag.arm(down(10, 150), { ...moving('b'), subject });
  fire('pointermove', 13, 152);
  expect(drag.active).toBe(false);
  fire('pointerup', 13, 152);
  expect(subject).not.toHaveBeenCalled();
  expect(store.state.drag).toBeNull();
  expect(changes).not.toHaveBeenCalled();
});

it('changes the schema once, on the drop', () => {
  drag.arm(down(600, 170), moving('b'));
  fire('pointermove', 600, 60);
  expect(drag.active).toBe(true);
  fire('pointermove', 600, 2);
  expect(store.state.drag).toMatchObject({ label: 'b', intent: { kind: 'row', beforeRowKey: 'a' } });
  expect(changes).not.toHaveBeenCalled();
  fire('pointerup', 600, 2);
  expect(ids()).toEqual(['b', 'a']);
  expect(changes).toHaveBeenCalledOnce();
  expect(store.state).toMatchObject({ drag: null, selectedId: 'b' });
  expect(drag.view()).toEqual({ geometry: null, top: 0, left: 0 });
});

it('makes the new element only when the drag begins, and adds it on the drop', () => {
  const subject = vi.fn(() => ({ kind: 'new' as const, item: field('n') }));
  drag.arm(down(-50, 0), { ...moving('n'), subject });
  expect(subject).not.toHaveBeenCalled();
  fire('pointermove', 600, 398);
  expect(subject).toHaveBeenCalledOnce();
  fire('pointerup', 600, 398);
  expect(ids()).toEqual(['a', 'b', 'n']);
});

it('tells that a drop outside changes nothing', () => {
  drag.arm(down(600, 170), moving('b'));
  fire('pointermove', 1500, 60);
  expect(store.state.drag).toMatchObject({ intent: null, hint: 'outside' });
  fire('pointerup', 1500, 60);
  expect(ids()).toEqual(['a', 'b']);
  expect(changes).not.toHaveBeenCalled();
});

it('ends with Escape, and swallows the click that follows the release', () => {
  const click = vi.fn();
  document.body.addEventListener('click', click);
  drag.arm(down(600, 170), moving('b'));
  fire('pointermove', 600, 2);
  const escape = press('Escape');
  expect(escape.defaultPrevented).toBe(true);
  expect(store.state.drag).toBeNull();
  fire('pointerup', 600, 2);
  document.body.click();
  expect(click).not.toHaveBeenCalled();
  document.body.click();
  expect(click).toHaveBeenCalledOnce();
  expect(ids()).toEqual(['a', 'b']);
  expect(changes).not.toHaveBeenCalled();
  document.body.removeEventListener('click', click);
});

it('leaves Escape alone before the drag has begun', () => {
  drag.arm(down(600, 170), moving('b'));
  expect(press('Escape').defaultPrevented).toBe(false);
});

it('listens to its own pointer only, and only in the design', () => {
  drag.arm(down(600, 170), moving('b'));
  fire('pointermove', 600, 2, { pointerId: 2 });
  expect(drag.active).toBe(false);
  fire('pointermove', 600, 2);
  fire('pointercancel', 600, 2);
  expect(drag.active).toBe(false);
  expect(ids()).toEqual(['a', 'b']);
  drag.arm(down(600, 170, { button: 2 }), moving('b'));
  fire('pointermove', 600, 2);
  expect(drag.active).toBe(false);
  store.setMode('preview');
  drag.arm(down(600, 170), moving('b'));
  fire('pointermove', 600, 2);
  expect(drag.active).toBe(false);
});

it('moves the card at the pointer without a render, and scrolls near an edge', () => {
  const ghost = document.createElement('div');
  drag.arm(down(600, 170), moving('b'));
  fire('pointermove', 600, 390);
  drag.setGhost(ghost);
  expect(ghost.style.transform).toBe('translate(614px, 404px)');
  frame!();
  expect(scroller.scrollTop).toBeGreaterThan(0);
  const { scrollTop } = scroller;
  fire('pointermove', 600, 200);
  expect(ghost.style.transform).toBe('translate(614px, 214px)');
  frame!();
  expect(scroller.scrollTop).toBe(scrollTop);
  scroller.dispatchEvent(new Event('scroll'));
  expect(drag.view().top).toBe(scrollTop);
});

function resize(id: string, x: number) {
  const row = document.createElement('div');
  const cell = row.appendChild(document.createElement('div'));
  vi.spyOn(row, 'clientWidth', 'get').mockReturnValue(1200);
  vi.spyOn(cell, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, x, 100));
  startResize(down(x, 50), store.index().get(id)!.item, cell, store);
}

it('changes the width in whole columns, once, on the release', () => {
  resize('a', 1200);
  fire('pointermove', 640, 50);
  expect(store.state.resize).toEqual({ id: 'a', span: 6, mode: 'desktop' });
  expect(changes).not.toHaveBeenCalled();
  fire('pointermove', 20, 50);
  expect(store.state.resize?.span).toBe(2);
  fire('pointermove', 5000, 50);
  expect(store.state.resize?.span).toBe(12);
  fire('pointermove', 420, 50);
  fire('pointerup', 420, 50);
  expect(changes).toHaveBeenCalledOnce();
  expect(store.doc.elements[0]).toMatchObject({ layout: { span: { desktop: 4 } } });
  expect(store.state).toMatchObject({ resize: null, selectedId: 'a' });
});

it('changes only the width of the device on show', () => {
  store.set({ viewport: 'tablet' });
  resize('a', 1200);
  fire('pointermove', 600, 50);
  fire('pointerup', 600, 50);
  expect(store.doc.elements[0]).toMatchObject({ layout: { span: { desktop: 12, tablet: 6 } } });
});

it('keeps the width with Escape, and when it ends where it began', () => {
  resize('a', 1200);
  fire('pointermove', 600, 50);
  expect(press('Escape').defaultPrevented).toBe(true);
  expect(store.state.resize).toBeNull();
  fire('pointerup', 600, 50);
  resize('a', 1200);
  fire('pointermove', 600, 50);
  fire('pointermove', 1200, 50);
  fire('pointerup', 1200, 50);
  expect(changes).not.toHaveBeenCalled();
});
