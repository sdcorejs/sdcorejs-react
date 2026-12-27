import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EditDebounce, EditThrottle } from './edit-cadence.js';

const tick = (ms: number) => void vi.advanceTimersByTime(ms);
let sent: string[];
beforeEach(() => {
  vi.useFakeTimers();
  sent = [];
});
afterEach(() => vi.useRealTimers());

describe('EditDebounce', () => {
  let edits: EditDebounce;
  beforeEach(() => {
    edits = new EditDebounce((value) => sent.push(value), 100);
  });

  it('sends the last text after a pause', () => {
    edits.push('first');
    tick(50);
    edits.push('latest');
    tick(99);
    expect(sent).toEqual([]);
    tick(1);
    expect(sent).toEqual(['latest']);
    tick(1000);
    expect(sent).toEqual(['latest']);
  });

  it('sends nothing for a document that was replaced', () => {
    edits.push('old');
    edits.cancel();
    tick(1000);
    expect(sent).toEqual([]);
  });

  it('waits for an input method, and then sends at once what is overdue', () => {
    edits.push('before');
    tick(50);
    edits.compose(true);
    tick(500);
    edits.push('final');
    expect(sent).toEqual([]);
    edits.compose(false);
    tick(0);
    expect(sent).toEqual(['final']);
  });

  it('keeps the time that is left when an input method is quick', () => {
    edits.push('before');
    tick(20);
    edits.compose(true);
    tick(20);
    edits.push('final');
    edits.compose(false);
    tick(59);
    expect(sent).toEqual([]);
    tick(1);
    expect(sent).toEqual(['final']);
  });

  it('sends at once what waits, and nothing twice', () => {
    edits.flush();
    edits.push('text');
    edits.compose(true);
    edits.flush();
    expect(sent).toEqual([]);
    edits.compose(false);
    edits.flush();
    expect(sent).toEqual(['text']);
    edits.flush();
    tick(1000);
    expect(sent).toEqual(['text']);
  });

  it('forgets an old text also while letters are composed', () => {
    edits.push('old');
    edits.compose(true);
    tick(250);
    edits.cancel();
    edits.compose(false);
    tick(1000);
    expect(sent).toEqual([]);
  });
});

describe('EditThrottle', () => {
  let edits: EditThrottle;
  beforeEach(() => {
    edits = new EditThrottle((value) => sent.push(value), 500);
  });

  it('sends the first text at once and the last one of each span', () => {
    edits.push('first');
    expect(sent).toEqual(['first']);
    tick(100);
    edits.push('second');
    tick(100);
    edits.push('third');
    tick(299);
    expect(sent).toEqual(['first']);
    tick(1);
    expect(sent).toEqual(['first', 'third']);
    tick(100);
    edits.push('fourth');
    tick(400);
    expect(sent).toEqual(['first', 'third', 'fourth']);
    tick(500);
    edits.push('fifth');
    expect(sent.at(-1)).toBe('fifth');
  });

  it('does not repeat a single change', () => {
    edits.push('single');
    tick(2000);
    expect(sent).toEqual(['single']);
  });

  it('starts anew after the document was replaced', () => {
    edits.push('first');
    edits.push('stale');
    edits.cancel();
    edits.push('new');
    expect(sent).toEqual(['first', 'new']);
    tick(1000);
    expect(sent).toEqual(['first', 'new']);
  });

  it('lets the owner replace the document while it gets a text', () => {
    edits = new EditThrottle((value) => {
      sent.push(value);
      edits.cancel();
    }, 500);
    edits.push('first');
    edits.push('second');
    expect(sent).toEqual(['first', 'second']);
  });

  it('waits for an input method and keeps the time that is left', () => {
    edits.push('leading');
    tick(100);
    edits.push('pending');
    edits.compose(true);
    tick(100);
    edits.push('final');
    edits.compose(false);
    tick(299);
    expect(sent).toEqual(['leading']);
    tick(1);
    expect(sent).toEqual(['leading', 'final']);
  });

  it('sends at once what is overdue after an input method', () => {
    edits.push('leading');
    edits.push('pending');
    edits.compose(true);
    tick(900);
    edits.push('final');
    expect(sent).toEqual(['leading']);
    edits.compose(false);
    tick(0);
    expect(sent).toEqual(['leading', 'final']);
  });

  it('sends the first change only once the letters are composed', () => {
    edits.compose(true);
    edits.push('final');
    tick(900);
    expect(sent).toEqual([]);
    edits.compose(false);
    expect(sent).toEqual(['final']);
    tick(1000);
    expect(sent).toEqual(['final']);
  });

  it('sends the text in the new format in its turn', () => {
    edits.push('<p>Leading</p>');
    tick(100);
    edits.push('<p>Final</p>');
    edits.convert();
    tick(100);
    edits.converted('Final');
    tick(299);
    expect(sent).toEqual(['<p>Leading</p>']);
    tick(1);
    expect(sent).toEqual(['<p>Leading</p>', 'Final']);
  });

  it('keeps a text as long as the format can not hold it', () => {
    edits.push('<p>Leading</p>');
    edits.push('<p>Rich</p>');
    edits.convert();
    tick(2000);
    edits.push('<p>Richer</p>');
    expect(sent).toEqual(['<p>Leading</p>']);
    edits.converted('<p>Richer</p>');
    tick(0);
    expect(sent).toEqual(['<p>Leading</p>', '<p>Richer</p>']);
  });
});
