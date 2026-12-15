# Core React · Angular parity

Initial inventory from `versions/v19/projects/sdcorejs-angular/` at `81176b46ae4ce4642163adc8b62b9a67483c4be8` (118 package entry points). Paths below are relative to this directory. Includes exported classes decorated with @Component. Also inspect directives, services, forms, models and non-component exports when porting.

The [current snapshot](parity/angular-inventory.json) includes the [PDF changes](roadmap/checkpoints/P08-PDF-CATALOGS.md) through `4aa403a16790db3d544f3b005d49a7f01788a25b`. The 105 component identities are unchanged. Each row retains its own comparison or verification date in Git history.

The baseline SHA identifies inspected source only. Replace the reference per row with the full Angular SHA verified for that component. Record the React path, accepted differences with reasons and linked test evidence. Use unported, in progress, partial or verified. A build or the cloud probe alone cannot establish parity. Refresh with `node /workspace/sdcorejs-cloud/inventory.mjs` and reconcile by hand to retain decisions.

| Component | Selector | Angular path | React path | Status | Angular ref | Accepted differences | Proof |
|---|---|---|---|---|---|---|---|
| ɵSdCalendarHeader | `sd-calendar-header` | `forms/directives/src/calendar-header.component.ts` | — | Angular-only | compared `81176b46ae4ce4642163adc8b62b9a67483c4be8` | MatCalendarHeader subclass. Native date inputs and React month controls own navigation. | [Calendar scope](parity/component-parity.md#form-template-and-picker-adapters) |
| ɵSdOperatorChip | `sd-operator-chip` | `components/operator/src/operator-chip.component.ts` | — | internal · review | baseline | — | — |
| ɵSdSearchField | `sd-search-field` | `forms/directives/src/search-field.component.ts` | `forms/search-field` | verified | verified `81176b46ae4ce4642163adc8b62b9a67483c4be8` | React owns the native input and end slot. | [360 state comparisons](../projects/sdcorejs-react/forms/search-field/sd-search-field.md) |
| ɵSdSelectionBar | `sd-selection-bar` | `components/quick-action/src/selection-bar/selection-bar.component.ts` | — | internal · review | baseline | — | — |
| SdAiChat | `sd-ai-chat` | `components/ai-chat/src/ai-chat.component.ts` | — | unported | baseline | — | — |
| SdAnchor | `sd-anchor` | `components/anchor/src/components/anchor/anchor.component.ts` | — | unported | baseline | — | — |
| SdAnchorItem | `sd-anchor-item` | `components/anchor/src/components/anchor-item/anchor-item.component.ts` | — | unported | baseline | — | — |
| SdApiContractBuilder | `sd-api-contract-builder` | `components/api-contract-builder/src/api-contract-builder.component.ts` | — | unported | baseline | — | — |
| SdAuditDiff | `sd-audit-diff` | `components/audit-diff/src/audit-diff.component.ts` | — | unported | baseline | — | — |
| SdAutocomplete | `sd-autocomplete` | `forms/autocomplete/src/autocomplete.component.ts` | `forms/autocomplete` | partial | compared `4aa403a16790db3d544f3b005d49a7f01788a25b` | IME text is buffered. Tab dismisses uncommitted text. Native inline actions and virtual results are covered. Full input and template parity remains under review. | [Contract and checks](../projects/sdcorejs-react/forms/autocomplete/sd-autocomplete.md), [composition](../projects/sdcorejs-react/forms/autocomplete/src/autocomplete.composition.spec.tsx), [virtual keyboard](../projects/sdcorejs-react/forms/autocomplete/src/autocomplete.virtual.spec.tsx), [inline](../projects/sdcorejs-react/forms/select/src/selection-inline.spec.tsx) |
| SdAutoidInspector | `sd-autoid-inspector` | `components/autoid-inspector/src/autoid-inspector.component.ts` | — | unported | baseline | — | — |
| SdAvatar | `sd-avatar` | `components/avatar/src/avatar.component.ts` | `components/avatar` | partial | compared `81176b46ae4ce4642163adc8b62b9a67483c4be8` | See module contract. Full Angular behavior remains under review. | `components/avatar/src/avatar.component.spec.tsx` |
| SdAvatarGroup | `sd-avatar-group` | `components/avatar/src/avatar-group.component.ts` | `components/avatar` | partial | compared `81176b46ae4ce4642163adc8b62b9a67483c4be8` | See module contract. Full Angular behavior remains under review. | `components/avatar/src/avatar.component.spec.tsx` |
| SdBadge | `sd-badge` | `components/badge/src/badge.component.ts` | `components/badge` | partial | compared `81176b46ae4ce4642163adc8b62b9a67483c4be8` | See module contract. Full Angular behavior remains under review. | `components/badge/src/badge.component.spec.tsx` |
| SdBadgePicker | `sd-badge-picker` | `components/badge/src/badge-picker.component.ts` | `components/badge` | partial | compared `81176b46ae4ce4642163adc8b62b9a67483c4be8` | See module contract. Full Angular behavior remains under review. | `components/badge/src/badge.component.spec.tsx` |
| SdBarcode | `sd-barcode` | `components/barcode/src/barcode.component.ts` | — | unported | baseline | — | — |
| SdBreadcrumb | `sd-breadcrumb` | `components/breadcrumb/src/breadcrumb.component.ts` | — | unported | baseline | — | — |
| SdButton | `sd-button` | `components/button/src/button.component.ts` | `components/button` | partial | compared `81176b46ae4ce4642163adc8b62b9a67483c4be8` | React children and icon nodes. Common icon names only. Native top-layer menu. | `components/button/src/button-actions.spec.tsx` |
| SdButtonItem | `sd-button-item` | `components/button/src/button-item.component.ts` | `components/button` | partial | compared `81176b46ae4ce4642163adc8b62b9a67483c4be8` | React children and icon nodes. Common icon names only. Native top-layer menu. | `components/button/src/button-actions.spec.tsx` |
| SdButtonItemDivider | `sd-button-item-divider` | `components/button/src/button-item-divider.component.ts` | `components/button` | partial | compared `81176b46ae4ce4642163adc8b62b9a67483c4be8` | React children and icon nodes. Common icon names only. Native top-layer menu. | `components/button/src/button-actions.spec.tsx` |
| SdCalendar | `sd-calendar` | `components/calendar/src/calendar.component.ts` | — | unported | baseline | — | — |
| SdCard | `sd-card` | `components/card/src/card.component.ts` | `components/card` | partial | compared `81176b46ae4ce4642163adc8b62b9a67483c4be8` | See module contract. Full Angular behavior remains under review. | `components/card/src/card.component.spec.tsx` |
| SdCardGroup | `sd-card-group` | `components/card/src/card-group.component.ts` | `components/card` | partial | compared `81176b46ae4ce4642163adc8b62b9a67483c4be8` | See module contract. Full Angular behavior remains under review. | `components/card/src/card.component.spec.tsx` |
| SdCheckbox | `sd-checkbox` | `forms/checkbox/src/checkbox.component.ts` | `forms/checkbox` | partial | compared `81176b46ae4ce4642163adc8b62b9a67483c4be8` | See module contract. Full Angular behavior remains under review. | `forms/checkbox/src/checkbox.component.spec.tsx` |
| SdChip | `sd-chip` | `forms/chip/src/chip.component.ts` | `forms/chip` | partial | compared `81176b46ae4ce4642163adc8b62b9a67483c4be8` | See module contract. Full Angular behavior remains under review. | `forms/chip/src/chip.component.spec.tsx` |
| SdChipCalendar | `sd-chip-calendar` | `forms/chip-calendar/src/chip-calendar.component.ts` | `forms/chip-calendar` | partial | compared `81176b46ae4ce4642163adc8b62b9a67483c4be8` | Ant Design modal, Monday-first table. [Four public types and normalized days compared](../projects/sdcorejs-react/forms/chip-calendar/sd-chip-calendar.md). Interaction review remains open. | `forms/chip-calendar/src/chip-calendar.component.spec.tsx` |
| SdCKEditorStyles | `sd-ckeditor-styles` | `components/ckeditor-styles/src/ckeditor-styles.component.ts` | — | unported | baseline | — | — |
| SdCodeEditor | `sd-code-editor` | `components/code-editor/src/code-editor.component.ts` | — | unported | baseline | — | — |
| SdDataState | `sd-data-state` | `components/data-state/src/data-state.component.ts` | `components/data-state` | partial | compared `81176b46ae4ce4642163adc8b62b9a67483c4be8` | See module contract. Full Angular behavior remains under review. | `components/data-state/src/data-state.component.spec.tsx` |
| SdDate | `sd-date` | `forms/date/src/date.component.ts` | `forms/date` | partial | compared `81176b46ae4ce4642163adc8b62b9a67483c4be8` | Native date field with confirmation-time filter. See [date contract](../projects/sdcorejs-react/forms/date/sd-date.md). | `forms/date/src/date.component.spec.tsx` |
| SdDateRange | `sd-date-range` | `forms/date-range/src/date-range.component.ts` | `forms/date-range` | partial | compared `81176b46ae4ce4642163adc8b62b9a67483c4be8` | Native picker confirmation. See [range contract](../projects/sdcorejs-react/forms/date-range/sd-date-range.md). | `forms/date-range/src/date-range.component.spec.tsx` |
| SdDatetime | `sd-datetime` | `forms/datetime/src/datetime.component.ts` | `forms/datetime` | partial | compared `81176b46ae4ce4642163adc8b62b9a67483c4be8` | The native datetime-local panel follows the device locale. Inline mode uses a borderless input. See the datetime module guide for remaining checks. | `forms/datetime/src/datetime.component.spec.tsx` |
| SdDispatchBoard | `sd-dispatch-board` | `components/dispatch-board/src/dispatch-board.component.ts` | — | unported | baseline | — | — |
| SdEditor | `sd-editor` | `components/editor/src/editor.component.ts` | — | unported | baseline | — | — |
| SdEditorSurface | `sd-editor-surface` | `components/editor-engine/src/surface/editor-surface.component.ts` | — | unported | baseline | — | — |
| SdEntityPicker | `sd-entity-picker` | `forms/entity-picker/src/entity-picker.component.ts` | — | unported | baseline | — | — |
| SdFileExplorer | `sd-file-explorer` | `components/file-explorer/src/file-explorer.component.ts` | — | unported | baseline | — | — |
| SdFormBuilder | `sd-form-builder` | `components/form-generic/src/components/form-builder/form-builder.component.ts` | — | unported | baseline | — | — |
| SdFormRender | `sd-form-render` | `components/form-generic/src/components/form-render/form-render.component.ts` | — | unported | baseline | — | — |
| SdHighlight | `sd-highlight` | `components/highlight/src/highlight.component.ts` | `components/highlight` | partial | compared `81176b46ae4ce4642163adc8b62b9a67483c4be8` | See module contract. Full Angular behavior remains under review. | `components/highlight/src/highlight.component.spec.tsx` |
| SdIcon | `sd-icon` | `modules/icon/src/icon.component.ts` | — | unported | baseline | — | — |
| SdImageEditor | `sd-image-editor` | `components/image-editor/src/image-editor.component.ts` | — | unported | baseline | — | — |
| SdImportExcel | `sd-import-excel` | `components/import-excel/src/import-excel.component.ts` | — | unported | baseline | — | — |
| SdInform | `sd-inform` | `components/inform/src/inform.component.ts` | `components/inform` | partial | compared `81176b46ae4ce4642163adc8b62b9a67483c4be8` | See module contract. Full Angular behavior remains under review. | `components/inform/src/inform.component.spec.tsx` |
| SdInlineText | `sd-inline-text` | `forms/inline-text/src/inline-text.component.ts` | `forms/inline-text` | verified | verified `81176b46ae4ce4642163adc8b62b9a67483c4be8` | The control uses a React snapshot and setter. Keyboard clear restores focus. Enter waits for composition to finish. | [1,200 state comparisons](../projects/sdcorejs-react/forms/inline-text/sd-inline-text.md) and `forms/inline-text/src/inline-text.component.spec.tsx` |
| SdInput | `sd-input` | `forms/input/src/input.component.ts` | `forms/input` | partial | compared `81176b46ae4ce4642163adc8b62b9a67483c4be8` | Controlled string model, React refs and render slots. Operator chip locks editing for NULL and NOT_NULL. | `forms/input/src/input-mask.spec.ts` |
| SdInputColor | `sd-input-color` | `forms/input-color/src/input-color.component.ts` | `forms/input-color` | partial | compared `81176b46ae4ce4642163adc8b62b9a67483c4be8` | See module contract. Full Angular behavior remains under review. | `forms/input-color/src/input-color.component.spec.tsx` |
| SdInputNumber | `sd-input-number` | `forms/input-number/src/input-number.component.ts` | `forms/input-number` | partial | compared `81176b46ae4ce4642163adc8b62b9a67483c4be8` | See module contract. Full Angular behavior remains under review. | `forms/input-number/src/input-number.component.spec.tsx` |
| SdJobProgress | `sd-job-progress` | `components/job-progress/src/job-progress.component.ts` | — | unported | baseline | — | — |
| SdKanban | `sd-kanban` | `components/kanban/src/kanban.component.ts` | — | unported | baseline | — | — |
| SdLabel | `sd-label` | `forms/label/src/label.component.ts` | `forms/label` | verified | verified `81176b46ae4ce4642163adc8b62b9a67483c4be8` | Focusable Ant Design info button for keyboard access. Icon shape follows the vendor. | [900 comparisons](../projects/sdcorejs-react/forms/label/sd-label.md), [unit tests](../projects/sdcorejs-react/forms/label/src/label.component.spec.tsx), [browser](../e2e/showcase.spec.ts) |
| SdLayoutComponent | `sd-layout` | `modules/layout/components/layout-main/layout-main.component.ts` | — | unported | baseline | — | — |
| SdLayoutContextSwitcher | `sd-layout-context-switcher` | `modules/layout/components/shared/context-switcher/context-switcher.component.ts` | — | unported | baseline | — | — |
| SdLayoutMenuTreeComponent | `sd-layout-menu-tree` | `modules/layout/components/shared/menu-tree/menu-tree.component.ts` | — | unported | baseline | — | — |
| SdLayoutUserMenuComponent | `sd-layout-user-menu` | `modules/layout/components/shared/user-menu/user-menu.component.ts` | — | unported | baseline | — | — |
| SdMapPanel | `sd-map-panel` | `components/map-panel/src/map-panel.component.ts` | — | unported | baseline | — | — |
| SdMiniEditor | `sd-mini-editor` | `components/mini-editor/src/mini-editor.component.ts` | — | unported | baseline | — | — |
| SdModal | `sd-modal` | `components/modal/src/modal.component.ts` | `components/modal` | partial | compared `81176b46ae4ce4642163adc8b62b9a67483c4be8` | See module contract. Full Angular behavior remains under review. | `components/modal/src/modal.component.spec.tsx` |
| SdModalResizable | `sd-window, sd-modal-resizable` | `components/window/src/window.component.ts` | — | unported | baseline | — | — |
| SdOperator | `sd-operator` | `components/operator/src/operator.component.ts` | `components/operator` | partial | compared `81176b46ae4ce4642163adc8b62b9a67483c4be8` | See module contract. Full Angular behavior remains under review. | `components/operator/src/operator.component.spec.tsx` |
| SdOrgChart | `sd-org-chart` | `components/org-chart/src/org-chart.component.ts` | — | unported | baseline | — | — |
| SdPageComponent | `sd-page, sd-page-detail, sd-page-form` | `modules/layout/components/page/page.component.ts` | — | unported | baseline | — | — |
| SdPageList | `sd-page-list` | `modules/layout/components/page-list/page-list.component.ts` | — | unported | baseline | — | — |
| SdPreviewImage | `sd-preview-image` | `components/preview/src/preview-image/preview-image.component.ts` | — | unported | baseline | — | — |
| SdPreviewPdf | `sd-preview-pdf` | `components/preview/src/preview-pdf/preview-pdf.component.ts` | — | unported | compared `4aa403a16790db3d544f3b005d49a7f01788a25b` | P07-031 covers the selectable text layer, toolbar and openInNewTab. Only the catalog entries are available. | [Catalog checks](../projects/sdcorejs-react/i18n/i18n.spec.tsx) |
| SdPreviewVideo | `sd-preview-video` | `components/preview/src/preview-video/preview-video.component.ts` | — | unported | baseline | — | — |
| SdPrintSheet | `sd-print-sheet` | `components/print-sheet/src/print-sheet.component.ts` | — | unported | baseline | — | — |
| SdQueryBar | `sd-query-bar` | `components/query-bar/src/query-bar.component.ts` | — | unported | baseline | — | — |
| SdQueryBuilder | `sd-query-builder` | `components/query-builder/src/query-builder.component.ts` | — | unported | baseline | — | — |
| SdQuickAction | `sd-quick-action` | `components/quick-action/src/quick-action.component.ts` | — | unported | baseline | — | — |
| SdRadio | `sd-radio` | `forms/radio/src/radio.component.ts` | `forms/radio` | partial | compared `81176b46ae4ce4642163adc8b62b9a67483c4be8` | See module contract. Full Angular behavior remains under review. | `forms/radio/src/radio.component.spec.tsx` |
| SdScanInput | `sd-scan-input` | `forms/scan-input/src/scan-input.component.ts` | `forms/scan-input` | partial | compared `81176b46ae4ce4642163adc8b62b9a67483c4be8` | React decoder context and a local text buffer. Hardware behavior is unverified. | [Models, 102 detector comparisons, camera and queue tests](../projects/sdcorejs-react/forms/scan-input/sd-scan-input.md) |
| SdScheduler | `sd-scheduler` | `components/scheduler/src/scheduler.component.ts` | — | unported | baseline | — | — |
| SdSection | `sd-section` | `components/section/src/section.component.ts` | — | unported | baseline | — | — |
| SdSectionItem | `sd-section-item` | `components/section/src/section-item/section-item.component.ts` | — | unported | baseline | — | — |
| SdSegmentedComponent | `sd-segmented` | `forms/segmented/src/segmented.component.ts` | `forms/segmented` | partial | compared `81176b46ae4ce4642163adc8b62b9a67483c4be8` | See module contract. Full Angular behavior remains under review. | `forms/segmented/src/segmented.component.spec.tsx` |
| SdSelect | `sd-select` | `forms/select/src/select.component.ts` | `forms/select` | partial | compared `4aa403a16790db3d544f3b005d49a7f01788a25b` | The virtual list and inline trigger use an SD adapter. Combined search, multiple-value summaries and footer projection differ from Material. | [Select tests](../projects/sdcorejs-react/forms/select/src/select.component.spec.tsx), [operator](../projects/sdcorejs-react/forms/select/src/select.operator.spec.tsx), [reads](../projects/sdcorejs-react/forms/select/src/search.spec.tsx) and [footer](../projects/sdcorejs-react/forms/select/src/select-footer-action.spec.tsx) and [retry](../projects/sdcorejs-react/forms/select/src/selection-retry.spec.tsx) and [virtual navigation](../projects/sdcorejs-react/forms/select/src/select.virtual.spec.tsx), [inline](../projects/sdcorejs-react/forms/select/src/selection-inline.spec.tsx) |
| SdSidebarMobileOverlay | `sd-sidebar-mobile-overlay` | `modules/layout/components/sidebar-mobile-v1/components/sidebar/sidebar.component.ts` | — | unported | baseline | — | — |
| SdSidebarMobileV1 | `sd-sidebar-mobile-v1` | `modules/layout/components/sidebar-mobile-v1/main.component.ts` | — | unported | baseline | — | — |
| SdSidebarMobileV2 | `sd-sidebar-mobile-v2` | `modules/layout/components/sidebar-mobile-v2/main.component.ts` | — | unported | baseline | — | — |
| SdSidebarMobileV3 | `sd-sidebar-mobile-v3` | `modules/layout/components/sidebar-mobile-v3/main.component.ts` | — | unported | baseline | — | — |
| SdSidebarMobileV4 | `sd-sidebar-mobile-v4` | `modules/layout/components/sidebar-mobile-v4/main.component.ts` | — | unported | baseline | — | — |
| SdSidebarV2 | `sd-sidebar-v2` | `modules/layout/components/sidebar-v2/main.component.ts` | — | unported | baseline | — | — |
| SdSidebarV3 | `sd-sidebar-v3` | `modules/layout/components/sidebar-v3/main.component.ts` | — | unported | baseline | — | — |
| SdSidebarV4 | `sd-sidebar-v4` | `modules/layout/components/sidebar-v4/main.component.ts` | — | unported | baseline | — | — |
| SdSideDrawer | `sd-side-drawer` | `components/side-drawer/src/side-drawer.component.ts` | `components/side-drawer` | partial | compared `81176b46ae4ce4642163adc8b62b9a67483c4be8` | See module contract. Full Angular behavior remains under review. | `components/side-drawer/src/side-drawer.component.spec.tsx` |
| SdSplitterComponent | `sd-splitter` | `components/splitter/src/splitter.component.ts` | — | unported | baseline | — | — |
| SdSplitterPanelComponent | `sd-splitter-panel` | `components/splitter/src/splitter-panel/splitter-panel.component.ts` | — | unported | baseline | — | — |
| SdStep | `sd-step` | `components/stepper/src/step.component.ts` | — | unported | baseline | — | — |
| SdStepper | `sd-stepper` | `components/stepper/src/stepper.component.ts` | — | unported | baseline | — | — |
| SdSwitch | `sd-switch` | `forms/switch/src/switch.component.ts` | `forms/switch` | partial | compared `81176b46ae4ce4642163adc8b62b9a67483c4be8` | See module contract. Full Angular behavior remains under review. | `forms/switch/src/switch.component.spec.tsx` |
| SdTab | `sd-tab` | `components/tab/src/tab.component.ts` | — | unported | baseline | — | — |
| SdTabGroup | `sd-tab-group` | `components/tab/src/tab-group.component.ts` | — | unported | baseline | — | — |
| SdTable | `sd-table` | `components/table/src/table.component.ts` | `components/table` | partial | compared `81176b46ae4ce4642163adc8b62b9a67483c4be8` | See module contract. Full Angular behavior remains under review. | `components/table/src/table-data.spec.ts` |
| SdTabRouterOutletComponent | `sd-tab-router-outlet` | `components/tab-router/src/components/tab-router-outlet/tab-router-outlet.component.ts` | — | unported | baseline | — | — |
| SdTextarea | `sd-textarea` | `forms/textarea/src/textarea.component.ts` | `forms/textarea` | partial | compared `81176b46ae4ce4642163adc8b62b9a67483c4be8` | See module contract. Full Angular behavior remains under review. | `forms/textarea/src/textarea.component.spec.tsx` |
| SdTime | `sd-time` | `forms/time/src/time.component.ts` | `forms/time` | partial | compared `81176b46ae4ce4642163adc8b62b9a67483c4be8` | See module contract. Full Angular behavior remains under review. | `forms/time/src/time-picker.adapter.spec.ts` |
| SdTimeline | `sd-timeline` | `components/timeline/src/timeline.component.ts` | — | unported | baseline | — | — |
| SdTimeRange | `sd-time-range` | `forms/time-range/src/time-range.component.ts` | `forms/time-range` | partial | compared `81176b46ae4ce4642163adc8b62b9a67483c4be8` | See module contract. Full Angular behavior remains under review. | `forms/time-range/src/time-range-value.spec.ts` |
| SdTree | `sd-tree` | `components/tree/src/tree.component.ts` | `components/tree` | partial | compared `81176b46ae4ce4642163adc8b62b9a67483c4be8` | See module contract. Full Angular behavior remains under review. | `components/tree/src/tree.component.spec.tsx` |
| SdTreeSelect | `sd-tree-select` | `forms/tree-select/src/tree-select.component.ts` | `forms/tree-select` | partial | compared `81176b46ae4ce4642163adc8b62b9a67483c4be8` | Typed renderNode replaces template injection. Changed owner keys dismiss old drafts. Further lazy and template checks remain. | `forms/tree-select/src/tree-select.component.spec.tsx` |
| SdUploadFile | `sd-upload-file` | `components/upload-file/src/upload-file.component.ts` | — | unported | baseline | — | — |
| SdView | `sd-view` | `components/view/src/view.component.ts` | — | unported | baseline | — | — |
| SdViewTabs | `sd-view-tabs` | `components/view-tabs/src/view-tabs.component.ts` | — | unported | baseline | — | — |
| SdWindow | `sd-window, sd-modal-resizable` | `components/window/src/window.component.ts` | — | unported | baseline | — | — |

## Service contracts

The [service matrix](../projects/sdcorejs-react/services/README.md) compares API, loading, persistence, cache and storage with Angular v19 at `81176b46ae4ce4642163adc8b62b9a67483c4be8`. The [manifest](parity/angular-baseline.json) records public types and exact test paths. These are partial ports. Fetch, registered handlers and scoped React providers replace framework injection. The [showcase](../showcase/src/services.tsx) demonstrates cancellation and retries against fixtures.
