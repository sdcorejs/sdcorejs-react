// Adapted from SDCoreJS Angular v19 at 085d4788d (components/autoid-inspector/src/autoid-inspector.component.html), MIT.
import { useEffect, useRef, type ReactNode } from 'react';
import { SdSearchField } from '../../../forms/search-field/index.js';
import { SdSegmentedComponent } from '../../../forms/segmented/index.js';
import { SdButton } from '../../button/index.js';
import { glyph } from '../../icon/src/glyph.js';
import {
  GlyphAppWindow,
  GlyphArrowLeft,
  GlyphChevronDown,
  GlyphChevronRight,
  GlyphCircleCheck,
  GlyphCopy,
  GlyphEye,
  GlyphEyeOff,
  GlyphGlobe,
  GlyphLayers,
  GlyphListFilter,
  GlyphMousePointerClick,
  GlyphPanelLeft,
  GlyphRefreshCw,
  GlyphSquare,
  GlyphSquareCheck,
  GlyphTable,
  GlyphTag,
  GlyphTriangleAlert,
  GlyphX,
} from '../../icon/src/lucide.js';
import { autoidConstraints, autoidStates, autoidValue, serializeAutoids } from './autoid-export.js';
import type { AutoidExportFormat, AutoidRegion, AutoidScannedElement } from './autoid-inspector.model.js';
import {
  bundleOf,
  screenName,
  summaryOf,
  type InspectorSession,
  type InspectorState,
} from './autoid-inspector.session.js';

const FORMATS = [
  { value: 'md', label: 'Markdown cho AI' },
  { value: 'json', label: 'JSON' },
  { value: 'csv', label: 'CSV' },
] as const satisfies readonly { value: AutoidExportFormat; label: string }[];
const REGION_ICONS = {
  overlay: <GlyphAppWindow />,
  page: <GlyphGlobe />,
  table: <GlyphTable />,
  shell: <GlyphPanelLeft />,
};

interface PanelProps {
  session: InspectorSession;
  state: InspectorState;
}
interface IconButtonProps {
  label: string;
  icon: ReactNode;
  className?: string;
  pressed?: boolean;
  expanded?: boolean;
  onClick: () => void;
}
export function IconButton({ label, icon, className, pressed, expanded, onClick }: IconButtonProps) {
  return (
    <button
      type="button"
      className={className ?? 'sd-autoid-inspector__icon-btn'}
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      aria-expanded={expanded}
      onClick={onClick}
    >
      {icon}
    </button>
  );
}

export function InspectorPanel({ session, state }: PanelProps) {
  const { view, picking, highlightOn, audit, scan, steps, toast } = state;
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => panel.current?.focus({ preventScroll: true }), []);
  return (
    <div
      ref={panel}
      className="sd-autoid-inspector__panel"
      role="complementary"
      aria-label="AutoId Inspector"
      tabIndex={-1}
      data-autoid="sd-autoid-inspector-panel"
      data-view={view}
      data-highlight-on={highlightOn}
      data-picking={picking}
      data-element-count={scan.rows.length}
      data-missing-count={audit.missingCount}
      data-duplicate-count={audit.duplicateCount}
      data-step-count={steps.length}
    >
      <div className="sd-autoid-inspector__header">
        {view === 'list' ? (
          <>
            <span className="sd-autoid-inspector__mark" aria-hidden="true">
              <GlyphTag />
            </span>
            <div className="sd-autoid-inspector__title" role="heading" aria-level={2}>
              AutoId Inspector
            </div>
            <IconButton
              label="Chọn trên trang"
              icon={<GlyphMousePointerClick />}
              pressed={picking}
              onClick={picking ? session.stopPick : session.startPick}
            />
            <IconButton
              label="Highlight"
              icon={highlightOn ? <GlyphEye /> : <GlyphEyeOff />}
              pressed={highlightOn}
              onClick={session.toggleHighlight}
            />
            <IconButton label="Quét lại" icon={<GlyphRefreshCw />} onClick={session.refresh} />
          </>
        ) : (
          <>
            <IconButton
              label="Quay lại danh sách"
              icon={<GlyphArrowLeft />}
              onClick={() => session.patch({ view: 'list' })}
            />
            <div className="sd-autoid-inspector__title" role="heading" aria-level={2}>
              Xuất cho AI
            </div>
          </>
        )}
        <IconButton label="Đóng panel" icon={<GlyphX />} onClick={session.closePanel} />
      </div>
      {view === 'list' ? (
        <ListView session={session} state={state} />
      ) : (
        <ExportView session={session} state={state} />
      )}
      <div className="sd-autoid-inspector__toast" role="status" data-shown={!!toast}>
        {toast && (
          <>
            <GlyphCircleCheck aria-hidden="true" />
            {toast}
          </>
        )}
      </div>
    </div>
  );
}

const lower = (text: string) => text.toLowerCase();

function ListView({ session, state }: PanelProps) {
  const { scope, scan, audit, filter, issuesOnly, collapsed, excluded, selected, steps } = state;
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let frame = 0;
    const forget = session.onPicked(({ element }) => {
      // The group of the row can open first.
      frame = requestAnimationFrame(() => {
        const button = list.current?.querySelector<HTMLElement>(`[data-stt="${element.stt}"]`);
        if (!list.current || !button) return;
        const offset = button.getBoundingClientRect().top - list.current.getBoundingClientRect().top;
        list.current.scrollTop += offset - 36;
        button.focus({ preventScroll: true });
      });
    });
    return () => {
      cancelAnimationFrame(frame);
      forget();
    };
  }, [session]);

  const text = lower(filter.trim());
  const shown = scan.rows.filter(
    ({ element }) =>
      (!issuesOnly || element.duplicate || element.missingAutoid) &&
      (!text || [element.name, element.autoid, element.tag].some((value) => lower(value).includes(text))),
  );
  const groups = scan.regions
    .map((region) => ({ region, rows: shown.filter((row) => row.element.region === region.id) }))
    .filter(({ rows }) => rows.length);
  const issues = [
    audit.missingCount && `${audit.missingCount} thiếu autoid`,
    audit.duplicateCount && `${audit.duplicateCount} autoid trùng`,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <>
      <div className="sd-autoid-inspector__context">
        {scope.tabIcon ? glyph(scope.tabIcon) : <GlyphAppWindow aria-hidden="true" />}
        <div className="sd-autoid-inspector__context-main">
          <strong title={scope.tabName}>{scope.tabName}</strong>
          <code title={scope.path}>{scope.path}</code>
        </div>
        {scope.otherTabs > 0 && (
          <span className="sd-autoid-inspector__other-tabs">Bỏ qua {scope.otherTabs} tab khác</span>
        )}
      </div>
      {(issues || issuesOnly) && (
        <div className="sd-autoid-inspector__issues" data-filtered={issuesOnly || undefined}>
          {issuesOnly ? <GlyphListFilter aria-hidden="true" /> : <GlyphTriangleAlert aria-hidden="true" />}
          <span>
            {issuesOnly && 'Đang lọc phần tử lỗi · '}
            {issues || 'không còn lỗi'}
          </span>
          <button
            type="button"
            aria-pressed={issuesOnly}
            onClick={() => session.patch({ issuesOnly: !issuesOnly })}
          >
            {issuesOnly ? 'Bỏ lọc' : 'Xem'}
          </button>
        </div>
      )}
      <div className="sd-autoid-inspector__search">
        <SdSearchField
          size="sm"
          model={filter}
          clearable
          clearLabel="Xóa tìm kiếm"
          ariaLabel="Tìm theo tên, autoid, loại"
          placeholder="Tìm theo tên, autoid, loại"
          end={shown.length}
          onModelChange={(value) => session.patch({ filter: value })}
          onCleared={() => session.patch({ filter: '' })}
        />
      </div>
      <div ref={list} className="sd-autoid-inspector__list" onScroll={session.clearActive}>
        {groups.map(({ region, rows }) => (
          <div
            key={region.id}
            className="sd-autoid-inspector__group"
            role="group"
            aria-label={nameOf(region)}
            data-region-kind={region.kind}
          >
            <GroupHead
              region={region}
              count={rows.length}
              collapsed={collapsed.has(region.id)}
              included={!excluded.has(region.id)}
              session={session}
            />
            {!collapsed.has(region.id) &&
              rows.map((row) => (
                <Row
                  key={row.element.stt}
                  row={row}
                  selected={selected === row.node}
                  repeated={
                    Object.hasOwn(audit.duplicates, row.element.autoid)
                      ? audit.duplicates[row.element.autoid]
                      : undefined
                  }
                  session={session}
                />
              ))}
          </div>
        ))}
        {!groups.length && <div className="sd-autoid-inspector__empty">Không có phần tử khớp.</div>}
      </div>
      <Footer summary={summaryOf(steps)}>
        <SdButton
          size="sm"
          type="outline"
          color="primary"
          prefixIcon="add"
          title="Thêm bước"
          onClick={() => session.captureStep()}
        />
        <SdButton
          size="sm"
          type="fill"
          color="primary"
          suffixIcon="arrow_forward"
          title="Xuất cho AI"
          onClick={session.openExport}
        />
      </Footer>
    </>
  );
}

const nameOf = (region: AutoidRegion) => region.scope || region.title;

interface GroupHeadProps {
  region: AutoidRegion;
  count: number;
  collapsed: boolean;
  included: boolean;
  session: InspectorSession;
}
function GroupHead({ region, count, collapsed, included, session }: GroupHeadProps) {
  return (
    <div className="sd-autoid-inspector__group-head">
      <IconButton
        label={(collapsed ? 'Mở nhóm ' : 'Thu nhóm ') + nameOf(region)}
        icon={collapsed ? <GlyphChevronRight /> : <GlyphChevronDown />}
        expanded={!collapsed}
        onClick={() => session.toggleGroup(region.id)}
      />
      {REGION_ICONS[region.kind]}
      <div className="sd-autoid-inspector__group-name">
        <strong title={region.title}>{region.title}</strong>
        {region.scope && <code title={region.scope}>{region.scope}</code>}
      </div>
      <span className="sd-autoid-inspector__count">{count}</span>
      <button
        type="button"
        className="sd-autoid-inspector__group-export"
        aria-pressed={included}
        aria-label={'Xuất nhóm ' + nameOf(region)}
        onClick={() => session.toggleExport(region.id)}
      >
        {included ? <GlyphSquareCheck /> : <GlyphSquare />} Xuất
      </button>
    </div>
  );
}

interface RowProps {
  row: AutoidScannedElement;
  selected: boolean;
  repeated?: number;
  session: InspectorSession;
}
function Row({ row, selected, repeated, session }: RowProps) {
  const { element } = row;
  const issue = element.duplicate ? 'duplicate' : element.missingAutoid ? 'missing' : undefined;
  const states = autoidStates(element, repeated);
  const constraints = autoidConstraints(element);
  const value = autoidValue(element);
  return (
    <div
      className="sd-autoid-inspector__row"
      data-hidden={!element.visible || undefined}
      data-selected={selected || undefined}
      data-issue={issue}
      onMouseEnter={() => session.hover(row)}
      onMouseLeave={session.clearActive}
    >
      <span className="sd-autoid-inspector__dot" />
      <button
        type="button"
        className="sd-autoid-inspector__row-select"
        data-stt={element.stt}
        aria-pressed={selected}
        onFocus={() => session.hover(row)}
        onBlur={session.clearActive}
        onClick={() => session.patch({ selected: selected ? undefined : row.node })}
      >
        <span className="sd-autoid-inspector__row-title">
          <strong title={element.name}>{element.name || '—'}</strong>
          <code>{element.tag}</code>
        </span>
        <code className="sd-autoid-inspector__row-id">{element.autoid || element.xpath}</code>
        {(constraints.length > 0 || states.length > 0 || value) && (
          <span className="sd-autoid-inspector__row-details">
            {states.map((state) => (
              <span
                key={state}
                className="sd-autoid-inspector__chip"
                data-tone={
                  state.startsWith('invalid') || state.startsWith('trùng')
                    ? 'alert'
                    : state === 'thiếu autoid' || state === 'loading'
                      ? 'warning'
                      : undefined
                }
              >
                {state}
              </span>
            ))}
            {constraints.length > 0 && <span>{constraints.join(' · ')}</span>}
            {value && (
              <span className="sd-autoid-inspector__value" title={value}>
                “{value}”
              </span>
            )}
          </span>
        )}
      </button>
      <IconButton label="Copy XPath" icon={<GlyphCopy />} onClick={() => void session.copyRow(row)} />
    </div>
  );
}

function ExportView({ session, state }: PanelProps) {
  const { steps, requirement, format, scope } = state;
  const output = serializeAutoids(bundleOf(state), format);
  const current = screenName(scope);
  return (
    <>
      <div className="sd-autoid-inspector__export-view">
        <div>
          <div className="sd-autoid-inspector__subtitle" role="heading" aria-level={3}>
            Các bước ({steps.length})
          </div>
          {steps.map((step, index) => (
            <div key={step.id} className="sd-autoid-inspector__step">
              <span className="sd-autoid-inspector__step-index">{index + 1}</span>
              <div className="sd-autoid-inspector__step-detail">
                <strong title={step.label}>{step.label}</strong>
                <span title={step.meta.pageUrl}>
                  {step.tabName || step.meta.pageTitle} · {step.meta.pageUrl} · {step.elements.length} phần tử
                </span>
              </div>
              <IconButton
                label={'Bỏ bước ' + (index + 1)}
                icon={<GlyphX />}
                onClick={() => session.removeStep(step.id)}
              />
            </div>
          ))}
          {current && !steps.some((step) => step.label === current) && (
            <button
              type="button"
              className="sd-autoid-inspector__add-current"
              onClick={() => session.captureStep()}
            >
              Thêm màn hình hiện tại · {current}
            </button>
          )}
          <div className="sd-autoid-inspector__hint">
            Đổi màn hình hoặc mở hộp thoại trên trang, quay lại danh sách rồi bấm Thêm bước để ghi tiếp. Gói
            giữ đến khi đóng tab trình duyệt.
          </div>
        </div>
        <label className="sd-autoid-inspector__requirement">
          <span className="sd-autoid-inspector__subtitle">Yêu cầu, tiêu chí chấp nhận (tùy chọn)</span>
          <textarea
            rows={4}
            placeholder="Dán user story, AC hoặc business rule…"
            value={requirement}
            onChange={(event) => session.setRequirement(event.currentTarget.value)}
          />
        </label>
        <div>
          <div className="sd-autoid-inspector__subtitle" role="heading" aria-level={3}>
            Định dạng
          </div>
          <SdSegmentedComponent<AutoidExportFormat>
            size="sm"
            ariaLabel="Chọn định dạng xuất"
            option={{ stretch: true }}
            items={FORMATS}
            model={format}
            onModelChange={(value) => {
              const chosen = FORMATS.find((item) => item.value === value);
              if (chosen) session.patch({ format: chosen.value });
            }}
          />
        </div>
        <div>
          <div className="sd-autoid-inspector__preview-head">
            <div className="sd-autoid-inspector__subtitle" role="heading" aria-level={3}>
              Xem trước
            </div>
            <span>
              {output.split('\n').length} dòng · {(new Blob([output]).size / 1024).toFixed(1)} KB
            </span>
          </div>
          <pre tabIndex={0} role="group" aria-label="Xem trước">
            {output}
          </pre>
        </div>
      </div>
      <Footer summary={summaryOf(steps)}>
        <SdButton
          size="sm"
          type="outline"
          color="primary"
          prefixIcon="download"
          title={'Tải .' + format}
          disabled={!steps.length}
          onClick={() => session.exportBundle(format)}
        />
        <SdButton
          size="sm"
          type="fill"
          color="primary"
          prefixIcon="content_copy"
          title="Copy"
          disabled={!steps.length}
          onClick={() => void session.copyBundle(format)}
        />
      </Footer>
    </>
  );
}

function Footer({ summary, children }: { summary: string; children: ReactNode }) {
  return (
    <div className="sd-autoid-inspector__footer">
      <span className="sd-autoid-inspector__summary">
        <GlyphLayers aria-hidden="true" /> <span>{summary}</span>
      </span>
      {children}
    </div>
  );
}
