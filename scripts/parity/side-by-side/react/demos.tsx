// One demo per component. The Angular page has the same demos with the same names, properties and events.
import { createContext, use, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import * as lib from '@sdcorejs/react';
import {
  SdPatternProvider,
  SdPatternRoutes,
  type SdPatternConfiguration,
} from '@sdcorejs/react/modules/pattern';
import { formOption } from '../angular/form-option.js';
import { genericOption } from '../angular/generic-option.js';
import * as planning from '../angular/planning-option.js';
import { tableOption } from '../angular/table-option.js';
import { treeOption } from '../angular/tree-option.js';
import { labels, writingOption } from '../angular/writing-option.js';
import { pieceOf } from './piece';

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- a scenario sends plain data for any component
type Props = Record<string, any>;

let current: { demo: string; props: Props } = { demo: '', props: {} };
let listener = () => {};
const ref: { current: Props | null } = { current: null };

export const events: unknown[] = [];
export const demoRef = () => ref.current;
export function show(demo: string, props: Props) {
  current = { demo, props };
  listener();
}
export const patch = (props: Props) => show(current.demo, { ...current.props, ...props });

const on = (name: string, value?: unknown) => void events.push(value === undefined ? name : [name, value]);
const change = (name: string) => (value: unknown) => {
  on(name, value);
  patch({ [name]: value });
};
/** In place of a router. */
const navigate = (url: string) => history.pushState(null, '', url);
const forms = formOption(on) as unknown as lib.SdFormGenericConfig;
export const generic = genericOption(on);
const patterns: SdPatternConfiguration = { latencyMs: 0, storage: 'none' };
const genericScreens = { adapters: [generic.adapter as unknown as lib.SdGenericAdapter] };
const genericEntities = generic.entities as unknown as lib.SdGenericEntityConfiguration[];
const none = {};
const option = planning.planningOption(on);
const writing = writingOption(on, (run) => ({
  subscribe(listener: Parameters<typeof run>[0]) {
    const stop = run(listener);
    return { unsubscribe: stop };
  },
}));
const noColumns: readonly string[] = [];
const Piece = pieceOf(on, (props) => patch(props), ref);
const cities = [
  { id: 1, name: 'Hà Nội' },
  { id: 2, name: 'Đà Nẵng' },
];
const said = (name: string) => (value: unknown) => on(name, planning.plain(value));
const layout = ({ panels }: lib.SplitterLayoutState) =>
  panels.map(({ id, size, unit, collapsed }) => [id, Math.round(size * 1000) / 1000, unit, collapsed]);

/** The address of a page, as a router gives it. A page in the background keeps its own. */
const Address = createContext('');
const refuse = new Set<string>();
function TabPage() {
  const url = new URL(use(Address), location.origin);
  const name = url.pathname.split('/').at(-1)!;
  lib.useSdTab({
    name: 'Tab ' + name,
    icon: name === 'a' ? 'home' : undefined,
    dirty: name === 'dirty',
    tooltip: name === 'b' ? 'Gợi ý' : undefined,
    beforeClose() {
      on('asked', name);
      return Promise.resolve(!refuse.has(name));
    },
  });
  useEffect(() => {
    on('created', name);
    return () => on('destroyed', name);
  }, [name]);
  return (
    <div style={{ height: 1000 }}>
      Trang {name} {url.searchParams.get('q')} <input aria-label={'Chữ ' + name} />
    </div>
  );
}
function Tabs({ disabled, title }: Props) {
  const [at, move] = useState({ url: '/', key: 0, state: undefined as unknown });
  const [service] = useState(() => new lib.SdTabRouterService());
  const [go] = useState(
    () =>
      (url: string, { state }: lib.SdTabNavigateOptions = {}) =>
        move(({ key }) => ({ url, key: key + 1, state })),
  );
  useEffect(() => {
    Object.assign(window, {
      tabs: {
        go: (url: string, state?: object) => go(url, { state }),
        url: () => at.url,
        refuse(names: string[]) {
          refuse.clear();
          for (const name of names) refuse.add(name);
        },
        current: () => service.currentTab?.url ?? null,
        closeOthers: () => service.closeOthers(),
      },
    });
  }, [at, go, service]);
  return (
    <lib.SdTabRouterOutlet
      style={{ height: 300 }}
      url={at.url}
      navigationKey={String(at.key)}
      state={at.state}
      onNavigate={go}
      service={service}
      disabled={disabled}
      syncBrowserTitle={title}
    >
      {at.url.startsWith('/tab/') && (
        <Address value={at.url}>
          <TabPage />
        </Address>
      )}
    </lib.SdTabRouterOutlet>
  );
}

/** The layout of the page. A scenario sets it before the first component asks. */
let layoutService = new lib.SdLayoutService({
  sidebar: { version: 4 },
  userInfo: {},
  signout: () => {},
});
export function pageLayout(configuration: lib.ISdLayoutConfiguration) {
  layoutService = new lib.SdLayoutService(configuration);
}
export const currentLayout = () => layoutService;

/** A small router for one demo, on the address of the page. */
const moved = new Set<() => void>();
const place = {
  subscribe(listener: () => void) {
    moved.add(listener);
    window.addEventListener('popstate', listener);
    return () => {
      moved.delete(listener);
      window.removeEventListener('popstate', listener);
    };
  },
  url: () => location.pathname + location.search + location.hash,
  go(url: string, { replace, state }: { replace?: boolean; state?: unknown } = {}) {
    if (replace) history.replaceState(state, '', url);
    else if (url !== place.url()) history.pushState(state, '', url);
    for (const listener of [...moved]) listener();
  },
};
function Routed({ children }: { children: (url: string) => React.ReactNode }) {
  const url = useSyncExternalStore(place.subscribe, place.url);
  useEffect(() => void Object.assign(window, { tabs: { go: place.go, url: place.url } }), []);
  return (
    <lib.SdNavigationProvider url={url} onNavigate={place.go}>
      <lib.SdLayoutProvider service={layoutService}>{children(url)}</lib.SdLayoutProvider>
    </lib.SdNavigationProvider>
  );
}

function Table({ option: own, sync, slots }: Props) {
  const option = useMemo(() => {
    const built = tableOption(own ?? {}, on);
    if (built.expand)
      built.expand.templateRef = ({ item, data }: Props) => (
        <p>
          {item.code}: {data}
        </p>
      );
    if (slots)
      built.command = {
        ...built.command,
        header: () => <button onClick={() => on('add')}>Thêm dòng</button>,
      };
    return built as unknown as lib.SdTableOption<Props>;
  }, [own, slots]);
  return (
    <lib.SdTable
      option={option}
      autoId="demo"
      syncQueryParams={sync}
      searchRight={slots && <button onClick={() => on('mine')}>Của tôi</button>}
      renderState={
        slots &&
        (({ state, retry, action }) => (
          <>
            <p id="own-state">{state}</p>
            <button onClick={retry}>Đọc lại</button>
            <button onClick={action}>Tạo đơn</button>
          </>
        ))
      }
      onDataStateAction={() => on('state action')}
    />
  );
}

function Tree({ option: own }: Props) {
  const option = useMemo(
    () => treeOption(own ?? {}, on) as unknown as lib.SdTreeComponentOption<Props>,
    [own],
  );
  return <lib.SdTree option={option} ref={ref as unknown as React.Ref<lib.SdTreeRef>} />;
}

const demos: Record<string, (props: Props) => React.ReactNode> = {
  piece: (p) => <Routed>{() => <Piece {...(p as { is: string })} />}</Routed>,
  cardGroup: (p) => (
    <lib.SdCardGroup
      model={p.model}
      multiple={p.multiple}
      disabled={p.disabled}
      onModelChange={change('model')}
      onSdChange={said('sdChange')}
    >
      {['a', 'b', 'c', 'd'].map((value) => (
        <lib.SdCard
          key={value}
          value={value}
          disabled={value === 'd'}
          content={{ layout: 'option', data: { title: 'Thẻ ' + value } }}
        />
      ))}
    </lib.SdCardGroup>
  ),
  cardActions: () => (
    <lib.SdCard
      behavior="link"
      href="#an-phat"
      content={{ layout: 'entity', data: { title: 'Công ty An Phát' } }}
      onClick={() => on('click')}
      actions={
        <button type="button" onClick={() => on('edit')}>
          Sửa
        </button>
      }
    />
  ),
  dataStateTemplate: (p) => (
    <lib.SdDataState
      state={p.state}
      onRetry={() => on('retry')}
      onAction={() => on('action')}
      renderState={({ state, retry }) => (
        <>
          <b>Trạng thái: {state}</b>{' '}
          <button type="button" onClick={retry}>
            Đọc lại
          </button>
        </>
      )}
    />
  ),
  informAction: () => (
    <lib.SdInform
      title="Tiêu đề"
      actionLabel="Không dùng"
      action={
        <button type="button" onClick={() => on('own')}>
          Tự viết
        </button>
      }
    />
  ),
  selectTemplates: (p) => (
    <lib.SdSelect
      label="Thành phố"
      valueField="id"
      displayField="name"
      items={cities}
      model={p.model}
      viewed={p.viewed}
      onModelChange={change('model')}
      renderItem={(item) => (
        <i>
          {item.id}: {item.name}
        </i>
      )}
      renderSelected={(items) => <b>Chọn {items[0]?.name}</b>}
      renderFooter={() => (
        <button type="button" onClick={() => on('new')}>
          Tạo mới
        </button>
      )}
    />
  ),
  segmentedTemplate: (p) => (
    <lib.SdSegmentedComponent
      label="Kỳ"
      items={[
        { value: 'a', label: 'a' },
        { value: 'b', label: 'b' },
      ]}
      model={p.model}
      onModelChange={change('model')}
      renderItem={({ item, selected }) => (
        <>
          {item.label}!{selected ? '✓' : ''}
        </>
      )}
    />
  ),
  view: (p) => (
    <Routed>
      {() => <lib.SdView label={p.label} value={p.value} display={p.display} hyperlink={p.hyperlink} />}
    </Routed>
  ),
  viewSlots: (p) => (
    <lib.SdView<string, { name: string }>
      label="Nhãn"
      value={p.value}
      display={p.display}
      selectedItems={p.selectedItems}
      hyperlink={p.hyperlink}
      renderLabel={() => <em>Nhãn riêng</em>}
      renderValue={({ display, value, selectedItem, selectedItems }) => (
        <b>
          {display}/{value}/{selectedItem?.name}/{selectedItems?.length}
        </b>
      )}
    />
  ),
  section: (p) => (
    <lib.SdSection
      ref={ref as React.Ref<lib.SdSectionRef>}
      title={p.title}
      subTitle={p.subTitle}
      icon={p.icon}
      collapsible={p.collapsible}
      collapsed={p.collapsed ?? false}
      hideHeader={p.hideHeader}
      onCollapsedChange={change('collapsed')}
      headerRight={
        p.actions && (
          <button type="button" onClick={() => on('action')}>
            Sửa
          </button>
        )
      }
      footerLeft={<span>Chân trái</span>}
      footerRight={<span>Chân phải</span>}
    >
      <p>Nội dung</p>
    </lib.SdSection>
  ),
  sectionItem: (p) => (
    <lib.SdSectionItem label={p.label} labelWidth={p.labelWidth}>
      <b>Giá trị</b>
    </lib.SdSectionItem>
  ),
  breadcrumb: (p) => (
    <lib.SdBreadcrumb
      items={p.items}
      maxItems={p.maxItems}
      ariaLabel={p.ariaLabel}
      onItemActivate={(item, event) => {
        on('activate', item.url ?? item.label);
        event.preventDefault();
        if (item.url) navigate(item.url);
      }}
    />
  ),
  tabs: (p) => (
    <lib.SdTabGroup
      ref={ref as unknown as React.Ref<lib.SdTabGroupRef>}
      selectedIndex={p.selectedIndex ?? 0}
      variant={p.variant}
      preserveContent={p.preserveContent}
      autoId={p.autoId}
      syncQueryParams={p.syncQueryParams}
      onSelectedIndexChange={change('selectedIndex')}
      onTabClosed={({ index }) => {
        on('tabClosed', index);
        patch({ tabs: current.props.tabs.filter((_: unknown, i: number) => i !== index) });
      }}
    >
      {p.tabs.map((tab: lib.SdTabProps) => (
        <lib.SdTab
          key={tab.label}
          {...tab}
          onClose={() => on('close', tab.label)}
          onCloseError={(error) => on('closeError', (error as Error).message)}
        >
          <label>
            Ô {tab.label} <input />
          </label>
        </lib.SdTab>
      ))}
    </lib.SdTabGroup>
  ),
  steps: (p) => (
    <lib.SdStepper
      ref={ref as unknown as React.Ref<lib.SdStepperRef>}
      selectedIndex={p.selectedIndex ?? 0}
      linear={p.linear}
      orientation={p.orientation}
      onSelectedIndexChange={change('selectedIndex')}
      onSelectionChange={(event) => on('selection', [event.previouslySelectedIndex, event.selectedIndex])}
    >
      {p.steps.map(({ control, ...step }: lib.SdStepProps & { control?: lib.SdStepControl }) => (
        <lib.SdStep
          key={step.label}
          {...step}
          stepControl={control}
          onSelectChange={() => on('step', step.label)}
        >
          <label>
            Ô {step.label} <input />
          </label>
        </lib.SdStep>
      ))}
    </lib.SdStepper>
  ),
  splitter: (p) => (
    <div style={{ width: 600, height: 300 }}>
      <lib.SdSplitter
        ref={ref as unknown as React.Ref<lib.SdSplitterRef>}
        orientation={p.orientation}
        disabled={p.disabled}
        storageKey={p.storageKey}
        keyboardStep={p.keyboardStep}
        onResizeEnd={(value) => on('resizeEnd', layout(value))}
        onLayoutChange={(value) => on('layout', layout(value))}
        onCollapsedChange={({ panelId, collapsed }) => on('collapsed', [panelId, collapsed])}
      >
        {p.panels.map(({ id, ...panel }: lib.SdSplitterPanelProps & { id: string }) => (
          <lib.SdSplitterPanel key={id} panelId={id} {...panel}>
            <div id={'panel-' + id} style={{ height: '100%' }}>
              {id}
            </div>
          </lib.SdSplitterPanel>
        ))}
      </lib.SdSplitter>
    </div>
  ),
  anchor: (p) => (
    <div style={{ height: 400 }}>
      <lib.SdAnchor autoId={p.autoId} hideNav={p.hideNav} syncQueryParams={p.syncQueryParams}>
        {p.items.map((item: { title: string; key?: string; height?: number }) => (
          <lib.SdAnchorItem key={item.title} title={item.title} itemKey={item.key}>
            <div style={{ height: item.height ?? 300 }}>Phần {item.title}</div>
          </lib.SdAnchorItem>
        ))}
      </lib.SdAnchor>
    </div>
  ),
  quickAction: (p) => (
    <lib.SdQuickAction
      opened={p.opened}
      contained={p.contained}
      message={<span>Đã chọn 2</span>}
      action={
        <button type="button" onClick={() => on('action')}>
          Xóa
        </button>
      }
    />
  ),
  jobProgress: (p) => (
    <lib.SdJobProgress
      state={p.state}
      mode={p.mode}
      title={p.title}
      message={p.message}
      showActions={p.showActions}
      onCancel={() => on('cancel')}
      onRetry={() => on('retry')}
    />
  ),
  window: (p) => (
    <>
      <button type="button" onClick={() => ref.current?.open()}>
        Mở
      </button>
      <lib.SdWindow
        ref={ref as unknown as React.Ref<lib.SdWindowRef>}
        title={p.title}
        hideClose={p.hideClose}
        beforeClose={p.beforeClose}
        disableEscapeClose={p.disableEscapeClose}
        onClosed={() => on('closed')}
        onCloseError={(error) => on('closeError', (error as Error).message)}
        onEditingChanged={(value) => on('editing', value)}
        footerRight={
          <button type="button" onClick={() => on('save')}>
            Lưu
          </button>
        }
      >
        <label>
          Tên <input />
        </label>
      </lib.SdWindow>
    </>
  ),
  resizable: (p) => (
    <lib.SdModalResizable
      ref={ref as unknown as React.Ref<lib.SdWindowRef>}
      title={p.title}
      onClosed={() => on('closed')}
    >
      <label>
        Tên <input />
      </label>
    </lib.SdModalResizable>
  ),
  button: (p) => (
    <>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          on('submit');
        }}
        onClick={() => on('bubbled')}
      >
        <lib.SdButton
          title={p.title}
          prefixIcon={p.icon}
          tooltip={p.tooltip}
          htmlType={p.htmlType}
          openOnHover={p.openOnHover}
          disabled={p.disabled}
          loading={p.loading}
          onClick={() => on('click')}
        >
          <lib.SdButtonItem title="Lưu nháp" onClick={() => on('draft')} />
          <lib.SdButtonItem title="Lưu và in" onClick={() => on('print')} />
        </lib.SdButton>
      </form>
      <button type="button">Khác</button>
    </>
  ),
  menu: (p) => (
    <>
      <lib.SdButton title="Thêm" openOnHover={p.openOnHover}>
        <lib.SdButtonItem title="Lưu nháp" onClick={() => on('draft')} />
      </lib.SdButton>
      <button type="button">Khác</button>
    </>
  ),
  modal: (p) => (
    <>
      <button type="button" onClick={() => ref.current?.open()}>
        Mở
      </button>
      <lib.SdModal
        ref={ref as React.Ref<lib.SdModalRef>}
        title={p.title}
        view={p.view}
        disableEscapeClose={p.disableEscapeClose}
        onClosed={() => on('closed')}
      >
        <label>
          Tên <input />
        </label>
      </lib.SdModal>
    </>
  ),
  time: (p) => (
    <>
      <lib.SdTime
        label="Giờ"
        model={p.model}
        readonly={p.readonly}
        onModelChange={(model) => patch({ model })}
        onSdChange={(value) => on('change', value)}
      />
      <button type="button">Khác</button>
    </>
  ),
  number: (p) => (
    <lib.SdInputNumber
      label="Số"
      model={p.model}
      onModelChange={(model) => patch({ model })}
      onSdChange={(value) => on('change', value)}
    />
  ),
  table: (p) => <Table {...p} />,
  tree: (p) => <Tree {...p} />,
  codeEditor: (p) => (
    <lib.SdCodeEditor
      language={p.language}
      viewed={p.viewed}
      maxHeight={p.maxHeight}
      model={p.model}
      onModelChange={change('model')}
    />
  ),
  formRender: (p) => (
    <lib.SD_FORM_GENERIC_CONFIGURATION value={forms}>
      <div style={{ width: p.width ?? 1100 }}>
        <lib.SdFormRender
          ref={ref as never}
          schema={p.schema}
          value={p.value ?? none}
          variables={p.variables}
          viewed={p.viewed}
          breakpoint={p.breakpoint}
          keys={p.keys}
          activePageId={p.activePageId}
          onValueChange={change('value')}
          onActivePageIdChange={change('activePageId')}
          onAction={(action) => on('action', action)}
        />
      </div>
    </lib.SD_FORM_GENERIC_CONFIGURATION>
  ),
  formBuilder: (p) => (
    <lib.SD_FORM_GENERIC_CONFIGURATION value={forms}>
      <div style={{ width: 1500, height: 860 }}>
        <lib.SdFormBuilder schema={p.schema} onSchemaChange={change('schema')} />
      </div>
    </lib.SD_FORM_GENERIC_CONFIGURATION>
  ),
  apiContract: (p) => (
    <lib.SD_API_CONTRACT_CONFIGURATION value={lib.SD_API_CONTRACT_SAMPLE_ENVIRONMENT}>
      <lib.SdApiContractBuilder
        autoId="c"
        mode={p.mode}
        disabled={p.disabled}
        model={p.model}
        onModelChange={change('model')}
        onValidChange={(valid) => on('valid', valid)}
      />
    </lib.SD_API_CONTRACT_CONFIGURATION>
  ),
  barcode: (p) => (
    <div style={{ width: p.width ?? 500 }}>
      <lib.SD_BARCODE_ENCODER value={writing.qr}>
        <lib.SdBarcode
          autoId="b"
          value={p.value}
          format={p.format}
          height={p.height}
          moduleWidth={p.moduleWidth}
          showText={p.showText}
          errorCorrection={p.errorCorrection}
          ariaLabel={p.ariaLabel}
          onError={(error) => on('error', [error.value, error.format, error.reason, error.message])}
        />
      </lib.SD_BARCODE_ENCODER>
    </div>
  ),
  printSheet: (p) => {
    const common = {
      autoId: 'p',
      style: { height: '100%' },
      paper: p.paper ?? 'A4',
      onPaperChange: change('paper'),
      papers: p.papers,
      orientation: p.orientation,
      margin: p.margin,
      copies: p.copies ?? 1,
      onCopiesChange: change('copies'),
      startAt: p.startAt ?? 0,
      onStartAtChange: change('startAt'),
      ready: p.ready,
      progress: p.progress,
      preview: p.preview,
      hideToolbar: p.hideToolbar,
      onBeforePrint: () => on('beforePrint'),
      onAfterPrint: () => on('afterPrint'),
      onError: ({ index, message }: lib.SdPrintSheetError) => on('error', [index, message]),
    };
    return (
      <div style={{ width: p.width ?? 1000, height: 600 }}>
        <lib.SD_PRINT_SHEET_ADAPTER value={writing.printer}>
          {p.labels ? (
            <lib.SdPrintSheet
              ref={ref as never}
              {...common}
              items={labels}
              renderLabel={({ item, index, copy, fail }) => (
                <div>
                  <b>{item.name}</b> {`${index}/${copy}`}
                  <lib.SdBarcode
                    value={p.broken === index ? 'ệ' : item.code}
                    height={30}
                    onError={({ message }) => fail(message)}
                  />
                </div>
              )}
            />
          ) : (
            <lib.SdPrintSheet ref={ref as never} {...common}>
              <h3 style={{ margin: '0 0 8px', font: '700 20px/24px sans-serif' }}>Phiếu thu</h3>
              <div style={{ height: (p.long ?? 60) + 'mm' }}>Đã nhận 1.250.000 ₫</div>
            </lib.SdPrintSheet>
          )}
        </lib.SD_PRINT_SHEET_ADAPTER>
      </div>
    );
  },
  editor: (p) => (
    <div style={{ width: p.width ?? 900 }}>
      <lib.SdEditor
        ref={ref as never}
        autoId="e"
        label={p.label ?? 'Mô tả'}
        helperText={p.helperText}
        placeholder={p.placeholder}
        model={p.model ?? ''}
        onModelChange={change('model')}
        onSdChange={(value) => on('sdChange', value)}
        onImportWarning={said('warning')}
        option={writing.editor(p.settings)}
        required={p.required}
        disabled={p.disabled}
        readonly={p.readonly}
        maxlength={p.maxlength}
        hideInlineError={p.hideInlineError}
        inlineError={p.inlineError}
        height={p.height}
        maxHeight={p.maxHeight}
      />
    </div>
  ),
  miniEditor: (p) => (
    <div style={{ width: p.width ?? 600 }}>
      <lib.SdMiniEditor
        ref={ref as never}
        option={writing.mini(p.settings)}
        value={p.value ?? ''}
        onValueChange={change('value')}
        onImportWarning={said('warning')}
        disabled={p.disabled}
      />
    </div>
  ),
  imageEditor: (p) => (
    <div style={{ width: p.width ?? 1000, height: p.height ?? 640 }}>
      <lib.SdImageEditor
        ref={ref as never}
        source={writing.picture(p.source)}
        option={p.option}
        onFailed={(error) => on('failed', [error.code, error.stage, error.message])}
      />
    </div>
  ),
  aiChat: (p) => (
    <div style={{ display: 'flex', width: p.width ?? 900, height: p.height ?? 640 }}>
      <div style={{ flex: 1 }}>
        <input aria-label="Ô của trang" />
      </div>
      <lib.SdAiChatProvider adapter={writing.adapter as never}>
        <lib.SdAiChat
          ref={ref as never}
          profile={(p.profile ?? writing.assistant) as never}
          layout={p.layout}
          context={p.context}
          sessionKey={p.sessionKey}
          tier={p.tier}
          onTierChange={change('tier')}
          collapsed={p.collapsed}
          onCollapsedChange={change('collapsed')}
          open={p.open ?? false}
          onOpenChange={change('open')}
          notice={p.notice}
          placeholder={p.placeholder}
          currentUser={p.currentUser}
          onApply={(event) => writing.complete(event, p.applied)}
          onUndo={(event) => writing.complete(event, p.undone)}
          onReveal={({ key }) => on('reveal', key)}
          onSourceClick={({ source }) => on('source', source.n)}
          onLimitAction={(event) => {
            on('limitAction', event.actionId);
            event.complete(p.granted ?? true);
          }}
          onFeedback={({ value, reason }) => on('feedback', [value, reason ?? null])}
          onExpand={({ from }) => on('expand', from)}
          onRetryConnect={() => on('retryConnect')}
        />
      </lib.SdAiChatProvider>
    </div>
  ),
  timeline: (p) => (
    <div style={{ width: p.width ?? 700 }}>
      <lib.SdTimeline
        ref={ref as never}
        autoId="t"
        {...(p.settings
          ? { option: option('timeline', p.settings) }
          : { items: (p.items ?? planning.entries) as never })}
        groupBy={p.groupBy}
        size={p.size}
        headingLevel={p.headingLevel}
        emptyText={p.emptyText}
        onLoadError={() => on('loadError')}
      />
    </div>
  ),
  orgChart: (p) => (
    <div style={{ width: p.width ?? 1200 }}>
      <lib.SdOrgChart autoId="o" items={p.items ?? planning.people} collapsible={p.collapsible} />
    </div>
  ),
  mapPanel: (p) => (
    <div style={{ width: p.width ?? 1100, height: 520 }}>
      <lib.SdMapPanel
        ref={ref as never}
        autoId="m"
        items={(p.items ?? planning.spots) as never}
        layers={p.layers}
        adapter={option('map', p.settings)}
        mapState={p.mapState}
        staleAfter={p.staleAfter}
        density={p.density}
        selectedId={p.selectedId ?? null}
        onSelectedIdChange={change('selectedId')}
        onSelect={({ item, source }) => on('select', [item.id, source])}
        onMapError={() => on('mapError')}
      />
    </div>
  ),
  calendar: (p) => (
    <div style={{ width: p.width ?? 1180, height: p.height ?? 700 }}>
      <lib.SdCalendar
        ref={ref as never}
        autoId="c"
        option={option('calendar', p.settings)}
        view={p.view ?? 'week'}
        onViewChange={change('view')}
        date={p.date ?? '2026/11/09'}
        onDateChange={change('date')}
        selectedId={p.selectedId ?? null}
        onSelectedIdChange={change('selectedId')}
        hideWeekends={p.hideWeekends}
        holidays={p.holidays}
        minDate={p.minDate}
        maxDate={p.maxDate}
        step={p.step}
        disabled={p.disabled}
        readonly={p.readonly}
        transform={p.transform}
        onSelect={({ id }) => on('select', id)}
        onRangeChange={said('range')}
        onMove={said('moved')}
        onMoveError={({ reason }) => on('moveError', reason)}
        onLoadError={() => on('loadError')}
      />
    </div>
  ),
  scheduler: (p) => (
    <div style={{ width: p.width ?? 1180, height: p.height ?? 500 }}>
      <lib.SdScheduler
        ref={ref as never}
        autoId="s"
        option={option('scheduler', p.settings)}
        resources={(p.resources ?? planning.rooms) as never}
        resourceLabel={p.resourceLabel}
        view={p.view ?? 'day'}
        onViewChange={change('view')}
        date={p.date ?? '2026/11/09'}
        onDateChange={change('date')}
        selectedId={p.selectedId ?? null}
        onSelectedIdChange={change('selectedId')}
        hideWeekends={p.hideWeekends}
        disabled={p.disabled}
        readonly={p.readonly}
        onSelect={({ id }) => on('select', id)}
        onRangeChange={said('range')}
        onMove={said('moved')}
        onMoveError={({ reason }) => on('moveError', reason)}
        onLoadError={() => on('loadError')}
        onCellSelect={({ resource, date, events: found }) => on('cell', [resource.id, date, found.length])}
        renderCell={p.cells ? ({ events: found, off }) => (off ? 'nghỉ' : found.length) : undefined}
      />
    </div>
  ),
  dispatchBoard: (p) => (
    <div style={{ width: p.width ?? 1180, height: p.height ?? 520 }}>
      <lib.SdDispatchBoard
        ref={ref as never}
        autoId="d"
        resources={planning.trucks}
        queue={(p.queue ?? planning.jobs) as never}
        option={option('dispatch', p.settings)}
        date={p.date ?? '2026/11/09'}
        onDateChange={change('date')}
        disabled={p.disabled}
        readonly={p.readonly}
        hideCapacity={p.hideCapacity}
        onSelect={({ kind, item }) => on('select', [kind, item.id])}
        onPlacementChange={(job) => on('placing', job?.id ?? null)}
        onAssigned={({ job, resourceId, start, end }) => on('assigned', [job.id, resourceId, start, end])}
        onAssignError={({ job, reason }) => on('assignError', [job.id, reason])}
        onUnassigned={({ event }) => on('unassigned', event.id)}
        onLoadError={({ source }) => on('loadError', source)}
      />
    </div>
  ),
  kanban: (p) => (
    <div style={{ width: p.width ?? 1180 }}>
      <lib.SdKanban
        ref={ref as never}
        autoId="k"
        columns={(p.columns ?? planning.columns) as never}
        items={p.settings?.remote ? undefined : (p.items ?? planning.cards)}
        option={option('kanban', p.settings)}
        keyword={p.keyword ?? ''}
        onKeywordChange={change('keyword')}
        searchable={p.searchable}
        collapsible={p.collapsible}
        collapsedColumns={p.collapsedColumns ?? noColumns}
        onCollapsedColumnsChange={change('collapsedColumns')}
        selectedId={p.selectedId ?? null}
        onSelectedIdChange={change('selectedId')}
        disabled={p.disabled}
        readonly={p.readonly}
        onSelect={({ id }) => on('select', id)}
        onMove={said('moved')}
        onMoveError={({ reason }) => on('moveError', reason)}
        onLoadError={({ columnId }) => on('loadError', columnId)}
      />
    </div>
  ),
  auditDiff: (p) => <lib.SdAuditDiff before={p.before} after={p.after} options={p.options} mode={p.mode} />,
  importExcel: (p) => (
    <lib.SdImportExcel
      ref={ref as React.Ref<lib.SdImportExcelRef>}
      option={p.option}
      onClosed={() => on('closed')}
    />
  ),
  previewImage: (p) => (
    <lib.SdPreviewImage
      ref={ref as React.Ref<lib.SdPreviewImageRef>}
      items={p.items}
      startIndex={p.startIndex}
      loop={p.loop}
      zoomable={p.zoomable}
      onActiveIndexChange={(index) => on('index', index)}
      onDownload={({ index, item }) => on('download', [index, item.name])}
      onImageError={({ index }) => on('error', index)}
    />
  ),
  uploadFile: (p) => (
    <lib.SdUploadFile
      ref={ref as React.Ref<lib.SdUploadFileRef>}
      label="Tệp"
      type={p.type}
      max={p.max}
      maxSize={p.maxSize}
      maxWidth={p.maxWidth}
      extensions={p.extensions}
      required={p.required}
      disabled={p.disabled}
      upload={p.upload}
      details={p.details}
      download={p.download}
      args={p.args}
      model={p.model}
      onModelChange={change('model')}
      onFilesChanged={(files) =>
        on(
          'files',
          files.map((file) => (file instanceof File ? 'file ' + file.name : file)),
        )
      }
    />
  ),
  fileExplorer: (p) => (
    <div style={{ width: p.width, height: 700 }}>
      <lib.SdFileExplorer
        ref={ref as React.Ref<lib.SdFileExplorerRef>}
        option={p.option}
        onOpen={({ item, path }) => on('open', [item.id, path.map(({ id }) => id)])}
      />
    </div>
  ),
  entityPicker: (p) => (
    <lib.SdEntityPicker
      ref={ref as React.Ref<lib.SdEntityPickerRef<Record<string, unknown>>>}
      label="Nhân viên"
      valueField="id"
      displayField="name"
      onAdd={() => on('add')}
      provider={p.provider}
      columns={p.columns}
      pageSize={2}
      multiple={p.multiple}
      required={p.required}
      readonly={p.readonly}
      disabled={p.disabled}
      viewed={p.viewed}
      disabledEntity={p.disabledEntity}
      model={p.model}
      onModelChange={change('model')}
      onSdChange={(value) => on('change', value)}
      onLoadError={(error) => on('failed', (error as Error).message)}
    />
  ),
  tooltip: (p) => (
    <>
      <lib.SdTooltip content={p.content} position={p.position}>
        <button type="button">Nút</button>
      </lib.SdTooltip>
      <button type="button">Khác</button>
    </>
  ),
  hoverCopy: (p) => (
    <lib.SdHoverCopy text={p.text} disabled={p.disabled}>
      {p.text}
    </lib.SdHoverCopy>
  ),
  href: (p) => (
    <lib.SdHref url={p.url} onNavigate={({ url }) => navigate(url)}>
      Liên kết
    </lib.SdHref>
  ),
  permission: (p) => (
    <lib.SdPermission permission={p.code} permissionKey={p.source}>
      <span>Được phép</span>
    </lib.SdPermission>
  ),
  icon: (p) => <lib.SdIcon name={p.name} size={p.size} color={p.color} ariaLabel={p.ariaLabel} />,
  viewTabs: (p) => (
    <>
      <lib.SdViewTabs<Props>
        ref={ref as React.Ref<lib.SdViewTabsRef>}
        autoId="demo"
        ariaLabel="Đơn hàng"
        controls="list"
        views={p.views}
        selectedId={p.selectedId ?? null}
        current={p.current ?? null}
        counts={p.counts}
        count={p.count}
        storeKey={p.storeKey}
        store={p.store}
        shareScopes={p.shareScopes ?? []}
        maxVisible={p.maxVisible ?? 6}
        onSelectedIdChange={change('selectedId')}
        onSdChange={({ id }) => on('opened', id)}
        onSaved={(view) => on('saved', view)}
        onRemoved={(id) => on('removed', id)}
        onStoreError={({ action, error }) => on('failed', [action, (error as Error).message])}
      />
      <div id="list">Danh sách</div>
    </>
  ),
  tabRouter: Tabs,
  layout: (p) => (
    <Routed>
      {(url) => (
        <lib.SdLayout menus={p.menus}>
          <div style={{ padding: 16 }}>
            <b id="where">{url}</b> <input aria-label="Ghi chú" />
            <div style={{ height: p.height ?? 0 }} />
          </div>
        </lib.SdLayout>
      )}
    </Routed>
  ),
  outlet: () => (
    <Routed>
      {(url) => {
        const Page = {
          '/forbidden': lib.SdForbiddenPage,
          '/lost': lib.SdNotFoundPage,
          '/home': lib.SdHomePage,
        }[url];
        return (
          <div style={{ height: 700 }}>
            {Page && <Page />}
            {/^\/pattern(?=[/?#]|$)/.test(url) && (
              <SdPatternProvider configuration={patterns}>
                <SdPatternRoutes basePath="/pattern" />
              </SdPatternProvider>
            )}
            {url.startsWith('/generic/') && (
              <lib.SdGenericProvider configuration={genericScreens} entities={genericEntities}>
                <lib.SdGenericRoutes />
              </lib.SdGenericProvider>
            )}
          </div>
        );
      }}
    </Routed>
  ),
  sdPage: (p) => (
    <Routed>
      {() => (
        <div style={{ height: p.height ?? 500 }}>
          <lib.SdPage
            title={p.title}
            description={p.description}
            noHeader={p.noHeader}
            backLink={p.backLink}
            badges={p.badges}
            width={p.width}
            asidePosition={p.aside}
            toc={p.toc}
            headerRight={<button type="button">Lưu</button>}
            subheader={<div style={{ height: 40 }}>Thanh phụ</div>}
            aside={p.aside && <div style={{ height: 120 }}>Cột phụ</div>}
            footerRight={p.footer && <button type="button">Tiếp</button>}
          >
            {p.sections?.map((section: string, index: number) => (
              <lib.SdSection key={index} title={section}>
                <div style={{ height: 300 }}>Phần {index + 1}</div>
              </lib.SdSection>
            ))}
          </lib.SdPage>
        </div>
      )}
    </Routed>
  ),
  sdPageForm: () => (
    <Routed>
      {() => (
        <div style={{ height: 500 }}>
          <lib.SdPageForm title="Tạo đơn">Biểu mẫu</lib.SdPageForm>
        </div>
      )}
    </Routed>
  ),
  sdPageList: (p) => (
    <Routed>
      {(url) => {
        const id = /^\/order\/(\w+)$/.exec(url)?.[1];
        return (
          <div style={{ height: p.height ?? 700 }}>
            <lib.SdPageList
              title="Đơn hàng"
              description="Đơn bán lẻ"
              detail={p.detail}
              autoCompact={p.autoCompact}
              headerRight={
                <button type="button" onClick={() => place.go('/order/7')}>
                  Mở đơn 7
                </button>
              }
              child={
                id && (
                  <lib.SdPageDetail title={'Đơn ' + id} backLink="/orders">
                    <input aria-label="Tên" />
                  </lib.SdPageDetail>
                )
              }
            >
              <div style={{ height: 60 }}>Tóm tắt</div>
              <Table option={p.option} />
            </lib.SdPageList>
          </div>
        );
      }}
    </Routed>
  ),
  inspector: (p) => (
    <>
      <div dangerouslySetInnerHTML={{ __html: p.html }} />
      <lib.SdAutoidInspector
        ref={ref as React.Ref<lib.SdAutoidInspectorRef>}
        config={p.config}
        disabled={p.disabled}
      />
    </>
  ),
  device: () => (
    <>
      <lib.SdDesktop>
        <span>Máy bàn</span>
      </lib.SdDesktop>
      <lib.SdMobile>
        <span>Điện thoại</span>
      </lib.SdMobile>
    </>
  ),
  scroll: () => (
    <lib.SdScroll style={{ height: 100, width: 300 }}>
      <div style={{ height: 900, width: 900 }}>Dài</div>
    </lib.SdScroll>
  ),
};

export function Demo() {
  const { demo, props } = useSyncExternalStore(
    (listen) => ((listener = listen), () => {}),
    () => current,
  );
  const Current = demos[demo];
  return Current ? <Current key={demo} {...props} /> : null;
}
