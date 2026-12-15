import { ɵSdScanDuplicateLog, ɵSdScanQueue } from './scan-input.wedge.js';
import type { SdScanEvent, SdScanFormat, SdScanSource, SdScanResult } from './scan-input.model.js';
import type { SdScanInputProps } from './scan-input.types.js';

interface Item extends Omit<SdScanEvent, 'result'> {
  count: number;
}
interface PipelineOptions extends Pick<
  SdScanInputProps,
  'duplicateWindow' | 'duplicate' | 'validate' | 'queueSize' | 'onSdScanError' | 'onSdScan'
> {
  enabled: boolean;
  accept: (code: string) => void;
  busy: (checking: boolean) => void;
  checking: (code: string) => void;
  finish: (event: SdScanEvent, count: number) => void;
  refuse: (code: string, at: Date, reason: 'queue-full' | 'validate-failed', count: number) => void;
  restore: () => void;
}

/** One validator per mounted field. Waiting items retain the timestamp and count from enqueue. */
export class ScanPipeline {
  private readonly log = new ɵSdScanDuplicateLog();
  private readonly waiting = new ɵSdScanQueue<Item>();
  private readonly controller = new AbortController();
  private running = false;
  constructor(private readonly current: () => PipelineOptions) {}
  send(raw: string, source: SdScanSource, format?: SdScanFormat) {
    const code = raw.trim();
    const options = this.current();
    if (!code || !options.enabled || this.controller.signal.aborted) return;
    const at = new Date();
    const count = this.log.record(code, at.getTime(), options.duplicateWindow ?? 10000);
    const item = { code, source, format, at, count };
    if (!this.running) void this.run(item);
    else if (!this.waiting.offer(item, options.queueSize ?? 5)) {
      this.log.forget(code, at.getTime());
      options.onSdScanError?.({ code, reason: 'queue-full' });
      options.refuse(code, at, 'queue-full', this.waiting.size + 1);
    }
  }
  undo(event: SdScanEvent) {
    this.log.forget(event.code, event.at.getTime());
  }
  discard() {
    let item = this.waiting.take();
    while (item) {
      this.log.forget(item.code, item.at.getTime());
      item = this.waiting.take();
    }
  }
  destroy() {
    this.controller.abort();
    this.waiting.clear();
    this.log.clear();
  }
  private async run(first: Item) {
    this.running = true;
    this.current().busy(true);
    let item: Item | undefined = first;
    try {
      while (item && !this.controller.signal.aborted) {
        await this.process(item);
        if (this.controller.signal.aborted) return;
        if (!this.current().enabled) this.discard();
        this.current().restore();
        item = this.waiting.take();
      }
    } finally {
      this.running = false;
      if (!this.controller.signal.aborted) this.current().busy(false);
    }
  }
  private async process({ code, source, format, at, count }: Item) {
    const { signal } = this.controller;
    const { duplicate = 'warn', validate, checking } = this.current();
    const blocked = duplicate === 'block' && count > 1;
    let result: SdScanResult = blocked ? { status: 'duplicate' } : { status: 'accepted' };
    if (!blocked) {
      checking(code);
      if (validate) {
        try {
          result = await validate(code, { source, format, count, signal });
          if (!result || !['accepted', 'rejected', 'duplicate'].includes(result.status))
            throw new TypeError('Invalid scan result');
        } catch (error) {
          if (signal.aborted) return;
          const options = this.current();
          options.onSdScanError?.({ code, reason: 'validate-failed', error });
          options.refuse(code, at, 'validate-failed', count);
          return;
        }
      }
      if (duplicate === 'warn' && count > 1 && result.status !== 'rejected')
        result = { ...result, status: 'duplicate' };
    }
    if (signal.aborted) return;
    const options = this.current();
    const event = { code, at, source, format, result };
    if (result.status === 'accepted') options.accept(code);
    options.onSdScan?.(event);
    if (result.status === 'rejected' || blocked)
      options.onSdScanError?.({ code, reason: blocked ? 'duplicate' : 'rejected' });
    options.finish(event, count);
  }
}
