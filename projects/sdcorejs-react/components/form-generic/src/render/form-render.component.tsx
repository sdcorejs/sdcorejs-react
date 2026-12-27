// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/components/form-render), MIT.
import { useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useSdI18n } from '../../../../core/index.js';
import { useSdForm, type SdFormControl } from '../../../../forms/models/index.js';
import { useSdDateTime } from '../../../../services/date-time/index.js';
import { SdButton } from '../../../button/index.js';
import { SdInform } from '../../../inform/index.js';
import { SdSection } from '../../../section/index.js';
import { SdStep, SdStepper } from '../../../stepper/index.js';
import { SdTab, SdTabGroup } from '../../../tab/index.js';
import type { SdFormGenericBreakpoint } from '../configurations/form-generic-breakpoints.js';
import { useFormGeneric } from '../configurations/form-generic.configuration.js';
import { sdResolveBreakpoint } from '../layout/form-generic-layout.js';
import type { SdFormGenericAction, SdFormGenericSubmitResult } from '../models/form-generic-element.model.js';
import type { SdFormGenericField, SdFormGenericParam } from '../models/form-generic-field.model.js';
import { sdNormalizeSchema, sdSameSchema } from '../models/form-generic-schema.js';
import type { SdFormGenericPage, SdFormGenericSchema } from '../models/form-generic-schema.model.js';
import { sdElementState, sdFilterFieldTypes, sdFormScope } from '../rules/form-generic-filter.js';
import { sdHyperlink } from '../rules/form-generic-hyperlink.js';
import {
  sdRunFormValidations,
  type SdFormGenericValidationResult,
} from '../rules/form-generic-validation.js';
import { sdApplyDefaults, sdResolveParams } from '../rules/form-generic-values.js';
import { cellsOf, fieldCells, schemaWarnings, type ButtonCell, type Cell, type LeafCell } from './cells.js';
import { ButtonElement, StaticElement } from './elements.js';
import { FieldContext, type FieldContextValue } from './field-context.js';
import { FieldItem } from './fields.js';
import { FormRenderCatalog } from './form-render-catalog.js';
import type { SdFormRenderProps } from './form-render.model.js';
import { ownFields } from './own-fields.js';
import { sameValue, useKept } from './same-value.js';

type Values = Readonly<Record<string, unknown>>;

const NOTHING: Values = Object.freeze({});
/** How often a move or a check looks again at fields that are still being checked. */
const PENDING_POLL_MS = 20;
const FOCUSABLE = 'input, textarea, select, button, [tabindex="0"]';

const sleep = (time: number) => new Promise<void>((resolve) => setTimeout(resolve, time));

interface Region {
  page: SdFormGenericPage;
  cells: Cell[];
}

/** The value with defaults for what is missing. The same object when nothing is. */
function withDefaults(schema: SdFormGenericSchema, value: Values, viewed: boolean): Values {
  const next = sdApplyDefaults(schema, value, { viewed });
  // NaN is a value like any other here, so compare as Object.is does.
  const same = Object.keys(next).every(
    (key) => Object.hasOwn(value, key) && Object.is(next[key], value[key]),
  );
  return same ? value : next;
}

/** The page after one that went away, or else the one before it. */
function nearest(id: string | null, order: readonly string[], visible: readonly string[]): string | null {
  const at = order.indexOf(id ?? '');
  const open = (other: string) => visible.includes(other);
  return (
    order.slice(at + 1).find(open) ??
    order.slice(0, Math.max(0, at)).reverse().find(open) ??
    visible[0] ??
    null
  );
}

const paramsOf = (field: SdFormGenericField): readonly SdFormGenericParam[] | undefined => {
  if (field.type === 'select' || field.type === 'radio')
    return field.options?.source === 'catalog' ? field.options.params : undefined;
  return field.type === 'html' ? field.query : field.type === 'upload' ? field.params : undefined;
};

/** Everything that a check or a move depends on. A new object means that its answer is out of date. */
interface Inputs {
  schema: SdFormGenericSchema;
  value: Values;
  variables: Values;
  keys: readonly string[] | null;
  viewed: boolean;
  form: FieldContextValue['form'];
}

/** The last rendered state, for handlers and for work that goes on after them. */
interface Live {
  inputs: Inputs;
  /** The newest value, also between a change and the render after it. */
  value: Values;
  regions: readonly Region[];
  page: string | null;
  linear: boolean;
  controlOf(this: void, field: SdFormGenericField): SdFormControl | undefined;
  write(this: void, next: Values): void;
  act(this: void, action: SdFormGenericAction): void;
  report(this: void, page: string | null): void;
  ask(this: void, page: string | null | undefined): void;
}

/**
 * Shows a form from a schema: fields, conditions, catalogs, groups, tabs and steps. The owner stores the schema and the
 * value and acts on `onAction`.
 */
export function SdFormRender({
  ref,
  schema: givenSchema,
  value: givenValue,
  onValueChange,
  form: givenForm,
  variables: givenVariables,
  viewed = false,
  breakpoint,
  labelPlacement = 'top',
  keys: givenKeys,
  activePageId,
  onActivePageIdChange,
  onAction,
}: SdFormRenderProps) {
  const { t } = useSdI18n();
  const dateTime = useSdDateTime();
  // Conditions get a zone only when the application has one.
  const timeZone = dateTime.timeZone === 'local' ? undefined : dateTime.timeZone;
  const { service, breakpoints } = useFormGeneric();
  const ownForm = useSdForm();
  const form = givenForm ?? ownForm;
  const own = useMemo(() => ownFields(form), [form]);

  const keptSchema = useKept(givenSchema, sdSameSchema);
  const schema = useMemo(() => sdNormalizeSchema(keptSchema), [keptSchema]);
  const [internal, setInternal] = useState(NOTHING);
  const current = useKept(givenValue === undefined ? internal : (givenValue ?? NOTHING));
  const variables = useKept(givenVariables ?? NOTHING);
  const keys = useKept(givenKeys ?? null);
  const value = useMemo(() => withDefaults(schema, current, viewed), [schema, current, viewed]);
  const inputs = useMemo<Inputs>(
    () => ({ schema, value, variables, keys, viewed, form }),
    [schema, value, variables, keys, viewed, form],
  );

  const root = useRef<HTMLDivElement>(null);
  const [measured, measure] = useState<SdFormGenericBreakpoint>('desktop');
  const level = breakpoint ?? measured;
  useLayoutEffect(() => {
    const element = root.current;
    if (!element || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => {
      const width = entry?.contentRect.width;
      // A form in a closed drawer or tab has no width. It keeps the layout it had.
      if (width) measure(sdResolveBreakpoint(width, breakpoints));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [breakpoints]);

  const navigation = schema.navigation;
  const regions = useMemo<Region[]>(() => {
    const scope = sdFormScope(value, variables);
    const fieldTypes = sdFilterFieldTypes(schema);
    const visible = schema.navigation
      ? schema.pages.filter((page) => sdElementState(page, scope, fieldTypes, timeZone).visible)
      : schema.pages.slice(0, 1);
    const context = { scope, fieldTypes, timeZone, viewed, keys: keys && new Set(keys), level };
    return visible.map((page) => ({ page, cells: cellsOf(page.elements, context) }));
  }, [schema, value, variables, timeZone, viewed, keys, level]);

  const ids = regions.map((region) => region.page.id);
  const order = useMemo(() => schema.pages.map((page) => page.id), [schema]);
  const [place, setPlace] = useState(() => ({
    id: activePageId && ids.includes(activePageId) ? activePageId : (ids[0] ?? null),
    order,
  }));
  const page = place.id !== null && ids.includes(place.id) ? place.id : nearest(place.id, place.order, ids);
  if (page !== place.id || order !== place.order) setPlace({ id: page, order });
  const index = ids.indexOf(page ?? '');

  /** Pages that were left with every field in order. */
  const [done, setDone] = useState<readonly string[]>([]);
  const [folded, setFolded] = useState<readonly string[]>([]);
  const [errors, setErrors] = useState<readonly string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [tip, setTip] = useState<Inputs>();
  const [checking, setChecking] = useState<Inputs>();
  const navigationPending = checking === inputs;
  /** The field that gets the focus with the next render. */
  const [wanted, setWanted] = useState<{ id: string }>();
  /** A field with a higher number starts again, without the text that was typed in it. */
  const [starts, setStarts] = useState<Readonly<Record<string, number>>>({});
  const [, renderAgain] = useState({});

  const live = useRef<Live | null>(null);
  const written = useRef<Values | null>(null);
  const loaded = useRef<Values>(NOTHING);
  /** The page that the owner knows of. */
  const known = useRef<string | null>(null);
  const alive = useRef(false);
  const moves = useRef(0);
  const request = useRef(0);
  const attempt = useRef(0);
  const waiting = useRef<Inputs | undefined>(undefined);
  const running = useRef<Promise<SdFormGenericSubmitResult> | null>(null);
  const uploads = useRef(new Map<string, () => Promise<unknown>>());

  function report(next: string | null) {
    if (next === known.current) return;
    known.current = next;
    onActivePageIdChange?.(next);
  }
  function write(next: Values) {
    written.current = next;
    if (live.current) live.current.value = next;
    if (givenValue === undefined) setInternal(next);
    onValueChange?.(next);
    // An owner that keeps its value does not render. The fields go back to that value.
    renderAgain({});
  }
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const reported = useRef<Values | null>(null);
  useEffect(() => {
    // A value that the form did not write is what `reset()` goes back to, without the defaults of the form.
    if (!sameValue(current, written.current)) loaded.current = current;
    if (value === current || value === reported.current) return;
    reported.current = value;
    live.current?.write(value);
  }, [current, value]);
  useEffect(() => {
    if (activePageId !== undefined) known.current = activePageId;
    live.current?.ask(activePageId);
  }, [activePageId]);
  useEffect(() => live.current?.report(page), [page]);
  useEffect(() => {
    for (const warning of schemaWarnings(schema)) console.warn('[SdFormRender] ' + warning);
  }, [schema]);

  const errorBlock = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (errors.length) errorBlock.current?.scrollIntoView?.({ block: 'nearest' });
  }, [errors]);
  useEffect(() => {
    if (!wanted) return;
    const cells = root.current?.querySelectorAll<HTMLElement>('[data-element-id]') ?? [];
    const cell = [...cells].find((element) => element.dataset['elementId'] === wanted.id);
    (
      cell?.querySelector<HTMLElement>('[aria-invalid="true"]') ?? cell?.querySelector<HTMLElement>(FOCUSABLE)
    )?.focus();
  }, [wanted]);

  const controlsOf = (region: Region) =>
    fieldCells(region.cells).flatMap((cell) => live.current?.controlOf(cell.field) ?? []);
  function accept(id: string) {
    const now = live.current;
    if (!now) return;
    setTip(undefined);
    if (now.page === id) return;
    const left = now.regions.find((region) => region.page.id === now.page);
    if (left) {
      const complete = controlsOf(left).every((control) => !control.invalid && !control.pending);
      setDone((all) => [
        ...all.filter((other) => other !== left.page.id),
        ...(complete ? [left.page.id] : []),
      ]);
    }
    now.page = id;
    setPlace((last) => ({ ...last, id }));
  }
  /** Opens the first page with an invalid field, with the focus in that field. */
  function reveal(among: readonly Region[]) {
    for (const region of among) {
      const cell = fieldCells(region.cells).find((item) => live.current?.controlOf(item.field)?.invalid);
      if (!cell) continue;
      accept(region.page.id);
      setFolded((all) =>
        all.filter(
          (id) =>
            !region.cells.some(
              (group) =>
                group.id === id && group.kind === 'group' && group.children.some(({ id }) => id === cell.id),
            ),
        ),
      );
      setWanted({ id: cell.id });
      return;
    }
  }

  async function requestPage(id: string): Promise<void> {
    const now = live.current;
    if (!now) return;
    const at = (other: string | null) => now.regions.findIndex((region) => region.page.id === other);
    const target = at(id);
    if (target < 0) return;
    if (target === at(now.page)) return now.report(now.page);
    moves.current++;
    if (target < at(now.page) || !now.linear) {
      request.current++;
      waiting.current = undefined;
      setChecking(undefined);
      return accept(id);
    }
    const started = now.inputs;
    if (waiting.current === started) return;
    const mine = ++request.current;
    const valid = () => alive.current && mine === request.current && live.current?.inputs === started;
    const before = now.regions.slice(0, target);
    waiting.current = started;
    setChecking(started);
    // Ask for the controls each time: a field can give up its place in the form in the meantime.
    const controls = () => before.flatMap(controlsOf);
    for (const control of controls()) control.markAsTouched();
    const pending = () => controls().some((control) => control.pending);
    // The owner gets back the page that is on show while the steps before the new one are checked.
    if (pending()) now.report(now.page);
    while (valid() && pending()) await sleep(PENDING_POLL_MS);
    if (!valid()) return;
    waiting.current = undefined;
    setChecking(undefined);
    if (controls().some((control) => control.invalid)) {
      reveal(before);
      setTip(started);
      now.report(live.current?.page ?? null);
    } else accept(id);
  }
  const step = (offset: number) => {
    const now = live.current;
    const at = now?.regions.findIndex((region) => region.page.id === now.page) ?? -1;
    const next = at < 0 ? undefined : now?.regions[at + offset];
    if (next) void requestPage(next.page.id);
  };

  async function validate(): Promise<SdFormGenericValidationResult> {
    const before = moves.current;
    // A value that was set in this turn can still bring in a page. Its fields register with the render.
    await sleep(0);
    const mine = ++attempt.current;
    const started = live.current?.inputs ?? inputs;
    const valid = () => alive.current && mine === attempt.current && live.current?.inputs === started;
    started.form.markAllAsTouched();
    while (valid() && started.form.pending) await sleep(PENDING_POLL_MS);
    const fieldsValid = started.form.valid;
    const now = live.current?.inputs ?? started;
    const result = await sdRunFormValidations(now.schema.validations, {
      value: now.value,
      variables: now.variables,
      fieldTypes: sdFilterFieldTypes(now.schema),
      timeZone,
      validators: service.validators,
      unregisteredMessage: (id) => t('core.component.form-generic.validation.unregistered', { id }),
      failedMessage: (id) => t('core.component.form-generic.validation.failed', { id }),
    });
    if (!fieldsValid && valid() && before === moves.current) reveal(live.current?.regions ?? []);
    return { valid: fieldsValid && result.valid, messages: result.messages };
  }

  function runChecked(action: string, buttonId: string | null): Promise<SdFormGenericSubmitResult> {
    if (running.current) return running.current;
    // The action carries this value, also when someone types while the checks run.
    const sent = live.current?.value ?? value;
    setBusy(buttonId);
    const run = (async () => {
      try {
        const { valid, messages } = await validate();
        setErrors(valid ? [] : messages.error);
        if (valid) live.current?.act({ action, buttonId, value: sent, messages });
        return { valid, messages, value: sent };
      } finally {
        running.current = null;
        setBusy(null);
      }
    })();
    return (running.current = run);
  }
  function reset(buttonId: string | null) {
    const now = live.current;
    if (running.current || !now) return;
    const next = { ...sdApplyDefaults(schema, loaded.current, { viewed }) };
    // Text that never became a value, such as half a date, is still in its field.
    const drafts = now.regions
      .flatMap((region) => fieldCells(region.cells))
      .filter((cell) => now.controlOf(cell.field)?.invalid);
    setStarts((all) => ({ ...all, ...Object.fromEntries(drafts.map(({ id }) => [id, (all[id] ?? 0) + 1])) }));
    setErrors([]);
    now.write(next);
    form.reset();
    now.act({ action: 'reset', buttonId, value: next, messages: null });
  }
  function press({ id, intent }: ButtonCell) {
    // One action at a time: no second submit, and no reset under a running one.
    if (running.current) return;
    if (intent.kind === 'reset') reset(id);
    else if (intent.validates) void runChecked(intent.action, id);
    else
      onAction?.({
        action: intent.action,
        buttonId: id,
        value: live.current?.value ?? value,
        messages: null,
      });
  }
  async function upload(): Promise<Record<string, unknown>> {
    const sent: Record<string, unknown> = {};
    for (const { field } of live.current?.regions.flatMap((region) => fieldCells(region.cells)) ?? []) {
      const send = field.key ? uploads.current.get(field.key) : undefined;
      if (field.key && send) sent[field.key] = await send();
    }
    return { ...(live.current?.value ?? value), ...sent };
  }
  useLayoutEffect(() => {
    live.current = {
      inputs,
      value,
      regions,
      page,
      linear: navigation?.type === 'steps' && navigation.linear === true,
      controlOf: (field) => (field.key ? own.control(field.key) : undefined),
      write,
      act: (action) => onAction?.(action),
      report,
      ask(next) {
        if (next === undefined) return;
        const target = next !== null && ids.includes(next) ? next : ids[0];
        if (target !== undefined) void requestPage(target);
      },
    };
  });
  useImperativeHandle(ref, () => ({
    form,
    activePageId: page,
    navigationPending,
    level,
    validate,
    submit: () => runChecked('submit', null),
    reset: () => reset(null),
    upload,
    requestPage,
    previous: () => step(-1),
    next: () => step(1),
  }));

  const context = useMemo<FieldContextValue>(
    () => ({
      form: own.form,
      catalog: new FormRenderCatalog(service),
      service,
      labelPlacement,
      read: () => ({
        value: live.current?.value ?? NOTHING,
        variables: live.current?.inputs.variables ?? NOTHING,
      }),
      patch: (part) => live.current?.write({ ...live.current.value, ...part }),
      addUpload(key, send) {
        const { current: all } = uploads;
        all.set(key, send);
        return () => {
          if (all.get(key) === send) all.delete(key);
        };
      },
    }),
    [own, service, labelPlacement],
  );

  function leaf(cell: LeafCell) {
    if (cell.kind === 'static') return <StaticElement element={cell.element} />;
    if (cell.kind === 'button')
      return (
        <ButtonElement
          button={cell.element}
          disabled={cell.disabled}
          busy={busy === cell.id}
          onPress={() => press(cell)}
        />
      );
    const { field, state } = cell;
    const readonly = viewed || !!field.viewed;
    const link = field.type === 'select' || field.type === 'radio' ? field.hyperlink : undefined;
    return (
      <FieldItem
        key={starts[cell.id] ?? 0}
        field={field}
        value={field.key ? value[field.key] : undefined}
        viewed={readonly}
        disabled={state.disabled}
        // Nobody can fill in a field in view mode, so it must not stop the form.
        required={state.required && !readonly}
        link={readonly && link ? sdHyperlink(link, sdFormScope(value, variables)) : undefined}
        params={sdResolveParams(paramsOf(field), value, variables)}
      />
    );
  }
  const cell = (item: Cell) => (
    <div
      key={item.id}
      className="sd-form-render__cell"
      style={{ gridRow: item.row, gridColumn: item.column }}
      data-kind={item.kind}
      data-element-id={item.id}
    >
      {item.kind === 'group' ? (
        <SdSection
          title={item.group.label}
          icon={item.group.icon}
          iconColor={item.group.color || 'primary'}
          collapsible={!!item.group.collapsible}
          collapsed={!!item.group.collapsible && folded.includes(item.id)}
          onCollapsedChange={(fold) =>
            setFolded((all) => [...all.filter((id) => id !== item.id), ...(fold ? [item.id] : [])])
          }
          preserveContent
        >
          <div className="sd-form-render__grid">{item.children.map(cell)}</div>
        </SdSection>
      ) : (
        leaf(item)
      )}
    </div>
  );
  const body = ({ page, cells }: Region) => (
    <div key={page.id} className="sd-form-render__page" data-page-id={page.id}>
      {page.description && <div className="sd-form-render__description">{page.description}</div>}
      <div className="sd-form-render__grid">{cells.map(cell)}</div>
    </div>
  );
  const nameOf = (item: SdFormGenericPage) =>
    item.label || t('core.component.form-generic.page', { number: order.indexOf(item.id) + 1 });
  const open = (next: number) => {
    const id = ids[next];
    if (id !== undefined) void requestPage(id);
  };
  const size = level === 'mobile' ? 'sm' : 'md';
  const pagesName = t('core.component.form-generic.pages');

  return (
    <FieldContext value={context}>
      <div ref={root} className="sd-form-render" data-level={level}>
        {errors.length > 0 && (
          <div ref={errorBlock} className="sd-form-render__errors">
            <SdInform color="error" description={errors.join('\n')} />
          </div>
        )}
        {tip === inputs && (
          <SdInform
            type="tip"
            color="secondary"
            hideIcon
            title={t('core.component.form-generic.linear-tip')}
          />
        )}
        {!navigation ? (
          regions.map(body)
        ) : regions.length === 0 ? null : navigation.type === 'tabs' ? (
          <SdTabGroup
            eager
            exactIndex
            aria-label={pagesName}
            selectedIndex={index}
            onSelectedIndexChange={open}
          >
            {regions.map((region) => (
              <SdTab key={region.page.id} label={nameOf(region.page)} icon={region.page.icon}>
                {body(region)}
              </SdTab>
            ))}
          </SdTabGroup>
        ) : (
          <div aria-busy={navigationPending}>
            <SdStepper
              eager
              aria-label={pagesName}
              orientation={level === 'mobile' ? 'vertical' : 'horizontal'}
              selectedIndex={index}
              onSelectedIndexChange={open}
            >
              {regions.map((region) => {
                const { id, icon } = region.page;
                return (
                  <SdStep
                    key={id}
                    label={nameOf(region.page)}
                    icon={icon}
                    state={id === page ? 'active' : done.includes(id) ? 'completed' : 'pending'}
                  >
                    {body(region)}
                  </SdStep>
                );
              })}
            </SdStepper>
            <div className="sd-form-render__steps">
              <SdButton
                type="text"
                color="secondary"
                size={size}
                title={t('core.component.form-generic.previous')}
                disabled={index <= 0}
                onClick={() => step(-1)}
              />
              <span role="status">
                {t('core.component.form-generic.progress', { number: index + 1, count: ids.length })}
              </span>
              <SdButton
                type="fill"
                color="primary"
                size={size}
                title={t('core.component.form-generic.next')}
                disabled={navigationPending || index >= ids.length - 1}
                onClick={() => step(1)}
              />
            </div>
          </div>
        )}
      </div>
    </FieldContext>
  );
}
