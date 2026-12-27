// One demo per component. The React page has the same demos with the same names, properties and events.
import { Component, computed, inject, signal, viewChild, type OnDestroy } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { SdAnchor, SdAnchorItem } from '@sdcorejs/angular/components/anchor';
import { SdApiContractBuilder } from '@sdcorejs/angular/components/api-contract-builder';
import { SdAuditDiff } from '@sdcorejs/angular/components/audit-diff';
import { SdAutoidInspector } from '@sdcorejs/angular/components/autoid-inspector';
import { SdBreadcrumb } from '@sdcorejs/angular/components/breadcrumb';
import { SdButton, SdButtonItem } from '@sdcorejs/angular/components/button';
import { SdCard, SdCardActionsDirective, SdCardGroup } from '@sdcorejs/angular/components/card';
import { SdCodeEditor } from '@sdcorejs/angular/components/code-editor';
import { SdFormBuilder, SdFormRender } from '@sdcorejs/angular/components/form-generic';
import { SdAiChat } from '@sdcorejs/angular/components/ai-chat';
import { SdBarcode } from '@sdcorejs/angular/components/barcode';
import { SdEditor } from '@sdcorejs/angular/components/editor';
import { SdImageEditor } from '@sdcorejs/angular/components/image-editor';
import { SdMiniEditor } from '@sdcorejs/angular/components/mini-editor';
import { SdPrintLabelDirective, SdPrintSheet } from '@sdcorejs/angular/components/print-sheet';
import { SdCalendar } from '@sdcorejs/angular/components/calendar';
import { SdDispatchBoard } from '@sdcorejs/angular/components/dispatch-board';
import { SdKanban } from '@sdcorejs/angular/components/kanban';
import { SdMapPanel } from '@sdcorejs/angular/components/map-panel';
import { SdOrgChart } from '@sdcorejs/angular/components/org-chart';
import { SdScheduler, SdSchedulerCellTemplateDirective } from '@sdcorejs/angular/components/scheduler';
import { SdTimeline } from '@sdcorejs/angular/components/timeline';
import { SdImportExcel } from '@sdcorejs/angular/components/import-excel';
import { SdJobProgress } from '@sdcorejs/angular/components/job-progress';
import { SdModal } from '@sdcorejs/angular/components/modal';
import { SdPreviewImage } from '@sdcorejs/angular/components/preview';
import { SdQuickAction } from '@sdcorejs/angular/components/quick-action';
import { SdSection, SdSectionItem } from '@sdcorejs/angular/components/section';
import { SdSplitterComponent, SdSplitterPanelComponent } from '@sdcorejs/angular/components/splitter';
import { SdStep, SdStepper } from '@sdcorejs/angular/components/stepper';
import { SdTab, SdTabGroup } from '@sdcorejs/angular/components/tab';
import { SdDataState, SdDataStateTemplateDirective } from '@sdcorejs/angular/components/data-state';
import { SdInform, SdInformActionDirective } from '@sdcorejs/angular/components/inform';
import {
  SdTable,
  SdTableCommandHeaderDefDirective,
  SdTableExpandDefDirective,
  SdTableSearchRightDefDirective,
} from '@sdcorejs/angular/components/table';
import {
  SD_TAB,
  SdTabRouterOutletComponent,
  SdTabRouterService,
} from '@sdcorejs/angular/components/tab-router';
import { SdTree } from '@sdcorejs/angular/components/tree';
import { SdFileExplorer, type SdFileExplorerOpenEvent } from '@sdcorejs/angular/components/file-explorer';
import { SdUploadFile } from '@sdcorejs/angular/components/upload-file';
import { SdView } from '@sdcorejs/angular/components/view';
import { SdViewTabs } from '@sdcorejs/angular/components/view-tabs';
import { SdWindow } from '@sdcorejs/angular/components/window';
import {
  SdDesktopDirective,
  SdHoverCopyDirective,
  SdHrefDirective,
  SdMobileDirective,
  SdScrollDirective,
  SdTooltipDirective,
} from '@sdcorejs/angular/directives';
import { SdEntityPicker } from '@sdcorejs/angular/forms/entity-picker';
import { SdInputNumber } from '@sdcorejs/angular/forms/input-number';
import { SdItemDefDefDirective } from '@sdcorejs/angular/forms/directives';
import { SdSegmentedComponent, SdSegmentedItemTemplateDirective } from '@sdcorejs/angular/forms/segmented';
import { SdSelect, SdSelectFooterActionDirective } from '@sdcorejs/angular/forms/select';
import { SdIcon } from '@sdcorejs/angular/modules/icon';
import { SdLayoutComponent, SdPageComponent, SdPageList } from '@sdcorejs/angular/modules/layout';
import { SdPermissionDirective } from '@sdcorejs/angular/modules/permission';
import { SdTime } from '@sdcorejs/angular/forms/time';
import { SdSafeHtmlPipe } from '@sdcorejs/angular/pipes';
import { filter, map, Observable } from 'rxjs';
import { Piece } from './piece';
import * as planning from './planning-option';
import { tableOption } from './table-option';
import { treeOption } from './tree-option';
import { writingOption } from './writing-option';

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- a scenario sends plain data for any component
type Props = Record<string, any>;

/** What the pages of the tabs tell the scenario. */
const pages: { on: (name: string, value: unknown) => void; refuse: Set<string> } = {
  on: () => {},
  refuse: new Set(),
};

let tellWriting: (name: string, value?: unknown) => void = () => undefined;
/** The page provides the adapters in it at the start. */
export const writing = writingOption(
  (name, value) => tellWriting(name, value),
  (run) => new Observable((listener) => run(listener)),
);

@Component({
  selector: 'parity-tab-page',
  template: `<div style="height: 1000px">
    Trang {{ name }} {{ query() }} <input [attr.aria-label]="'Chữ ' + name" />
  </div>`,
})
export class TabPage implements OnDestroy {
  readonly #route = inject(ActivatedRoute);
  readonly name = String(this.#route.snapshot.params['name']);
  readonly params = toSignal(this.#route.queryParams);
  readonly query = computed(() => String(this.params()?.['q'] ?? ''));
  readonly tab = inject(SD_TAB, { optional: true });
  constructor() {
    pages.on('created', this.name);
    const { name, tab } = this;
    if (!tab) return;
    tab.tabInfoChanges.next({
      name: 'Tab ' + name,
      icon: name === 'a' ? 'home' : undefined,
      dirty: name === 'dirty',
      tooltip: name === 'b' ? 'Gợi ý' : undefined,
    });
    tab.beforeClose = () => {
      pages.on('asked', name);
      return Promise.resolve(!pages.refuse.has(name));
    };
  }
  ngOnDestroy() {
    pages.on('destroyed', this.name);
  }
}

/** The page of one record of the list. */
@Component({
  selector: 'parity-order-page',
  imports: [SdPageComponent],
  template: `<sd-page-detail [title]="'Đơn ' + id" backLink="/orders"
    ><input aria-label="Tên"
  /></sd-page-detail>`,
  styles: ':host { display: block; height: 100% }',
})
export class OrderPage {
  readonly id = String(inject(ActivatedRoute).snapshot.params['id']);
}

@Component({
  selector: 'parity-demo',
  imports: [
    RouterOutlet,
    SdLayoutComponent,
    SdPageComponent,
    SdPageList,
    SdAnchor,
    SdAnchorItem,
    SdApiContractBuilder,
    Piece,
    SdCard,
    SdCardActionsDirective,
    SdCardGroup,
    SdDataState,
    SdInform,
    SdInformActionDirective,
    SdItemDefDefDirective,
    SdSegmentedComponent,
    SdSegmentedItemTemplateDirective,
    SdSelect,
    SdSelectFooterActionDirective,
    SdAuditDiff,
    SdAiChat,
    SdBarcode,
    SdEditor,
    SdImageEditor,
    SdMiniEditor,
    SdPrintLabelDirective,
    SdPrintSheet,
    SdCalendar,
    SdDispatchBoard,
    SdKanban,
    SdMapPanel,
    SdOrgChart,
    SdScheduler,
    SdSchedulerCellTemplateDirective,
    SdTimeline,
    SdAutoidInspector,
    SdBreadcrumb,
    SdButton,
    SdButtonItem,
    SdCodeEditor,
    SdDesktopDirective,
    SdEntityPicker,
    SdFormBuilder,
    SdFormRender,
    SdHoverCopyDirective,
    SdHrefDirective,
    SdIcon,
    SdImportExcel,
    SdInputNumber,
    SdJobProgress,
    SdMobileDirective,
    SdModal,
    SdPermissionDirective,
    SdPreviewImage,
    SdQuickAction,
    SdSafeHtmlPipe,
    SdScrollDirective,
    SdSection,
    SdSectionItem,
    SdSplitterComponent,
    SdSplitterPanelComponent,
    SdStep,
    SdStepper,
    SdTab,
    SdTabGroup,
    SdDataStateTemplateDirective,
    SdTable,
    SdTableCommandHeaderDefDirective,
    SdTableExpandDefDirective,
    SdTableSearchRightDefDirective,
    SdTime,
    SdTooltipDirective,
    SdTabRouterOutletComponent,
    SdTree,
    SdFileExplorer,
    SdUploadFile,
    SdView,
    SdViewTabs,
    SdWindow,
  ],
  template: `
    @let p = props();
    @switch (demo()) {
      @case ('layout') {
        <sd-layout [menus]="p['menus']">
          <div style="padding: 16px">
            <b id="where">{{ url() }}</b> <input aria-label="Ghi chú" />
            <div [style.height.px]="p['height'] ?? 0"></div>
          </div>
        </sd-layout>
      }
      @case ('outlet') {
        <div style="height: 700px"><router-outlet /></div>
      }
      @case ('sdPage') {
        <div [style.height.px]="p['height'] ?? 500">
          <sd-page
            [title]="p['title']"
            [description]="p['description']"
            [noHeader]="p['noHeader']"
            [backLink]="p['backLink']"
            [badges]="p['badges']"
            [width]="p['width']"
            [aside]="p['aside']"
            [toc]="p['toc']"
          >
            <button headerRight type="button">Lưu</button>
            <div sdSubheader style="height: 40px">Thanh phụ</div>
            @for (section of p['sections']; track $index) {
              <sd-section [title]="section"
                ><div style="height: 300px">Phần {{ $index + 1 }}</div></sd-section
              >
            }
            @if (p['aside']) {
              <div sdAside style="height: 120px">Cột phụ</div>
            }
            @if (p['footer']) {
              <button sdFooterRight type="button">Tiếp</button>
            }
          </sd-page>
        </div>
      }
      @case ('sdPageForm') {
        <div style="height: 500px"><sd-page-form title="Tạo đơn">Biểu mẫu</sd-page-form></div>
      }
      @case ('sdPageList') {
        <div [style.height.px]="p['height'] ?? 700">
          <sd-page-list
            title="Đơn hàng"
            description="Đơn bán lẻ"
            [detail]="p['detail'] ?? 'page'"
            [autoCompact]="p['autoCompact'] ?? true"
          >
            <button headerRight type="button" (click)="tabs.go('/order/7')">Mở đơn 7</button>
            <div style="height: 60px">Tóm tắt</div>
            <sd-table [option]="table()" autoId="demo" />
          </sd-page-list>
        </div>
      }
      @case ('piece') {
        <parity-piece [props]="p" [tell]="say" [change]="set" />
      }
      @case ('cardGroup') {
        <sd-card-group
          [model]="p['model']"
          [multiple]="p['multiple'] ?? false"
          [disabled]="p['disabled'] ?? false"
          (modelChange)="change('model', $event)"
          (sdChange)="on('sdChange', $event)"
        >
          @for (value of ['a', 'b', 'c', 'd']; track value) {
            <sd-card
              [value]="value"
              [disabled]="value === 'd'"
              [content]="{ layout: 'option', data: { title: 'Thẻ ' + value } }"
            />
          }
        </sd-card-group>
      }
      @case ('cardActions') {
        <sd-card
          behavior="link"
          href="#an-phat"
          [content]="{ layout: 'entity', data: { title: 'Công ty An Phát' } }"
          (click)="on('click')"
        >
          <ng-template sdCardActions><button type="button" (click)="on('edit')">Sửa</button></ng-template>
        </sd-card>
      }
      @case ('dataStateTemplate') {
        <sd-data-state [state]="p['state']" (sdRetry)="on('retry')" (sdAction)="on('action')">
          <ng-template sdDataStateTemplate let-state let-retry="retry">
            <b>Trạng thái: {{ state }}</b> <button type="button" (click)="retry()">Đọc lại</button>
          </ng-template>
        </sd-data-state>
      }
      @case ('informAction') {
        <sd-inform title="Tiêu đề" actionLabel="Không dùng">
          <button sdInformAction type="button" (click)="on('own')">Tự viết</button>
        </sd-inform>
      }
      @case ('selectTemplates') {
        <sd-select
          label="Thành phố"
          valueField="id"
          displayField="name"
          [items]="cities"
          [model]="p['model']"
          [viewed]="p['viewed'] ?? false"
          (modelChange)="change('model', $event)"
        >
          <ng-template sdItemDef let-item="item"
            ><i>{{ $any(item).id }}: {{ $any(item).name }}</i></ng-template
          >
          <ng-template #sdSelected let-item="item"
            ><b>Chọn {{ $any(item)?.name }}</b></ng-template
          >
          <ng-template sdSelectFooterAction>
            <button type="button" (click)="on('new')">Tạo mới</button>
          </ng-template>
        </sd-select>
      }
      @case ('segmentedTemplate') {
        <sd-segmented
          label="Kỳ"
          [items]="[
            { value: 'a', label: 'a' },
            { value: 'b', label: 'b' },
          ]"
          [model]="p['model']"
          (modelChange)="change('model', $event)"
        >
          <ng-template sdSegmentedItemTemplate let-item let-selected="selected"
            >{{ $any(item).label }}!{{ selected ? '✓' : '' }}</ng-template
          >
        </sd-segmented>
      }
      @case ('view') {
        <sd-view
          [label]="p['label']"
          [value]="p['value']"
          [display]="p['display']"
          [hyperlink]="p['hyperlink']"
        />
      }
      @case ('viewSlots') {
        <sd-view
          label="Nhãn"
          [value]="p['value']"
          [display]="p['display']"
          [selectedItems]="p['selectedItems']"
          [hyperlink]="p['hyperlink']"
          [labelTemplate]="ownLabel"
          [valueTemplate]="ownValue"
        />
        <ng-template #ownLabel><em>Nhãn riêng</em></ng-template>
        <ng-template
          #ownValue
          let-display
          let-value="value"
          let-selectedItem="selectedItem"
          let-selectedItems="selectedItems"
          ><b>{{ display }}/{{ value }}/{{ selectedItem?.name }}/{{ selectedItems?.length }}</b></ng-template
        >
      }
      @case ('section') {
        <sd-section
          #ref
          [title]="p['title']"
          [subTitle]="p['subTitle']"
          [icon]="p['icon']"
          [collapsible]="p['collapsible'] ?? false"
          [collapsed]="p['collapsed'] ?? false"
          [hideHeader]="p['hideHeader'] ?? false"
          (collapsedChange)="change('collapsed', $event)"
        >
          @if (p['actions']) {
            <button sdHeaderRight type="button" (click)="on('action')">Sửa</button>
          }
          <p>Nội dung</p>
          <span sdFooterLeft>Chân trái</span>
          <span sdFooterRight>Chân phải</span>
        </sd-section>
      }
      @case ('sectionItem') {
        <sd-section-item [label]="p['label'] ?? ''" [labelWidth]="p['labelWidth']"
          ><b>Giá trị</b></sd-section-item
        >
      }
      @case ('breadcrumb') {
        <sd-breadcrumb
          [items]="p['items']"
          [maxItems]="p['maxItems'] ?? 5"
          [ariaLabel]="p['ariaLabel'] ?? 'Breadcrumb'"
          (sdItemActivate)="on('activate', $event.url ?? $event.label)"
        />
      }
      @case ('tabs') {
        <sd-tab-group
          #ref
          [selectedIndex]="p['selectedIndex'] ?? 0"
          [variant]="p['variant'] ?? 'line'"
          [preserveContent]="p['preserveContent'] ?? false"
          [autoId]="p['autoId']"
          [syncQueryParams]="p['syncQueryParams'] ?? false"
          (selectedIndexChange)="change('selectedIndex', $event)"
          (tabClosed)="closed($event.index)"
        >
          @for (tab of p['tabs']; track tab.label) {
            <sd-tab
              [label]="tab.label"
              [badge]="tab.badge"
              [ariaLabel]="tab.ariaLabel"
              [disabled]="tab.disabled ?? false"
              [closable]="tab.closable ?? false"
              [beforeClose]="tab.beforeClose"
              (close)="on('close', tab.label)"
              (closeError)="on('closeError', $any($event).message)"
            >
              <label>Ô {{ tab.label }} <input /></label>
            </sd-tab>
          }
        </sd-tab-group>
      }
      @case ('steps') {
        <sd-stepper
          #ref
          [selectedIndex]="p['selectedIndex'] ?? 0"
          [linear]="p['linear'] ?? false"
          [orientation]="p['orientation'] ?? 'horizontal'"
          (selectedIndexChange)="change('selectedIndex', $event)"
          (selectionChange)="on('selection', [$event.previouslySelectedIndex, $event.selectedIndex])"
        >
          @for (step of p['steps']; track step.label) {
            <sd-step
              [label]="step.label"
              [optional]="step.optional ?? false"
              [editable]="step.editable ?? true"
              [state]="step.state"
              [errorMessage]="step.errorMessage"
              [stepControl]="step.control"
              (selectChange)="on('step', step.label)"
            >
              <label>Ô {{ step.label }} <input /></label>
            </sd-step>
          }
        </sd-stepper>
      }
      @case ('splitter') {
        <div style="width: 600px; height: 300px">
          <sd-splitter
            #ref
            [orientation]="p['orientation'] ?? 'horizontal'"
            [disabled]="p['disabled'] ?? false"
            [storageKey]="p['storageKey']"
            [keyboardStep]="p['keyboardStep'] ?? 10"
            (resizeEnd)="on('resizeEnd', layout($event))"
            (layoutChange)="on('layout', layout($event))"
            (collapsedChange)="on('collapsed', [$event.panelId, $event.collapsed])"
          >
            @for (panel of p['panels']; track panel.id) {
              <sd-splitter-panel
                [panelId]="panel.id"
                [size]="panel.size ?? 1"
                [unit]="panel.unit ?? 'flex'"
                [minSize]="panel.minSize ?? 0"
                [maxSize]="panel.maxSize"
                [collapsible]="panel.collapsible ?? false"
                [collapsed]="panel.collapsed ?? false"
                [resizable]="panel.resizable ?? true"
              >
                <div [id]="'panel-' + panel.id" style="height: 100%">{{ panel.id }}</div>
              </sd-splitter-panel>
            }
          </sd-splitter>
        </div>
      }
      @case ('anchor') {
        <div style="height: 400px">
          <sd-anchor
            [autoId]="p['autoId']"
            [hideNav]="p['hideNav'] ?? false"
            [syncQueryParams]="p['syncQueryParams'] ?? false"
          >
            @for (item of p['items']; track item.title) {
              <sd-anchor-item [title]="item.title" [key]="item.key">
                <div [style.height.px]="item.height ?? 300">Phần {{ item.title }}</div>
              </sd-anchor-item>
            }
          </sd-anchor>
        </div>
      }
      @case ('quickAction') {
        <sd-quick-action [opened]="p['opened'] ?? false" [contained]="p['contained'] ?? false">
          <span sdMessage>Đã chọn 2</span>
          <button sdAction type="button" (click)="on('action')">Xóa</button>
        </sd-quick-action>
      }
      @case ('jobProgress') {
        <sd-job-progress
          [state]="p['state']"
          [mode]="p['mode'] ?? 'bar'"
          [title]="p['title']"
          [message]="p['message']"
          [showActions]="p['showActions'] ?? true"
          (sdCancel)="on('cancel')"
          (sdRetry)="on('retry')"
        />
      }
      @case ('window') {
        <button type="button" (click)="opener()">Mở</button>
        <sd-window
          #ref
          [title]="p['title']"
          [hideClose]="p['hideClose'] ?? false"
          [beforeClose]="p['beforeClose']"
          [disableEscapeClose]="p['disableEscapeClose'] ?? true"
          (sdClosed)="on('closed')"
          (sdCloseError)="on('closeError', $any($event).message)"
          (editingChanged)="on('editing', $event)"
        >
          <label>Tên <input /></label>
          <button sdFooterRight type="button" (click)="on('save')">Lưu</button>
        </sd-window>
      }
      @case ('resizable') {
        <sd-modal-resizable #ref [title]="p['title']" (sdClosed)="on('closed')">
          <label>Tên <input /></label>
        </sd-modal-resizable>
      }
      @case ('button') {
        <form (submit)="on('submit'); $event.preventDefault()" (click)="on('bubbled')">
          <sd-button
            [title]="p['title']"
            [prefixIcon]="p['icon']"
            [tooltip]="p['tooltip']"
            [htmlType]="p['htmlType']"
            [openOnHover]="p['openOnHover'] ?? false"
            [disabled]="p['disabled'] ?? false"
            [loading]="p['loading'] ?? false"
            (click)="on('click')"
          >
            <sd-button-item title="Lưu nháp" (click)="on('draft')" />
            <sd-button-item title="Lưu và in" (click)="on('print')" />
          </sd-button>
        </form>
        <button type="button">Khác</button>
      }
      @case ('menu') {
        <sd-button title="Thêm" [openOnHover]="p['openOnHover'] ?? false">
          <sd-button-item title="Lưu nháp" (click)="on('draft')" />
        </sd-button>
        <button type="button">Khác</button>
      }
      @case ('modal') {
        <button type="button" (click)="modal.open()">Mở</button>
        <sd-modal
          #modal
          [title]="p['title']"
          [view]="p['view'] ?? 'dialog'"
          [disableEscapeClose]="p['disableEscapeClose'] ?? false"
          (sdClosed)="on('closed')"
        >
          <label>Tên <input /></label>
        </sd-modal>
      }
      @case ('time') {
        <sd-time
          label="Giờ"
          [model]="p['model']"
          (sdChange)="on('change', $event)"
          [readonly]="p['readonly'] ?? false"
        />
        <button type="button">Khác</button>
      }
      @case ('number') {
        <sd-input-number label="Số" [model]="p['model']" (sdChange)="on('change', $event)" />
      }
      @case ('table') {
        <sd-table
          [option]="$any(table())"
          autoId="demo"
          [syncQueryParams]="p['sync'] ?? false"
          (sdDataStateAction)="on('state action')"
        >
          @if (p['slots']) {
            <ng-template sdTableSearchRightDef>
              <button type="button" (click)="on('mine')">Của tôi</button>
            </ng-template>
            <ng-template sdTableCommandHeaderDef>
              <button type="button" (click)="on('add')">Thêm dòng</button>
            </ng-template>
            <ng-template sdDataStateTemplate let-state let-retry="retry" let-action="action">
              <p id="own-state">{{ state }}</p>
              <button type="button" (click)="retry()">Đọc lại</button>
              <button type="button" (click)="action()">Tạo đơn</button>
            </ng-template>
          }
          <ng-template sdTableExpandDef let-item="item">
            <p>{{ item.data.code }}: {{ item.meta.expand?.data }}</p>
          </ng-template>
        </sd-table>
      }
      @case ('tree') {
        <sd-tree #ref [option]="$any(tree())" />
      }
      @case ('codeEditor') {
        <sd-code-editor
          [language]="p['language'] ?? 'typescript'"
          [viewed]="p['viewed'] ?? false"
          [maxHeight]="p['maxHeight'] ?? '500px'"
          [model]="p['model']"
          (modelChange)="change('model', $event)"
        />
      }
      @case ('formRender') {
        <div [style.width]="p['width'] ?? '1100px'">
          <sd-form-render
            #ref
            [schema]="p['schema']"
            [value]="p['value'] ?? {}"
            [variables]="p['variables'] ?? null"
            [viewed]="p['viewed'] ?? false"
            [breakpoint]="p['breakpoint'] ?? null"
            [keys]="p['keys'] ?? null"
            [activePageId]="p['activePageId'] ?? null"
            (valueChange)="change('value', $event)"
            (activePageIdChange)="change('activePageId', $event)"
            (sdAction)="on('action', $event)"
          />
        </div>
      }
      @case ('formBuilder') {
        <div style="width: 1500px; height: 860px">
          <sd-form-builder [schema]="p['schema']" (schemaChange)="change('schema', $event)" />
        </div>
      }
      @case ('barcode') {
        <div [style.width.px]="p['width'] ?? 500">
          <sd-barcode
            autoId="b"
            [value]="p['value']"
            [format]="p['format']"
            [height]="p['height']"
            [moduleWidth]="p['moduleWidth']"
            [showText]="p['showText'] ?? true"
            [errorCorrection]="p['errorCorrection']"
            [ariaLabel]="p['ariaLabel']"
            (sdError)="on('error', [$event.value, $event.format, $event.reason, $event.message])"
          />
        </div>
      }
      @case ('printSheet') {
        <div style="height: 600px" [style.width.px]="p['width'] ?? 1000">
          <sd-print-sheet
            #ref
            style="height: 100%"
            autoId="p"
            [paper]="p['paper'] ?? 'A4'"
            (paperChange)="change('paper', $event)"
            [papers]="p['papers']"
            [orientation]="p['orientation']"
            [margin]="p['margin']"
            [items]="p['labels'] ? writing.labels : undefined"
            [copies]="p['copies'] ?? 1"
            (copiesChange)="change('copies', $event)"
            [startAt]="p['startAt'] ?? 0"
            (startAtChange)="change('startAt', $event)"
            [ready]="p['ready'] ?? true"
            [progress]="p['progress']"
            [preview]="p['preview']"
            [hideToolbar]="p['hideToolbar'] ?? false"
            (sdBeforePrint)="on('beforePrint')"
            (sdAfterPrint)="on('afterPrint')"
            (sdError)="on('error', [$event.index, $event.message])"
          >
            @if (p['labels']) {
              <ng-template sdPrintLabel let-item let-index="index" let-copy="copy" let-fail="fail">
                <div>
                  <b>{{ item.name }}</b> {{ index }}/{{ copy }}
                  <sd-barcode
                    [value]="p['broken'] === index ? 'ệ' : item.code"
                    [height]="30"
                    (sdError)="fail($event.message)"
                  />
                </div>
              </ng-template>
            } @else {
              <h3 style="margin: 0 0 8px; font: 700 20px/24px sans-serif">Phiếu thu</h3>
              <div [style.height.mm]="p['long'] ?? 60">Đã nhận 1.250.000 ₫</div>
            }
          </sd-print-sheet>
        </div>
      }
      @case ('editor') {
        <div [style.width.px]="p['width'] ?? 900">
          <sd-editor
            #ref
            autoId="e"
            [label]="p['label'] ?? 'Mô tả'"
            [helperText]="p['helperText']"
            [placeholder]="p['placeholder']"
            [model]="p['model'] ?? ''"
            (modelChange)="change('model', $event)"
            (sdChange)="on('sdChange', $event)"
            (sdImportWarning)="on('warning', plain($event))"
            [option]="writing.editor(p['settings'])"
            [required]="p['required'] ?? false"
            [disabled]="p['disabled'] ?? false"
            [readonly]="p['readonly'] ?? false"
            [maxlength]="p['maxlength']"
            [hideInlineError]="p['hideInlineError'] ?? false"
            [inlineError]="p['inlineError']"
            [height]="p['height'] ?? '250px'"
            [maxHeight]="p['maxHeight'] ?? '250px'"
          />
        </div>
      }
      @case ('miniEditor') {
        <div [style.width.px]="p['width'] ?? 600">
          <sd-mini-editor
            #ref
            [option]="writing.mini(p['settings'])"
            [value]="p['value'] ?? ''"
            (valueChange)="change('value', $event)"
            (importWarning)="on('warning', plain($event))"
            [disabled]="p['disabled'] ?? false"
          />
        </div>
      }
      @case ('imageEditor') {
        <div [style.width.px]="p['width'] ?? 1000" [style.height.px]="p['height'] ?? 640">
          <sd-image-editor
            #ref
            [source]="writing.picture(p['source'])"
            [option]="p['option']"
            (failed)="on('failed', [$event.code, $event.stage, $event.message])"
          />
        </div>
      }
      @case ('aiChat') {
        <div
          style="display: flex"
          [style.width.px]="p['width'] ?? 900"
          [style.height.px]="p['height'] ?? 640"
        >
          <div style="flex: 1"><input aria-label="Ô của trang" /></div>
          <sd-ai-chat
            #ref
            [profile]="$any(p['profile'] ?? writing.assistant)"
            [layout]="p['layout'] ?? 'panel'"
            [context]="p['context'] ?? []"
            [sessionKey]="p['sessionKey']"
            [tier]="p['tier']"
            (tierChange)="change('tier', $event)"
            [collapsed]="p['collapsed']"
            (collapsedChange)="change('collapsed', $event)"
            [open]="p['open'] ?? false"
            (openChange)="change('open', $event)"
            [notice]="p['notice'] ?? null"
            [placeholder]="p['placeholder']"
            [currentUser]="p['currentUser'] ?? null"
            (apply)="writing.complete($event, p['applied'])"
            (undo)="writing.complete($event, p['undone'])"
            (reveal)="on('reveal', $event.key)"
            (sourceClick)="on('source', $event.source.n)"
            (limitAction)="on('limitAction', $event.actionId); $event.complete(p['granted'] ?? true)"
            (feedback)="on('feedback', [$event.value, $event.reason ?? null])"
            (expand)="on('expand', $event.from)"
            (retryConnect)="on('retryConnect')"
          />
        </div>
      }
      @case ('timeline') {
        <div [style.width.px]="p['width'] ?? 700">
          <sd-timeline
            #ref
            autoId="t"
            [items]="p['settings'] ? undefined : (p['items'] ?? data.entries)"
            [option]="p['settings'] ? option('timeline', p['settings']) : undefined"
            [groupBy]="p['groupBy'] ?? 'day'"
            [size]="p['size'] ?? 'md'"
            [headingLevel]="p['headingLevel'] ?? 3"
            [emptyText]="p['emptyText']"
            (sdLoadError)="on('loadError')"
          />
        </div>
      }
      @case ('orgChart') {
        <div [style.width.px]="p['width'] ?? 1200">
          <sd-org-chart
            autoId="o"
            [items]="p['items'] ?? data.people"
            [collapsible]="p['collapsible'] ?? true"
          />
        </div>
      }
      @case ('mapPanel') {
        <div style="height: 520px" [style.width.px]="p['width'] ?? 1100">
          <sd-map-panel
            #ref
            autoId="m"
            [items]="p['items'] ?? data.spots"
            [layers]="p['layers'] ?? null"
            [adapter]="option('map', p['settings'])"
            [mapState]="p['mapState'] ?? 'auto'"
            [staleAfter]="p['staleAfter'] ?? null"
            [density]="p['density'] ?? 'default'"
            [selectedId]="p['selectedId'] ?? null"
            (selectedIdChange)="change('selectedId', $event)"
            (sdSelect)="on('select', [$event.item.id, $event.source])"
            (sdMapError)="on('mapError')"
          />
        </div>
      }
      @case ('calendar') {
        <div [style.width.px]="p['width'] ?? 1180" [style.height.px]="p['height'] ?? 700">
          <sd-calendar
            #ref
            style="height: 100%"
            autoId="c"
            [option]="option('calendar', p['settings'])"
            [view]="p['view'] ?? 'week'"
            (viewChange)="change('view', $event)"
            [date]="p['date'] ?? '2026/11/09'"
            (dateChange)="change('date', $event)"
            [selectedId]="p['selectedId'] ?? null"
            (selectedIdChange)="change('selectedId', $event)"
            [hideWeekends]="p['hideWeekends'] ?? false"
            [holidays]="p['holidays']"
            [minDate]="p['minDate']"
            [maxDate]="p['maxDate']"
            [step]="p['step']"
            [disabled]="p['disabled'] ?? false"
            [readonly]="p['readonly'] ?? false"
            [transform]="p['transform']"
            (sdSelect)="on('select', $event.id)"
            (sdRangeChange)="on('range', plain($event))"
            (sdMove)="on('moved', plain($event))"
            (sdMoveError)="on('moveError', $event.reason)"
            (sdLoadError)="on('loadError')"
          />
        </div>
      }
      @case ('scheduler') {
        <div [style.width.px]="p['width'] ?? 1180" [style.height.px]="p['height'] ?? 500">
          <sd-scheduler
            #ref
            style="height: 100%"
            autoId="s"
            [option]="option('scheduler', p['settings'])"
            [resources]="p['resources'] ?? data.rooms"
            [resourceLabel]="p['resourceLabel']"
            [view]="p['view'] ?? 'day'"
            (viewChange)="change('view', $event)"
            [date]="p['date'] ?? '2026/11/09'"
            (dateChange)="change('date', $event)"
            [selectedId]="p['selectedId'] ?? null"
            (selectedIdChange)="change('selectedId', $event)"
            [hideWeekends]="p['hideWeekends'] ?? false"
            [disabled]="p['disabled'] ?? false"
            [readonly]="p['readonly'] ?? false"
            (sdSelect)="on('select', $event.id)"
            (sdRangeChange)="on('range', plain($event))"
            (sdMove)="on('moved', plain($event))"
            (sdMoveError)="on('moveError', $event.reason)"
            (sdLoadError)="on('loadError')"
            (sdCellSelect)="on('cell', [$event.resource.id, $event.date, $event.events.length])"
          >
            @if (p['cells']) {
              <ng-template sdSchedulerCellTemplate let-events="events" let-off="off">{{
                off ? 'nghỉ' : events.length
              }}</ng-template>
            }
          </sd-scheduler>
        </div>
      }
      @case ('dispatchBoard') {
        <div [style.width.px]="p['width'] ?? 1180" [style.height.px]="p['height'] ?? 520">
          <sd-dispatch-board
            #ref
            style="height: 100%"
            autoId="d"
            [resources]="data.trucks"
            [queue]="p['queue'] ?? data.jobs"
            [option]="option('dispatch', p['settings'])"
            [date]="p['date'] ?? '2026/11/09'"
            (dateChange)="change('date', $event)"
            [disabled]="p['disabled'] ?? false"
            [readonly]="p['readonly'] ?? false"
            [hideCapacity]="p['hideCapacity'] ?? false"
            (sdSelect)="on('select', [$event.kind, $event.item.id])"
            (sdPlacementChange)="on('placing', $event?.id ?? null)"
            (sdAssigned)="on('assigned', [$event.job.id, $event.resourceId, $event.start, $event.end])"
            (sdAssignError)="on('assignError', [$event.job.id, $event.reason])"
            (sdUnassigned)="on('unassigned', $event.event.id)"
            (sdLoadError)="on('loadError', $event.source)"
          />
        </div>
      }
      @case ('kanban') {
        <div [style.width.px]="p['width'] ?? 1180">
          <sd-kanban
            #ref
            autoId="k"
            [columns]="p['columns'] ?? data.columns"
            [items]="p['settings']?.remote ? undefined : (p['items'] ?? data.cards)"
            [option]="option('kanban', p['settings'])"
            [keyword]="p['keyword'] ?? ''"
            (keywordChange)="change('keyword', $event)"
            [searchable]="p['searchable'] ?? false"
            [collapsible]="p['collapsible'] ?? true"
            [collapsedColumns]="p['collapsedColumns'] ?? none"
            (collapsedColumnsChange)="change('collapsedColumns', $event)"
            [selectedId]="p['selectedId'] ?? null"
            (selectedIdChange)="change('selectedId', $event)"
            [disabled]="p['disabled'] ?? false"
            [readonly]="p['readonly'] ?? false"
            (sdSelect)="on('select', $event.id)"
            (sdMove)="on('moved', plain($event))"
            (sdMoveError)="on('moveError', $event.reason)"
            (sdLoadError)="on('loadError', $event.columnId)"
          />
        </div>
      }
      @case ('apiContract') {
        <sd-api-contract-builder
          autoId="c"
          [mode]="p['mode'] ?? 'edit'"
          [disabled]="p['disabled'] ?? false"
          [model]="p['model'] ?? null"
          (modelChange)="change('model', $event)"
          (validChange)="on('valid', $event)"
        />
      }
      @case ('auditDiff') {
        <sd-audit-diff
          [before]="p['before']"
          [after]="p['after']"
          [options]="p['options'] ?? {}"
          [mode]="p['mode'] ?? 'table'"
        />
      }
      @case ('importExcel') {
        <sd-import-excel #ref [option]="$any(p['option'])" (sdClosed)="on('closed')" />
      }
      @case ('previewImage') {
        <sd-preview-image
          #ref
          [items]="p['items']"
          [startIndex]="p['startIndex'] ?? 0"
          [loop]="p['loop'] ?? true"
          [zoomable]="p['zoomable'] ?? true"
          (activeIndexChange)="on('index', $event)"
          (download)="on('download', [$event.index, $event.item.name])"
          (imageError)="on('error', $event.index)"
        />
      }
      @case ('uploadFile') {
        <sd-upload-file
          #ref
          label="Tệp"
          [type]="p['type']"
          [max]="p['max']"
          [maxSize]="p['maxSize']"
          [maxWidth]="p['maxWidth']"
          [extensions]="p['extensions']"
          [required]="p['required']"
          [disabled]="p['disabled']"
          [upload]="p['upload']"
          [details]="p['details']"
          [download]="p['download']"
          [args]="p['args']"
          [model]="p['model'] ?? []"
          (modelChange)="change('model', $event)"
          (filesChanged)="on('files', names($event))"
        />
      }
      @case ('fileExplorer') {
        <div style="height: 700px" [style.width.px]="p['width']">
          <sd-file-explorer
            #ref
            [option]="p['option']"
            (open)="on('open', [$event.item.id, pathOf($event)])"
          />
        </div>
      }
      @case ('entityPicker') {
        <sd-entity-picker
          #ref
          label="Nhân viên"
          valueField="id"
          displayField="name"
          addable
          [provider]="$any(p['provider'])"
          [columns]="p['columns']"
          [pageSize]="2"
          [multiple]="p['multiple']"
          [required]="p['required']"
          [readonly]="p['readonly']"
          [disabled]="p['disabled']"
          [viewed]="p['viewed']"
          [disabledEntity]="p['disabledEntity']"
          [model]="p['model']"
          (modelChange)="change('model', $event)"
          (sdChange)="on('change', $event)"
          (sdAdd)="on('add')"
          (loadError)="on('failed', $any($event).message)"
        />
      }
      @case ('tooltip') {
        <button type="button" [sdTooltip]="p['content']" [sdTooltipPosition]="p['position'] ?? 'bottom'">
          Nút
        </button>
        <button type="button">Khác</button>
      }
      @case ('hoverCopy') {
        <span [sdHoverCopy]="p['text']" [sdHoverCopyDisabled]="p['disabled'] ?? false">{{ p['text'] }}</span>
      }
      @case ('href') {
        <a [sdHref]="p['url']">Liên kết</a>
      }
      @case ('permission') {
        <span *sdPermission="p['code']; key: p['source']">Được phép</span>
      }
      @case ('icon') {
        <sd-icon
          [name]="p['name']"
          [size]="p['size']"
          [color]="p['color']"
          [ariaLabel]="p['ariaLabel'] ?? null"
          fontSet="lucide"
        />
      }
      @case ('viewTabs') {
        <sd-view-tabs
          #ref
          autoId="demo"
          ariaLabel="Đơn hàng"
          controls="list"
          [views]="p['views']"
          [selectedId]="p['selectedId'] ?? null"
          [current]="p['current'] ?? null"
          [counts]="p['counts']"
          [count]="p['count']"
          [storeKey]="p['storeKey']"
          [store]="p['store']"
          [shareScopes]="p['shareScopes'] ?? []"
          [maxVisible]="p['maxVisible'] ?? 6"
          (selectedIdChange)="change('selectedId', $event)"
          (sdChange)="on('opened', $event.id)"
          (sdSaved)="on('saved', $event)"
          (sdRemoved)="on('removed', $event)"
          (sdStoreError)="on('failed', [$event.action, $any($event.error).message])"
        />
        <div id="list">Danh sách</div>
      }
      @case ('tabRouter') {
        <sd-tab-router-outlet
          style="height: 300px"
          [disabled]="p['disabled'] ?? false"
          [syncBrowserTitle]="p['title'] ?? false"
        />
      }
      @case ('inspector') {
        <div [innerHTML]="p['html'] | sdSafeHtml: true"></div>
        <sd-autoid-inspector #ref [config]="p['config']" [disabled]="p['disabled'] ?? false" />
      }
      @case ('device') {
        <span *sdDesktop>Máy bàn</span>
        <span *sdMobile>Điện thoại</span>
      }
      @case ('scroll') {
        <div sdScroll style="height: 100px; width: 300px">
          <div style="height: 900px; width: 900px">Dài</div>
        </div>
      }
    }
  `,
})
export class Demo {
  readonly demo = signal('');
  readonly props = signal<Props>({});
  readonly ref = viewChild<Props>('ref');
  readonly events: unknown[] = [];
  readonly piece = viewChild(Piece);
  readonly say = (name: string, value?: unknown) => this.on(name, value);
  readonly set = (name: string, value: unknown) =>
    this.props.update((props) => ({ ...props, [name]: value }));
  readonly cities = [
    { id: 1, name: 'Hà Nội' },
    { id: 2, name: 'Đà Nẵng' },
  ];
  readonly #router = inject(Router);
  readonly #tabs = inject(SdTabRouterService);
  /** Drives the tabs, and says where the router is. */
  readonly tabs = {
    go: (url: string, state?: Props) =>
      this.#router.navigateByUrl(url, { state, onSameUrlNavigation: state ? 'reload' : 'ignore' }),
    url: () => this.#router.url,
    refuse: (names: string[]) => (pages.refuse = new Set(names)),
    current: () => this.#tabs.currentTab?.url ?? null,
    closeOthers: () => this.#tabs.closeOthers(this.#tabs.currentTab!),
  };

  readonly data = planning;
  readonly plain = planning.plain;
  readonly none: readonly string[] = [];
  readonly option = planning.planningOption((name, value) => this.on(name, value));
  readonly writing = writing;

  constructor() {
    pages.on = (name, value) => this.on(name, value);
    tellWriting = (name, value) => this.on(name, value);
    Object.assign(window, { tabs: this.tabs });
  }
  readonly url = toSignal(
    this.#router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() => this.#router.url),
    ),
    { initialValue: this.#router.url },
  );
  readonly table = computed(() =>
    tableOption(this.props()['option'] ?? {}, (name, value) => this.on(name, value)),
  );

  readonly tree = computed(() =>
    treeOption(this.props()['option'] ?? {}, (name, value) => this.on(name, value)),
  );

  on(name: string, value?: unknown) {
    this.events.push(value === undefined ? name : [name, value]);
  }
  pathOf({ path }: SdFileExplorerOpenEvent) {
    return path.map(({ id }) => id);
  }
  names(files: (File | string)[]) {
    return files.map((file) => (typeof file === 'string' ? file : 'file ' + file.name));
  }
  change(name: string, value: unknown) {
    this.on(name, value);
    this.props.update((props) => ({ ...props, [name]: value }));
  }
  closed(index: number) {
    this.on('tabClosed', index);
    this.props.update((props) => ({
      ...props,
      tabs: props['tabs'].filter((_: unknown, i: number) => i !== index),
    }));
  }
  layout({ panels }: { panels: readonly { id: unknown; size: number; unit: string; collapsed: boolean }[] }) {
    return panels.map(({ id, size, unit, collapsed }) => [
      id,
      Math.round(size * 1000) / 1000,
      unit,
      collapsed,
    ]);
  }
  opener() {
    this.ref()?.['open']();
  }
}
