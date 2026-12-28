import { Fragment, useEffect, useId, useImperativeHandle, useRef, useState, type KeyboardEvent } from 'react';
import { declaredChildren } from '../../../core/declared-children.js';
import { useSdI18n } from '../../../core/index.js';
import { revealInline } from '../../../core/reveal.js';
import { fieldFlag } from '../../../forms/models/src/field-flag.js';
import { glyph } from '../../icon/src/glyph.js';
import type { SdStepperProps, SdStepProps } from './stepper.model.js';

/** Declare a step. SdStepper reads its properties and renders its children from the first visit on. */
export function SdStep(props: SdStepProps) {
  void props;
  return null;
}

/** Lead through ordered steps. Visited bodies stay mounted, so their drafts survive going back. */
export function SdStepper({
  ref,
  selectedIndex,
  onSelectedIndexChange,
  onSelectionChange,
  orientation = 'horizontal',
  labelPosition = 'end',
  headerPosition = 'top',
  color = 'primary',
  autoId,
  children,
  ...props
}: SdStepperProps) {
  const { t } = useSdI18n();
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const steps = declaredChildren(children, SdStep);
  const [internal, update] = useState(0);
  const [opened, open] = useState<readonly string[]>([]);
  // Left at least once, or tried to leave. A step without a control counts as complete from then on.
  const [visited, visit] = useState<readonly string[]>([]);
  const requested = selectedIndex ?? internal;
  const index = Math.max(0, Math.min(requested, steps.length - 1));
  const active = steps[index]?.key;
  if (active !== undefined && !opened.includes(active)) open([...opened, active]);
  const linear = fieldFlag(props.linear);
  const eager = fieldFlag(props.eager);
  const mounted = (key: string) => eager || opened.includes(key);
  const vertical = orientation === 'vertical';

  const complete = ({ key, props: step }: (typeof steps)[number], seen = visited) =>
    seen.includes(key) && !step.stepControl?.invalid && !step.stepControl?.pending;
  function move(next: number) {
    if (next === index && next === requested) return;
    onSelectionChange?.({ selectedIndex: next, previouslySelectedIndex: index });
    steps[next]?.props.onSelectChange?.();
    if (selectedIndex === undefined) update(next);
    onSelectedIndexChange?.(next);
    // A hidden body drops focus. Keep it in the stepper when it was there.
    if (root.current?.contains(root.current.ownerDocument.activeElement))
      root.current.querySelectorAll<HTMLElement>('[data-step]')[next]?.focus();
  }
  function request(next: number) {
    const target = steps[next];
    if (!target) return;
    const seen = active === undefined || visited.includes(active) ? visited : [...visited, active];
    visit(seen);
    if (next === index) return;
    if (next < index && !fieldFlag(target.props.editable, true)) return;
    if (
      linear &&
      steps.slice(0, next).some((step) => !complete(step, seen) && !fieldFlag(step.props.optional))
    )
      return;
    move(next);
  }
  const outside = steps.length > 0 && requested >= steps.length;
  const correct = useRef(move);
  useEffect(() => {
    correct.current = move;
  });
  useEffect(() => {
    if (outside) correct.current(steps.length - 1);
  }, [outside, steps.length]);
  useEffect(() => {
    const list = root.current?.querySelector('[role="tablist"]');
    revealInline(list, list?.querySelector('[aria-selected="true"]'));
  }, [active, vertical]);
  useImperativeHandle(ref, () => ({
    selectedIndex: index,
    next: () => request(Math.min(index + 1, steps.length - 1)),
    previous: () => request(Math.max(index - 1, 0)),
    reset() {
      move(0);
      visit([]);
      open(steps[0] ? [steps[0].key] : []);
    },
    goTo: (next) => request(Math.max(0, Math.min(Math.trunc(next) || 0, steps.length - 1))),
  }));

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, position: number) {
    const { key, currentTarget } = event;
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    const rtl = getComputedStyle(currentTarget).direction === 'rtl';
    const forward = vertical ? 'ArrowDown' : rtl ? 'ArrowLeft' : 'ArrowRight';
    const backward = vertical ? 'ArrowUp' : rtl ? 'ArrowRight' : 'ArrowLeft';
    const target =
      key === forward
        ? (position + 1) % steps.length
        : key === backward
          ? (position - 1 + steps.length) % steps.length
          : key === 'Home'
            ? 0
            : key === 'End'
              ? steps.length - 1
              : undefined;
    if (target === undefined) return;
    event.preventDefault();
    root.current?.querySelectorAll<HTMLElement>('[data-step]')[target]?.focus();
  }

  const headId = (key: string) => id + key + '-step';
  const bodyId = (key: string) => id + key + '-body';
  function header(step: (typeof steps)[number], i: number) {
    const { key, props: item } = step;
    const selected = i === index;
    const state = item.state || (selected ? 'active' : complete(step) ? 'completed' : 'pending');
    const roles = vertical
      ? { 'aria-expanded': selected, 'aria-current': selected ? ('step' as const) : undefined }
      : { role: 'tab', 'aria-selected': selected, 'aria-posinset': i + 1, 'aria-setsize': steps.length };
    return (
      <button
        type="button"
        {...roles}
        id={headId(key)}
        data-step=""
        data-state={state}
        data-selected={selected}
        className="sd-step"
        aria-controls={mounted(key) ? bodyId(key) : undefined}
        tabIndex={vertical || selected ? 0 : -1}
        onKeyDown={(event) => onKeyDown(event, i)}
        onClick={() => request(i)}
      >
        <span className="sd-step__mark" aria-hidden="true">
          {state === 'error'
            ? glyph('warning')
            : state === 'completed'
              ? glyph('check')
              : (glyph(item.icon) ?? i + 1)}
        </span>
        <span className="sd-step__label">
          <span className="sd-step__text">{item.label}</span>
          {state === 'error' && item.errorMessage ? (
            <span className="sd-step__error">{item.errorMessage}</span>
          ) : (
            fieldFlag(item.optional) && (
              <span className="sd-step__hint">{t('core.component.stepper.optional')}</span>
            )
          )}
        </span>
      </button>
    );
  }
  function body({ key, props: item }: (typeof steps)[number], i: number) {
    if (!mounted(key)) return null;
    return (
      <div
        key={key}
        id={bodyId(key)}
        role={vertical ? 'region' : 'tabpanel'}
        aria-labelledby={headId(key)}
        hidden={i !== index}
        className="sd-stepper__body"
      >
        {item.children}
      </div>
    );
  }
  const list = (
    <div className="sd-stepper__list" role="tablist" aria-label={props['aria-label']}>
      {steps.map((step, i) => (
        <Fragment key={step.key}>
          {i > 0 && <span role="presentation" className="sd-stepper__line" data-done={i <= index} />}
          {header(step, i)}
        </Fragment>
      ))}
    </div>
  );
  return (
    <div
      ref={root}
      className="sd-stepper"
      role={vertical && props['aria-label'] ? 'group' : undefined}
      aria-label={vertical ? props['aria-label'] : undefined}
      data-orientation={orientation}
      data-label={labelPosition}
      data-color={color}
      data-autoid={autoId}
    >
      {vertical ? (
        steps.map((step, i) => (
          <div
            key={step.key}
            className="sd-stepper__item"
            data-last={i === steps.length - 1}
            data-done={i < index}
          >
            {header(step, i)}
            {body(step, i)}
          </div>
        ))
      ) : (
        <>
          {headerPosition === 'top' && list}
          <div className="sd-stepper__bodies">{steps.map(body)}</div>
          {headerPosition === 'bottom' && list}
        </>
      )}
    </div>
  );
}
