import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';
import ts from 'typescript';
import { build } from 'vite';

const cwd = mkdtempSync(join(tmpdir(), 'sd-react-consumer-'));
const json = (file) => JSON.parse(readFileSync(file, 'utf8'));
const npm = (args, dir = cwd) =>
  execFileSync(process.execPath, [process.env.npm_execpath, ...args], { cwd: dir, encoding: 'utf8' });
const fixture = (name, content) => writeFileSync(join(cwd, name), content);
/** What a compiler of types, a server and a style sheet read before any code runs. */
function checkFiles(path, pkg, entries) {
  const installed = new Set([
    ...Object.keys(pkg.dependencies),
    ...Object.keys(pkg.peerDependencies).filter((name) => !pkg.peerDependenciesMeta?.[name]?.optional),
  ]);
  // Without the package there is nothing to do with these two.
  const own = { './modules/keycloak': 'keycloak-js', './components/editor-engine': '@tiptap' };
  const read = (file) => readFileSync(file, 'utf8');
  for (const [key, entry] of entries) {
    if (!entry.types) continue;
    const files = new Set([join(path, entry.types)]);
    for (const file of files)
      for (const { fileName: name } of ts.preProcessFile(read(file)).importedFiles) {
        if (name.startsWith('.')) files.add(join(file, '..', name.replace(/\.js$/, '.d.ts')));
        else {
          const known = name.split('/', name.startsWith('@') ? 2 : 1).join('/');
          assert(
            installed.has(known) || (own[key] && known.startsWith(own[key])),
            `The types of ${key} need ${known}, which is optional: ${file}`,
          );
        }
      }
  }
  // A server component of React may import every file with a hook or a component.
  const button = read(join(path, pkg.exports['./components/button'].default));
  assert(button.startsWith("'use client';"), 'No directive for client components');
  assert(!read(join(path, pkg.exports['./utilities/theme'].default)).startsWith("'use client'"));
  const css = read(join(path, pkg.exports['./assets/css/sd-core.css']));
  assert(css.startsWith('.sd-core{'), 'A byte order mark hides the tokens of the first rule');
}
try {
  const [pack] = JSON.parse(
    npm(['pack', '-w', '@sdcorejs/react', '--pack-destination', cwd, '--json'], process.cwd()),
  );
  assert(
    pack.files.every(
      (f) => /^(dist\/|package\.json|LICENSE|README\.md)/.test(f.path) && !f.path.includes('.spec.'),
    ),
  );
  const deps = json('package.json').devDependencies;
  if (process.argv.includes('--react-floor')) {
    deps.react = deps['react-dom'] = '19.0.0';
    deps['@types/react'] = deps['@types/react-dom'] = '19.0.0';
  }
  fixture(
    'package.json',
    JSON.stringify({
      name: 'sd-react-probe',
      private: true,
      type: 'module',
      dependencies: Object.fromEntries(
        ['react', 'react-dom', 'antd', '@types/react', '@types/react-dom'].map((k) => [k, deps[k]]),
      ),
    }),
  );
  npm(['install', '--no-audit', '--no-fund', '--ignore-scripts', '--prefer-offline', './' + pack.filename]);
  const path = join(cwd, 'node_modules/@sdcorejs/react');
  const pkg = json(join(path, 'package.json'));
  const entries = Object.entries(pkg.exports);
  for (const [key, entry] of entries) {
    for (const file of typeof entry === 'string' ? [entry] : Object.values(entry))
      assert(existsSync(join(path, file)), key + ' ' + file);
  }
  checkFiles(path, pkg, entries);
  assert(!Object.keys(json(join(cwd, 'package-lock.json')).packages).some((k) => k.includes('@angular/')));
  fixture(
    'consumer.tsx',
    `import { SdCoreProvider, type ISdCoreConfiguration, useSdI18n } from '@sdcorejs/react'
 import { SdButton } from '@sdcorejs/react/components/button'
 import { SD_TEMPORAL_VALUE_TRANSFORMS, sdLocalStartOfDay, sdIsTemporalValueTransform, sdSerializeTemporalValue, sdParseTransformedTemporal, type SdTemporalValueTransform } from '@sdcorejs/react/forms/models'
 export function writeDay(day:string,format:unknown):string|null{
   const parsed=sdParseTransformedTemporal(day)
   if(!parsed||!sdIsTemporalValueTransform(format))return null
   const choices:readonly SdTemporalValueTransform[]=SD_TEMPORAL_VALUE_TRANSFORMS
   return choices.includes(format)?sdSerializeTemporalValue(sdLocalStartOfDay(parsed),format):null
 }
 // @ts-expect-error day-only text is not a serialization strategy
 export const invalidStrategy:SdTemporalValueTransform='yyyy/MM/dd'
 import { sdViewedTransform, sdViewedInline, sdFormControlState, SdInlineErrorValidator, HandleSdCustomValidator, type SdViewedInlineApi, type SdFormControl, type SdFormControlSnapshot, type SdSearch, type SdSearchReq, type SdSelectionData, type ISdFormConfiguration } from '@sdcorejs/react/forms/models'
 import type { SdSearch as SelectSearch, SdSearchReq as SelectReq, SdSelectionData as SelectData } from '@sdcorejs/react/forms/select'
 export const layout:ISdFormConfiguration={appearance:'fill'}
 // @ts-expect-error use the SD appearance names
 export const invalidLayout:ISdFormConfiguration={appearance:'outlined'}
 export const view:SdViewedInlineApi=sdViewedInline(sdViewedTransform('inline'),()=>{},false)
 export function snapshot(field:SdFormControl<number>):SdFormControlSnapshot<number|null>{return sdFormControlState(field)}
 export const rejected=SdInlineErrorValidator({value:0})
 export const checkCity=HandleSdCustomValidator<number>(id=>id===null?'Missing':'')({value:0})
 export const cityReq:SdSearchReq<number>={type:'VALUE',value:[0,1]}
 export const offer:SelectReq<number>=cityReq
 // @ts-expect-error number lookups require numeric keys
 export const wrongCity:SdSearchReq<number>={type:'VALUE',value:'1'}
 export const cities:SdSearch<CityRow>=async req=>req.type==='VALUE'?[{id:0,name:'Home'}]:[]
 export const byCity:SelectSearch<CityRow>=cities
 export function readCity(data:SelectData<CityRow>):SdSelectionData<CityRow>{return data}
 import { SdAutocomplete, type SdAutocompleteRef } from '@sdcorejs/react/forms/autocomplete'
 import { SdRadio, type SdRadioRef, type SdRadioValue } from '@sdcorejs/react/forms/radio'
 type RadioRow={id:number|boolean;title:string}
 export const flag:SdRadioValue=false
 export const NotificationGroup = <SdRadio<RadioRow> model={flag} items={[{id:false,title:'Off'},{id:0,title:'Immediate'}]} display="column" valueField="id" displayField="title" disabled="false" required="" viewed="inline" onSelection={({item})=>item?.title.trim()}/>
 export function fieldIdentity(r:SdRadioRef<RadioRow>){return [r.id,r.labelId,r.errorId,r.autoId,r.visibleError,r.isViewed,r.viewedText,r.normalizedItems.length]}
 // @ts-expect-error a radio option requires a display field
 export const BadRadio = <SdRadio items={[]} valueField="key"/>
 import { SdCheckbox, type SdCheckboxRef } from '@sdcorejs/react/forms/checkbox'
 export const confirm = <SdCheckbox disabled="" viewed="inline" color="success" size="lg" model={false}
   ref={(field: SdCheckboxRef | null) => { field?.id.trim(); field?.autoId?.trim(); field?.formControl.markAsTouched() }}/>
 // @ts-expect-error only shared SD sizes are accepted
 export const checkboxSize = <SdCheckbox size="xs" />
 // @ts-expect-error checkbox validation uses inlineError
 export const requiredCheckbox = <SdCheckbox required />
 import { SdSwitch } from '@sdcorejs/react/forms/switch'
 export const Choices = ({set,pick}:{set:(on:boolean)=>void,pick:(value:SdRadioValue)=>void}) => <>
  <SdCheckbox onModelChange={set} onSdChange={set} />
  <SdSwitch onModelChange={set} onSdChange={set} />
  <SdRadio items={[{id:1,title:'One'}]} valueField="id" displayField="title" onSdChange={pick} />
 </>
 type CityRow = { id: number, name: string }
 export const Lookup = () => <SdAutocomplete<CityRow> model={0} items={[{id:0,name:'Đà Nẵng'}]}
   valueField="id" displayField="name" onSelection={event=>event.selectedItem?.name.trim()}
   ref={(field: SdAutocompleteRef<CityRow>|null)=>{field?.selected?.id.toFixed()}} />
 // @ts-expect-error an autocomplete commits one key at a time
 export const multiLookup = <SdAutocomplete model={[0]} />
 import { SdInputNumber, type SdInputNumberRef } from '@sdcorejs/react/forms/input-number'
 export const AmountFilter = <SdInputNumber label="Amount" model={0} operator="EQUAL" operators={['EQUAL','GREATER_THAN','NULL']} onOperatorChange={op=>op?.toLowerCase()} onModelChange={v=>v?.toFixed()} required="" readonly="false" clearable="true" disabled={null} blurOnEnter="false" hideInlineError="false" />
 export function clearAmount(ref:SdInputNumberRef,e:Event){ref.clear(e)}
 export function readAmount(ref:SdInputNumberRef,text:string){
   const states:boolean[]=[ref.isFocused,ref.isViewed,ref.isInline]
   return {id:ref.id.trim(),autoId:ref.autoId?.trim(),states,valid:new RegExp('^'+ref.regexPattern).test(text)}
 }
 export const AmountView = <SdInputNumber viewed label="Cost" model={0} renderLabel={label=><strong>{label}</strong>} renderView={(value,display)=><span>{value?.toFixed()}{display}</span>} />
 // @ts-expect-error use an SD operator value
 export const InvalidAmountFilter = <SdInputNumber operator="GT" />
 import { SdInputColor, type SdInputColorRef, SD_INPUT_COLOR_HEX_PATTERN } from '@sdcorejs/react/forms/input-color'
 import { SdInput, SD_INPUT_MASKS, sdResolveInputMask, sdCreateInputMask, type SdInputMask, type SdInputMaskPreset, type SdInputMaskAdapter, type SdInputMaskInputMode, type SdInputMaskStatus, type SdInputMaskToken, type SdCreateInputMaskOptions, type SdInputMaskResult } from '@sdcorejs/react/forms/input'
 const preset: SdInputMaskPreset = 'VN_PHONE'
 const token: SdInputMaskToken = { pattern:/[A-Z]/i, transform:c=>c.toUpperCase() }
 const inputMode: SdInputMaskInputMode = 'text'
 const options: SdCreateInputMaskOptions = {tokens:{L:token},inputMode}
 const factory: SdInputMaskAdapter = sdCreateInputMask('LL-##',options)
 const business: SdInputMask = factory
 const result: SdInputMaskResult = (sdResolveInputMask(business) ?? SD_INPUT_MASKS[preset]).parse('AB-12', 1, null)
 export const status: SdInputMaskStatus = result.status
 export const AttributeInput = <SdInput label="Name" disabled="false" required="" readonly={null} clearable="true" hideInlineError="false" blurOnEnter="" minlength="02" maxlength={null} ref={field=>{field?.id.toUpperCase();field?.autoId?.toLowerCase();if(field?.isFocused) field.clear(new Event("click"))}} />
 export const hexPattern: '^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$' = SD_INPUT_COLOR_HEX_PATTERN
 export function clearAccent(ref:SdInputColorRef,event:Event) {
    if(ref.isInline && !ref.isViewed && ref.hexPattern === hexPattern) ref.clear(event)
 }
 // @ts-expect-error numeric colors are outside the HEX text model
 export const InvalidColor = <SdInputColor model={123} />
 export const ColorInput = <SdInputColor model="#abc" disabled="false" required="" readonly="false" clearable="" />
 // @ts-expect-error an arbitrary string is not a supported flag
 export const invalidFlag = <SdInput required="no" />
 export const Business = () => <SdInput mask={business} model={result.raw} />
 // @ts-expect-error a pattern string is not a preset identifier
 export const badMask = <SdInput mask="LL-##" />
 // @ts-expect-error consumer must treat caret offsets as read-only
 result.selectionEnd=3
 // @ts-expect-error a mask cannot return an arbitrary status
 export const badStatus: SdInputMaskStatus = 'ready'
 import { SdInlineText, type SdInlineTextControl, type SdInlineTextRef, type SdInlineTextState, type SdInlineTextChrome } from '@sdcorejs/react/forms/inline-text'
 const chrome: SdInlineTextChrome = 'seamless'
 const state: SdInlineTextState = 'pending'
 const textControl: SdInlineTextControl = {value:'Example', setValue(text){text.trim()}}
 export const Inline = () => <SdInlineText state={state} chrome={chrome} control={textControl} onSdKeydown={event=>event.key} ref={(element: SdInlineTextRef|null)=>element?.focus()} />
 // @ts-expect-error state is a closed union
 export const wrongState = <SdInlineText state="hidden" />
 // @ts-expect-error clear yields empty string
 export const wrongValue = <SdInlineText value={null} />
 import { SdLabel, type SdLabelProps } from '@sdcorejs/react/forms/label'
 const labelProps = { for:'work', required:'', label:'Work', labelId:'tag', description:'Email', helperText:'Company account' } satisfies SdLabelProps
 export const Label = () => <><SdLabel {...labelProps} /><input id="work" required /></>
 // @ts-expect-error labels have no model binding
 export const invalidLabel = <SdLabel model="hello" />
 import { SdDatetime, type SdDatetimeModelValue } from '@sdcorejs/react/forms/datetime'
 const instant: SdDatetimeModelValue = '2026/08/15 09:30:45'
 export const CompactTime = () => <SdDatetime viewed="inline" disabled="false" showSeconds="" renderLabel={label=>label} renderView={(_,text)=>text} ref={r=>{if(r?.isOpen)r.close()}}/>
 export const DateAndTime = () => <SdDatetime model={instant} showSeconds transform="UTCString" onModelChange={v=>v?.trim()} />
 // @ts-expect-error Datetime only accepts defined wire encodings
 export const badTransform = <SdDatetime transform="milliseconds" />
 import {SdSearchField, type SdSearchFieldSize} from '@sdcorejs/react/forms/search-field'
 const searchSize:SdSearchFieldSize='xs'
 export const Search=<SdSearchField model="HQ" ariaLabel="Find" size={searchSize} clearable onCleared={()=>undefined} onModelChange={next=>next.toLowerCase()}/>
 // @ts-expect-error unsupported search height
 export const invalidSearch=<SdSearchField model="HQ" ariaLabel="Find" size="lg"/>
 import {SdChipCalendar, type SdChipCalendarModel, type SdChipCalendarRemovable} from '@sdcorejs/react/forms/chip-calendar'
 const sessions:SdChipCalendarModel = [new Date(0), 0, '2026/03/07']
 const canRemove: SdChipCalendarRemovable = day=>day!=='2026/03/07'
 export const DayPreview = <SdChipCalendar autoId="days" renderPreview={days=>days.join(', ')} ref={r=>{r?.sortedDays.map(String);r?.visibleDays.filter(r.isRemovable); r?.dateClass(new Date()); r?.close(true)}}/>
 export const Schedule = <SdChipCalendar model={sessions} removable={canRemove} startAt="TODAY" onSdChange={v=>v.map(s=>s.toUpperCase())} />
 // @ts-expect-error values are calendar dates, timestamps or date strings
 export const badCalendar = <SdChipCalendar model={[true]}/>
 import {SdChip, type SdChipValue} from '@sdcorejs/react/forms/chip'
 const tags: SdChipValue[] = [0,'a']
 export const Imported = <SdChip autoId="codes" model={[0,0,'A']} chipTransform={null} separators={null}/>
 export const NullableTags = <SdChip model={null} size={null} disabled="false" addable="" minCount={null} maxCount={null} clearable="" label={null} removable={null} required="false" ref={r=>{r?.chips.map(String);r?.inputId.toString()}}/>
 // @ts-expect-error property values must be valid boolean attributes
 export const InvalidFlag = <SdChip required="no"/>
 export const PreviewTags = <SdChip model={tags} renderPreview={rows => rows.join(', ')} renderLabel={label => label?.toUpperCase()} />
 export const StableTags = () => <SdChip model={tags} removable={v => v !== 0} onModelChange={v => v.map(String)}/>
 // @ts-expect-error chip lists exclude object values
 export const badChip = <SdChip model={[{id:1}]} />
 import {SdSelect,SdSelectFooterAction,type SdSelectFooterActionWhen} from '@sdcorejs/react/forms/select'
 const visible:SdSelectFooterActionWhen<{code:number}>=async ctx=>ctx.filteredItems.some(row=>row.code===0)
 export const registeredDestinations = <SdSelect multiple model={0} validator={async value => Array.isArray(value) && value.length ? '' : 'Missing'} ref={field => {field?.formControl.reValidate()}} />
 // @ts-expect-error validators return a message, including for async verdicts
 export const invalidVerdict = <SdAutocomplete validator={async () => true} />
 export const More = <SdSelect items={[{code:0}]} valueField="code" renderFooter={ctx=><SdSelectFooterAction when={visible} context={ctx}>{state=>state.selectedItems[0]?.code}</SdSelectFooterAction>}/>
 // @ts-expect-error footer predicates return boolean or Promise<boolean>
 export const badAction = <SdSelectFooterAction context={{searchText:'x',filteredItems:[],selectedItems:[]}} when={async()=>1}>Invalid</SdSelectFooterAction>
 export const Virtual = <SdSelect items={[{code:0,text:'Local'}]} virtualScroll itemSize={40} model={[0]} multiple valueField="code" displayField="text" renderItem={row=>row.text.toUpperCase()} />
 // @ts-expect-error virtual row size is a number of pixels
 export const badSize = <SdSelect itemSize="40px" />
 export const Region = <SdSelect items={[{code:0,text:'Local'}]} valueField="code" displayField="text" model={0} operators={['EQUAL','NULL']} operator="EQUAL" onOperatorChange={next=>next?.toLowerCase()}/>
 // @ts-expect-error operator names must come from the shared vocabulary
 export const badOperator = <SdSelect operator="NOT_A_CONDITION" />
 import {SdTreeSelect, normalizeTreeSelectKeys, type SdTreeSelectModel, type SdTreeSelectTemplateContext} from '@sdcorejs/react/forms/tree-select'
 type Team = {code:number, meta:{label:string}}
 const groups: SdTreeSelectModel<number> = [0]
 const renderTeam = (ctx:SdTreeSelectTemplateContext<Team>) => ctx.item.meta.label
 export const TeamSelect = () => <SdTreeSelect<Team,number> multiple items={[{id:'a',label:'A',data:{code:0,meta:{label:'A'}}}]} model={groups} valueField="code" displayField="meta.label" renderNode={renderTeam} onModelChange={v=>normalizeTreeSelectKeys(v,true)}/>
 // @ts-expect-error key type must match the model
 export const badTeam = <SdTreeSelect<Team,number> model="not-a-number" />
 // @ts-expect-error a missing nested path is not a field
 export const badField = <SdTreeSelect<Team,number> displayField="meta.missing"/>
 import { SdDateRange, type SdDateRangeValue, type SdDateRangeRef } from '@sdcorejs/react/forms/date-range'
 export const InlinePeriod = () => <SdDateRange viewed="inline" model={{from:'2026/03/07'}} renderView={(value,text)=>value?.to ? text : 'Open range'} />
 const period: SdDateRangeValue = {from:'2026/03/07',to:'2026/03/09'}
 export const Period = () => <SdDateRange model={period} operators={['BETWEEN','NULL']} operator="BETWEEN" onOperatorChange={op=>op?.toLowerCase()} onModelChange={v=>v.from?.trim()} ref={(r:SdDateRangeRef|null)=>{r?.formControl.value?.to?.getFullYear();if (r?.isOpen) r.close(true)}} onSdChange={v=>v?.to?.trim()} />
 // @ts-expect-error Date range model endpoints must be strings or null
 export const badPeriod = <SdDateRange model={{from:new Date()}} />
 import { SdDate, type SdDateModelValue } from '@sdcorejs/react/forms/date'
 const day: SdDateModelValue = '2026/08/15'
 export const ConditionDay = <SdDate operator="EQUAL" operators={['EQUAL','NULL']} viewed="inline" model={day} onOperatorChange={op=>op?.toUpperCase()} />
 export const InlineDay = <SdDate label="Lunch" viewed="inline" model={day} renderLabel={v=>v?.toUpperCase()} renderView={(_,text)=><strong>{text}</strong>} />
 export const DateOnly = () => <SdDate ref={r=>{if(r?.isOpen){r.panelId.toUpperCase();r.close(true)}}} model={day} onModelChange={v=>v?.trim()} dateFilter={d=>d.getDay()!==0} transform="ISOString" />
 // @ts-expect-error A date-only model cannot be boolean
 export const badDate = <SdDate model={false} />
 import { SdTime, type SdTimeModelValue, SdDateTimePickerAdapter, type SdTimePickerAdapter, type SdTimeConstraints, type SdTimeValidationError, type SdTimeParts, sdParseTime, sdNormalizeTime, sdTimeToMinutes, sdValidateTime } from '@sdcorejs/react/forms/time'
 import { SdTimeRange, sdNormalizeTimeRange, sdValidateTimeRange, type SdTimeRangeConstraints, type SdTimeRangeModelValue, type SdTimeRangeValue, type SdTimeRangeValidationError } from '@sdcorejs/react/forms/time-range'
 import { sdIsEmpty } from '@sdcorejs/react/utilities/data-state'
 import { SdTable, SdConvertToPagingReq, type SdTableOption, type SdTableRef } from '@sdcorejs/react/components/table'
 import { SdQueryBar, type SdQuery, type SdQueryField } from '@sdcorejs/react/components/query-bar'
 import { SdQueryBuilder, filterToTokens, filterToTree, treeToFilter, type SdQueryBuilderField } from '@sdcorejs/react/components/query-builder'
 import { SdTree } from '@sdcorejs/react/components/tree'
 import { SdEntityPicker, normalizePickerKeys, type SdEntityPickerDataProvider, type SdEntityPickerModel, type SdEntityPickerRef } from '@sdcorejs/react/forms/entity-picker'
 import { SdIcon } from '@sdcorejs/react/modules/icon'
 import { SdPermission, SdPermissionProvider, type ISdPermissionConfiguration } from '@sdcorejs/react/modules/permission'
 import { SdAuthGuard, SdAuthProvider, useSdAuth, type ISdAuthConfiguration } from '@sdcorejs/react/modules/auth'
 import { SdKeycloakInterceptor, SdKeycloakProvider, SdKeycloakService, type ISdKeycloakConfiguration } from '@sdcorejs/react/modules/keycloak'
 import { SdViewTabs, sdLocalViewStore, type SdViewTab, type SdViewTabsRef } from '@sdcorejs/react/components/view-tabs'
 import { SdAutoidInspector } from '@sdcorejs/react/components/autoid-inspector'
 import { SdTabRouterOutlet, SdTabRouterService, useSdTab, type SdTabNavigateOptions } from '@sdcorejs/react/components/tab-router'
 import { SdNavigationProvider } from '@sdcorejs/react/core'
 import { SdLayout, SdLayoutProvider, SdLayoutService, SdPageForm, SdPageList, SdPageListMain, filterLayoutMenus, useSdLayout, useSdPageList, type ISdLayoutConfiguration, type SdLayoutMenu } from '@sdcorejs/react/modules/layout'
 import { SdCodeEditor, type CodeLanguage } from '@sdcorejs/react/components/code-editor'
 import { SD_API_CONTRACT_CONFIGURATION, SdApiContractBuilder, sdApiContractSearchSample, serializeSdApiContract, validateSdApiContract, type SdApiContract, type SdApiContractConfiguration } from '@sdcorejs/react/components/api-contract-builder'
 import { SD_FORM_GENERIC_CONFIGURATION, SdFormBuilder, SdFormRender, useSdFormRenderService, type SdFormGenericConfig, type SdFormGenericSchema, type SdFormRenderRef } from '@sdcorejs/react/components/form-generic'
 import { SdGenericProvider, SdGenericRoutes, sdGenericUrl, validateSdGenericSchema, type SdGenericAdapter, type SdGenericEntityConfiguration, type SdGenericSchema } from '@sdcorejs/react/modules/generic'
 import { SdTimeline, type SdTimelineItem, type SdTimelineOption, type SdTimelineRef } from '@sdcorejs/react/components/timeline'
 import { SdOrgChart, type SdOrgChartItem } from '@sdcorejs/react/components/org-chart'
 import { SD_MAP_PANEL_ADAPTER, SdMapPanel, type SdMapPanelAdapter, type SdMapPanelItem } from '@sdcorejs/react/components/map-panel'
 import { SD_CALENDAR_CONFIGURATION, SdCalendar, type SdCalendarRef, type SdCalendarOption } from '@sdcorejs/react/components/calendar'
 import { SdScheduler, type SdSchedulerEvent, type SdSchedulerOption, type SdSchedulerResource } from '@sdcorejs/react/components/scheduler'
 import { SdDispatchBoard, type SdDispatchBoardRef, type SdDispatchOption } from '@sdcorejs/react/components/dispatch-board'
 import { SdKanban, type SdKanbanRef, type SdKanbanOption } from '@sdcorejs/react/components/kanban'
 import { SdAuditDiff, sdBuildAuditDiff, type SdAuditDiffOptions } from '@sdcorejs/react/components/audit-diff'
 import { SdImportExcel, type SdImportExcelOption, type SdImportExcelRef } from '@sdcorejs/react/components/import-excel'
 import { SdUploadFile, SdUploadFileProvider, type ISdUploadFileConfiguration, type SdUploadFileRef } from '@sdcorejs/react/components/upload-file'
 import { SD_PREVIEW_PDF_CONFIGURATION, SdPreviewImage, SdPreviewPdf, SdPreviewVideo, type PdfSource, type SdPreviewPdfRef } from '@sdcorejs/react/components/preview'
 import { SdFileExplorer, type SdFileExplorerOption, type SdFileExplorerRef } from '@sdcorejs/react/components/file-explorer'
 type Doc = {locked:boolean}
 const docs: SdFileExplorerOption<Doc> = {list:async({parentId,signal})=>{signal.throwIfAborted();return [{id:'a',parentId,name:'a.pdf',kind:'file',data:{locked:true}}]},fileCommands:[{title:'Lock',disabled:item=>!!item.data?.locked,onClick:item=>{item.name.trim()}}]}
 export const Docs = () => <SdFileExplorer ref={(r:SdFileExplorerRef<Doc>|null)=>{r?.transfers.length}} option={docs} columns={[{id:'l',title:'Lock',render:({data})=>data?.locked?'Yes':'No'}]} onOpen={({item,path})=>{path.concat(item)}} />
 // @ts-expect-error an action either runs or opens a menu
 export const badDocs: SdFileExplorerOption = {list:()=>[],fileCommands:[{title:'x',onClick:()=>{},children:[]}]}
 type Person = {id:number, team:{name:string}}
 const people: SdEntityPickerDataProvider<Person,number> = {load:async({query,signal})=>{signal.throwIfAborted();return {items:[{id:query.filters.length,team:{name:''}}],total:1}},hydrate:keys=>keys.map(id=>({id,team:{name:''}}))}
 const chosen: SdEntityPickerModel<number> = [1]
 export const Owner = () => <SdEntityPicker<Person,number> ref={(r:SdEntityPickerRef<Person,number>|null)=>{r?.open()}} multiple provider={people} model={chosen} valueField="id" displayField="team.name" columns={[{type:'string',field:'team.name',title:'Team'}]} onModelChange={v=>normalizePickerKeys(v,true).map(k=>k.toFixed())} />
 // @ts-expect-error a missing nested path is not a field of the entity
 export const badOwner = <SdEntityPicker<Person,number> displayField="team.code" />
 const audit: SdAuditDiffOptions = {fields:[{path:'a',label:'A'}]}
 const openTabs = new SdTabRouterService()
 const Detail = () => {const tab = useSdTab({name:'DH-1042',dirty:false,beforeClose:async()=>true});return <button onClick={()=>void tab?.close()}>{tab?.active?'Open':'Hidden'}</button>}
 const move = (url:string,{replace,state}:SdTabNavigateOptions) => {url.concat(String(replace),String(state))}
 export const Pages = () => <SdTabRouterOutlet url="/orders/1042" navigationKey="1" onNavigate={move} info={{name:'Order'}} service={openTabs} syncBrowserTitle><Detail/></SdTabRouterOutlet>
 // @ts-expect-error the outlet has to know how to navigate
 export const badPages = <SdTabRouterOutlet url="/" />
 const frame: ISdLayoutConfiguration = {homeUrl:'/',sidebar:{version:4,defaultTitle:'Shop',density:'comfortable',context:{items:[{id:'a',title:'A'}]}},userInfo:async()=>({fullName:'An'}),signout:()=>{}}
 const menus: SdLayoutMenu[] = [{id:'sales',title:'Sales',icon:'store',children:[{id:'orders',title:'Orders',path:'/orders',permission:'ORDER_VIEW',badge:{value:3}}]}]
 export const shell = new SdLayoutService(frame)
 export const seen = filterLayoutMenus(menus,code=>code==='ORDER_VIEW').length
 const Small = () => <>{useSdPageList()?.compact?'S':'M'}{useSdLayout().homeUrl}</>
 export const Shell = () => <SdNavigationProvider url="/orders" onNavigate={(url,{replace,state})=>{url.concat(String(replace),String(state))}} createHref={url=>'/shop'+url}><SdLayoutProvider service={shell}><SdLayout menus={menus}><SdPageList title="Orders" detail="drawer" child={<SdPageForm title="Order" backLink="/orders" toc/>}><Small/><SdPageListMain>rows</SdPageListMain></SdPageList></SdLayout></SdLayoutProvider></SdNavigationProvider>
 // @ts-expect-error a page of the menu says who may see it
 export const badMenu: SdLayoutMenu = {id:'orders',title:'Orders',path:'/orders'}
 // @ts-expect-error version 2 has no density
 export const badSidebar: ISdLayoutConfiguration = {...frame,sidebar:{version:2,density:'compact'}}
 type Order = {status:string}
 const codes: ISdPermissionConfiguration = {loadPermissions:async()=>['ORDER_VIEW'],onForbidden:()=>{}}
 const login: ISdAuthConfiguration = {action:{signout:()=>{}},guard:{auth:url=>url.length>0,authInfo:()=>({username:'an'})}}
 const sso = new SdKeycloakService()
 const realm: ISdKeycloakConfiguration = {loadTenantConfig:async()=>({url:'https://sso.example.com',realm:'shop',clientId:'portal',secureRoutes:['/api']})}
 export const tokens: SdServicesConfiguration = {interceptors:[()=>new SdKeycloakInterceptor(sso)]}
 const Who = () => <>{useSdAuth().authInfo?.username?.trim()}</>
 const saved = sdLocalViewStore<Order>()
 const orders: SdViewTab<Order>[] = [{id:'new',label:'New',scope:'system',query:{filters:[{field:'status',operator:'EQUAL',data:'new'}]} as unknown as SdViewTab<Order>['query']}]
 export const Orders = () => <SdKeycloakProvider service={sso} configuration={realm} loading="…"><SdAuthProvider configuration={login}><SdPermissionProvider configuration={codes}><SdAuthGuard fallback="Sign in"><SdPermission permission={['ORDER_VIEW']} fallback="No"><Who/><SdIcon name="plus" size="lg" ariaLabel="Add"/><SdViewTabs<Order> ref={(r:SdViewTabsRef|null)=>{r?.refreshCounts()}} ariaLabel="Orders" storeKey="orders" store={saved} views={orders} count={async(view,signal)=>{signal.throwIfAborted();return view.label.length}} onSdChange={view=>view.query}/><SdAutoidInspector disabled/></SdPermission></SdAuthGuard></SdPermissionProvider></SdAuthProvider></SdKeycloakProvider>
 // @ts-expect-error a source of permissions has to load them
 export const badCodes: ISdPermissionConfiguration = {onForbidden:()=>{}}
 const css: CodeLanguage = 'css'
 export const Code = () => <SdCodeEditor language={css} model="a {}" viewed onModelChange={value=>{String(value)}} />
 const formSchema: SdFormGenericSchema = {navigation:{type:'steps',linear:true},pages:[{id:'p',elements:[{id:'a',key:'a',type:'textfield',subtype:'email',label:'A',layout:{span:{desktop:6}}},{id:'g',type:'group',label:'G',elements:[{id:'b',type:'button',label:'B',action:'submit'}]}]}]}
 const formParts: SdFormGenericConfig = {catalogs:[{id:'c',label:'C',load:async({region})=>[{value:String(region),label:'x'}]}],validators:[{id:'v',label:'V',validate:value=>value['a']?null:'no'}]}
 export const FormOfSchema = () => <SD_FORM_GENERIC_CONFIGURATION value={formParts}><SdFormRender ref={(r:SdFormRenderRef|null)=>{void r?.submit().then(({valid})=>valid)}} schema={formSchema} value={{a:'x'}} onValueChange={value=>{Object.keys(value)}} onAction={({action,messages})=>{action.concat(messages?.error[0]??'')}} /><SdFormBuilder schema={formSchema} onSchemaChange={next=>next.pages.length} /></SD_FORM_GENERIC_CONFIGURATION>
 export const useFormTexts = () => useSdFormRenderService().viewEntities(formSchema,[{a:1}])
 // @ts-expect-error a button of a form submits, resets or has a name of its own
 export const badForm: SdFormGenericSchema = {pages:[{id:'p',elements:[{id:'b',type:'button',label:'B',action:'send'}]}]}
 const orderSchema: SdGenericSchema = {version:1,module:'tms',entity:'order',general:{label:'Order',properties:[{key:'code',label:'Code',dataType:'string',format:'email',validation:{required:true}},{key:'customer',label:'Customer',dataType:'relation',relation:{entity:'customer',displayField:'name'}}]},list:{columns:[{key:'code',width:120}],pageSize:20}}
 const tms: SdGenericAdapter = {module:'tms',schema:async()=>orderSchema,query:async(entity,{pageNumber})=>({items:[{entity,pageNumber}],total:1}),detail:async(_,id)=>({id}),create:async(_,data)=>data,update:async(_,id,data)=>({id,...data}),delete:async()=>{},display:({schema,action})=>schema.general.properties.length>5&&action!=='detail'?'page':'side-drawer'}
 const generic = {adapters:[tms]}
 const entities: SdGenericEntityConfiguration[] = [{module:'tms',entity:'order',hooks:{beforeSave:({data,action})=>({...data,action})},rowCommands:[{id:'a',label:'A',visible:({row})=>row?.['code']==='x',run:({reload})=>reload()}],hiddenDefaults:['import']}]
 export const GenericScreens = () => <SdGenericProvider configuration={generic} entities={entities}><SdGenericRoutes basePath="/tms" forbidden={<b>no</b>} /><a href={sdGenericUrl({module:'tms',entity:'order',action:'create'},'/tms')}>new</a></SdGenericProvider>
 export const genericProblems = validateSdGenericSchema(orderSchema,orderSchema).map(({severity,path})=>severity+path)
 // @ts-expect-error a property needs a known type
 export const badProperty: SdGenericSchema = {version:1,module:'m',entity:'e',general:{label:'x',properties:[{key:'a',label:'A',dataType:'color'}]}}
 const apiVariables: SdApiContractConfiguration = {env:{token:{type:'string',sensitive:true}}}
 const apiContract: SdApiContract = sdApiContractSearchSample()
 export const problems = validateSdApiContract(apiContract,apiVariables).map(({severity,path})=>severity+path)
 export const contractText: string = serializeSdApiContract(apiContract)
 export const Contract = () => <SD_API_CONTRACT_CONFIGURATION value={apiVariables}><SdApiContractBuilder model={apiContract} onModelChange={next=>next.req.url.trim()} onValidChange={valid=>{if(valid)return}} /></SD_API_CONTRACT_CONFIGURATION>
 // @ts-expect-error a variable has a type of a single value
 export const badVariables: SdApiContractConfiguration = {env:{token:{type:'object'}}}
 const entries: SdTimelineItem[] = [{id:'1',at:'2026-11-08T03:20:00Z',actor:{name:'An'},content:{layout:'change',data:{title:'edited',changes:[{label:'L',from:null,to:{badge:{title:'x'}}}]}}}]
 const entryPages: SdTimelineOption = {loadMore:'auto',dataSource:{onLoad:async({cursor,signal})=>{signal.throwIfAborted();return {items:entries,nextCursor:cursor}}}}
 export const History = () => <><SdTimeline items={entries} size="sm" /><SdTimeline ref={(r:SdTimelineRef|null)=>{r?.reload()}} option={entryPages} renderActions={({id})=><b>{id}</b>} /></>
 import { SdPatternProvider, SdPatternRoutes, type SdPatternConfiguration, type SdPatternFailure } from '@sdcorejs/react/modules/pattern'
 const patterns: SdPatternConfiguration = {latencyMs:0,storage:'none',forbiddenUrl:'/403'}
 const failed = ({kind,retry}: SdPatternFailure) => <button onClick={retry}>{kind}</button>
 export const Patterns = () => <SdPatternProvider configuration={patterns}><SdPatternRoutes basePath="/pattern" renderFailure={failed} /></SdPatternProvider>
 interface Staff extends SdOrgChartItem { phone: string; children?: Staff[] }
 const staff: Staff[] = [{id:1,title:'A',phone:'1',children:[{id:2,title:'B',phone:'2'}]}]
 export const Staffs = () => <SdOrgChart<Staff> items={staff} itemTemplate={({item,depth})=><b>{item.phone}{depth}</b>} />
 const mapAdapter: SdMapPanelAdapter = {mount:async(host,context)=>({setItems:items=>{host.textContent=String(items.length)},highlight:id=>{if(id)context.select(id)},focus:()=>{},fitBounds:()=>{},destroy:()=>{}})}
 const places: SdMapPanelItem<{driver:string}>[] = [{id:'1',title:'A',position:{lat:21,lng:105},data:{driver:'x'}}]
 export const Places = () => <SD_MAP_PANEL_ADAPTER value={mapAdapter}><SdMapPanel items={places} renderDetail={({item,close})=><button onClick={close}>{item.data.driver}</button>} /></SD_MAP_PANEL_ADAPTER>
 const meetings: SdCalendarOption<{room:string}> = {dataSource:{onLoad:async({from,to,view})=>[{id:'1',title:view+from+to,start:from,allDay:true,data:{room:'a'}}]},create:{onCreate:({start,end})=>({id:'2',title:'n',start,end})},move:{movable:({data})=>data?.room==='a',onMove:async({to,scope})=>scope===null&&to.allDay?true:'cancel'}}
 export const Meetings = () => <SD_CALENDAR_CONFIGURATION value={{step:15}}><SdCalendar ref={(r:SdCalendarRef|null)=>{void r?.move('1',{start:'2026/11/09'}).then(done=>!done)}} option={meetings} view="agenda" onSelect={({data})=>data?.room} /></SD_CALENDAR_CONFIGURATION>
 const trucks: SdSchedulerResource<{tonnes:number}>[] = [{id:'v',title:'V',group:'G',data:{tonnes:2}}]
 const tripOption: SdSchedulerOption<{weight:number},{tonnes:number}> = {dataSource:{onLoad:({resourceIds})=>resourceIds.map((resourceId):SdSchedulerEvent<{weight:number}>=>({id:resourceId,title:'t',resourceId,start:'2026/11/09 08:00:00',end:'2026/11/09 09:00:00',data:{weight:1}}))},move:{axis:'resource',droppable:({event,resource})=>(event.data?.weight??0)<=(resource.data?.tonnes??0),onMove:()=>true}}
 export const Trips = () => <SdScheduler option={tripOption} resources={trucks} cellViews={['month']} renderCell={({events,off})=>off?'':events.length} />
 const dispatch: SdDispatchOption<{weight:number},{weight:number},{tonnes:number}> = {dataSource:tripOption.dataSource,assignable:(job,{data})=>(job.data?.weight??0)<=(data?.tonnes??0)||'heavy',capacity:(_,events)=>({used:events.length,max:3}),onAssign:async(job,slot)=>({...slot,id:job.id,title:job.title}),onUnassign:()=>true}
 export const Dispatch = () => <SdDispatchBoard ref={(r:SdDispatchBoardRef|null)=>{r?.place('1')}} resources={trucks} queue={[{id:'1',title:'J',data:{weight:1}}]} option={dispatch} onAssigned={({job,start})=>job.title+start} />
 const cards: SdKanbanOption<{price:number}> = {loadMore:'auto',dataSource:{onLoad:async({columnId,cursor})=>({items:[{id:columnId,columnId,title:'c',data:{price:1}}],nextCursor:cursor})},move:{reorder:true,droppable:({from,to})=>from.id!==to.id,onMove:async({to})=>to.beforeId===null}}
 export const Cards = () => <SdKanban ref={(r:SdKanbanRef|null)=>{void r?.move('1',{columnId:'b',beforeId:null})}} columns={[{id:'a',label:'A',color:'info'},{id:'b',label:'B'}]} option={cards} renderCard={({card,pending})=>pending?'…':card.data?.price} />
 import { SdEditor, SdEditorProvider, type SdEditorRef, type SdEditorOption } from '@sdcorejs/react/components/editor'
 import { SdMiniEditor, type SdMiniEditorOption } from '@sdcorejs/react/components/mini-editor'
 import { SdImageEditor, type SdImageEditorRef, type SdImageEditorState } from '@sdcorejs/react/components/image-editor'
 import { SD_BARCODE_ENCODER, SdBarcode, type SdBarcodeEncoder } from '@sdcorejs/react/components/barcode'
 import { SD_PAPERS, SD_PRINT_SHEET_ADAPTER, SdPrintSheet, type SdPrintSheetAdapter } from '@sdcorejs/react/components/print-sheet'
 import { SdAiChat, SdAiChatProvider, SdAiDraftField, type SdAiChatAdapter, type SdAiProfile } from '@sdcorejs/react/components/ai-chat'
 const pictures: SdEditorOption = {imageConfig:{validation:{maxSizeMB:2}}}
 export const Letter = () => <SdEditorProvider configuration={{upload:async files=>files.map(f=>({idOrKey:f.name,cdn:'/'+f.name}))}}><SdEditor ref={(r:SdEditorRef|null)=>{void r?.upload().then(html=>html.length)}} option={pictures} label="L" onModelChange={html=>html.trim()} /></SdEditorProvider>
 const names: SdMiniEditorOption = {outputFormat:'markdown',enableMention:true,mentionConfig:{feeds:[{marker:'@',feed:[{id:'1',name:'A'}]}]}}
 export const Comment = () => <SdMiniEditor option={names} onValueChange={text=>text.trim()} />
 export const Picture = () => <SdImageEditor ref={(r:SdImageEditorRef|null)=>{void r?.getFile('a').then(file=>file.size)}} option={{output:{format:'image/webp'}}} onStateChange={(s:SdImageEditorState)=>s.dirty} />
 const dots: SdBarcodeEncoder = {encode:value=>[[value!=='']]}
 const printer: SdPrintSheetAdapter = {print:()=>{},onAfterPrint:done=>{done();return ()=>{}}}
 export const Labels = () => <SD_BARCODE_ENCODER value={dots}><SD_PRINT_SHEET_ADAPTER value={printer}><SdPrintSheet paper={SD_PAPERS.A4} items={[{code:'A-1'}]} renderLabel={({item,index})=><SdBarcode value={item.code+index} format="qr_code" />} /></SD_PRINT_SHEET_ADAPTER></SD_BARCODE_ENCODER>
 const assistant: SdAiChatAdapter = {async *send({text}){yield {type:'text',markdown:text}},stop:()=>{},sessions:async()=>[],load:async id=>({id,label:id,updatedAt:'',messages:[]}),closeSession:()=>{},mention:()=>[],async *upload(){yield {kind:'done',id:'1'}}}
 const profile: SdAiProfile = {key:'a',name:'A',intro:'',capabilities:['cite'],suggestions:[]}
 export const Assistant = () => <SdAiChatProvider adapter={assistant}><SdAiDraftField used><input /></SdAiDraftField><SdAiChat profile={profile} layout="bubble" onApply={({changes,complete})=>complete(changes.map(({key})=>({key,ok:true})))} /></SdAiChatProvider>
 // @ts-expect-error a card belongs to a column
 export const badCards = <SdKanban columns={[]} option={{}} items={[{id:'1',title:'x'}]} />
 export const Changes = () => <SdAuditDiff before={{a:1}} after={{a:2}} options={audit} />
 export const changed: number = sdBuildAuditDiff({a:1},{a:2},audit).length
 const intake: SdImportExcelOption<{code:string}> = {columns:[{type:'string',field:'code',title:'Code'}],accept:rows=>{rows[0]?.code.trim()}}
 export const Intake = () => <SdImportExcel ref={(r:SdImportExcelRef|null)=>{r?.open()}} option={intake} />
 const store: ISdUploadFileConfiguration = {upload:async files=>files.map(f=>f.name)}
 export const Papers = () => <SdUploadFileProvider configuration={store}><SdUploadFile ref={(r:SdUploadFileRef|null)=>{void r?.upload().then(ids=>ids.length)}} model={['1']} onModelChange={ids=>ids.length} /></SdUploadFileProvider>
 const scan: PdfSource = new Uint8Array([1])
 const pdfFiles = {workerSrc:'/pdf.worker.mjs'}
 export const Scan = () => <SD_PREVIEW_PDF_CONFIGURATION value={pdfFiles}><SdPreviewPdf ref={(r:SdPreviewPdfRef|null)=>{r?.goToPage(2)}} source={scan} onPageChange={n=>n.toFixed()} onDownload={({fileName})=>fileName.trim()} /><SdPreviewImage items={['/a.png']} loop={false} /><SdPreviewVideo source="/a.mp4" /></SD_PREVIEW_PDF_CONFIGURATION>
 import { SdModal } from '@sdcorejs/react/components/modal'
 import { SdSideDrawer } from '@sdcorejs/react/components/side-drawer'
 import { SdDateTimeService, useSdDateTime } from '@sdcorejs/react/services/date-time'
 export const boundary: Date | null = new SdDateTimeService('UTC').beginOfNextDay('2026/01/01')
 export const Clock = () => <time>{useSdDateTime().toFormat(0, 'yyyy/MM/dd')}</time>
 import { SdServicesProvider, useSdApi } from '@sdcorejs/react/services'
 import { SdView } from '@sdcorejs/react/components/view'
 import { SdSection, SdSectionItem, type SdSectionRef } from '@sdcorejs/react/components/section'
 import { SdBreadcrumb, type SdBreadcrumbItem } from '@sdcorejs/react/components/breadcrumb'
 import { SdTab, SdTabGroup, type SdTabGroupRef } from '@sdcorejs/react/components/tab'
 import { SdStep, SdStepper, type SdStepperRef } from '@sdcorejs/react/components/stepper'
 import { SdSplitter, SdSplitterPanel, type SdSplitterRef, type SplitterLayoutState } from '@sdcorejs/react/components/splitter'
 import { SdAnchor, SdAnchorItem } from '@sdcorejs/react/components/anchor'
 import { SdQuickAction } from '@sdcorejs/react/components/quick-action'
 import { SdJobProgress } from '@sdcorejs/react/components/job-progress'
 import { SdWindow, type SdWindowRef } from '@sdcorejs/react/components/window'
 import { SdTaskService, useSdTask, type SdTaskSource } from '@sdcorejs/react/services/task'
 import { useSdViewport, sdNormalizeViewportBreakpoints, type SdViewportSnapshot } from '@sdcorejs/react/services/viewport'
 import { useSdNotify, type SdToastType } from '@sdcorejs/react/services/notify'
 import { useSdConfirm } from '@sdcorejs/react/services/confirm'
 import { SdUnsavedChangesService, createSdUnsavedChangesCloseGuard, useSdUnsavedChanges } from '@sdcorejs/react/services/unsaved-changes'
 import { SdDesktop, SdHoverCopy, SdHref, SdScroll, SdTooltip, type SdHrefTarget, type SdScrollRef } from '@sdcorejs/react/directives'
 import { SdTimeDifferent, sdEmpty, sdFormatNumber, sdSafeHtml, useSdFormat } from '@sdcorejs/react/pipes'
 import { SdGlobalErrorHandler, useSdGlobalErrorHandler } from '@sdcorejs/react/handlers'
 import { SdNoInternetInterceptor, SdUnauthorizedInterceptor } from '@sdcorejs/react/interceptors'
 import type { SdApiInterceptorFactory, SdServicesConfiguration } from '@sdcorejs/react/services'
 import { SdUtilities, sdMatchesSecureRoute } from '@sdcorejs/react/utilities/extensions'
 import { readSdTokens, type SdColorToken } from '@sdcorejs/react/utilities/theme'
 import { combineReadStates, type SdReadState } from '@sdcorejs/react/utilities/read-state'
 import type { SdIconSet } from '@sdcorejs/react/utilities/models'
 import { SdExcelService, type SdExcelColumn } from '@sdcorejs/react/services/excel'
 const withToken: SdApiInterceptorFactory = ({t}) => ({intercept(url,init,next){
  return sdMatchesSecureRoute(url,['/api'])?next(url,{...init,headers:{'X-Name':t('core.common.cancel')}}):next(url,init)
 }})
 export const network: SdServicesConfiguration = {interceptors:[withToken,c=>new SdNoInternetInterceptor(c,{probeUrl:'/health.txt'}),()=>new SdUnauthorizedInterceptor({signout(){}})]}
 const chart: SdColorToken[] = ['primary','status-error-fg']
 export const palette: string|undefined = readSdTokens(null,chart).primary
 // @ts-expect-error only the colors of the theme are tokens
 readSdTokens(null,['primary-50'])
 const idle: SdReadState = {operation:'SEARCH',status:'idle'}
 export const visible2: string = combineReadStates({operation:'VALUE',status:'ready'},idle).channels.VALUE.status
 export const font: SdIconSet = 'lucide'
 const priceColumns: SdExcelColumn[] = [{field:'price',title:'Price',numFmt:'0.00'}]
 export const saveBook = (rows:{price:number}[]): Promise<void> => new SdExcelService().export({columns:priceColumns,items:rows})
 export const pick = async () => { const files = await SdUtilities.upload({multiple:true}); return files?.map(f=>f.name) }
 export const Links = ({go}:{go:(t:SdHrefTarget)=>void}) => {
  useSdGlobalErrorHandler()
  const format = useSdFormat()
  return <SdScroll tabIndex={0} aria-label="Orders" ref={(r:SdScrollRef|null)=>r?.scrollTop()}>
   <SdTooltip content={<b>Open</b>} position="top" delay={0}><SdHref url="/a?b=1" onNavigate={go} className="x">{sdEmpty(format.date(null))}</SdHref></SdTooltip>
   <SdHoverCopy text={0}>{sdFormatNumber('1',0)}</SdHoverCopy>
   <SdDesktop><p dangerouslySetInnerHTML={sdSafeHtml('<b>A</b>')} /></SdDesktop>
   <SdTimeDifferent value={0} different="hour" />
  </SdScroll>
 }
 // @ts-expect-error the address belongs in url
 export const badHref = <SdHref href="/a" />
 export const reportError: (error:unknown)=>void = new SdGlobalErrorHandler().handleError
 export const steps: number = sdNormalizeViewportBreakpoints({mobile:0,tablet:600,desktop:900}).tablet
 export const guard: () => Promise<boolean> = createSdUnsavedChangesCloseGuard(new SdUnsavedChangesService(), {scope:'a'})
 export function useQuestions() {
  const notify=useSdNotify(), ask=useSdConfirm(), page: SdViewportSnapshot=useSdViewport()
  useSdUnsavedChanges({id:'order',isDirty:page.isMobile,save:async()=>true})
  const type: SdToastType='error'
  return async () => {
   notify[type](['A','B'],{title:'Order',duration:0})
   const reason: string = await ask.withInput('Why?',{required:true})
   const picked: number = await ask.withRadio<number>('Which?',{items:[{id:1,name:'A'}],valueField:'id',displayField:'name'})
   return reason.trim()+picked.toFixed()
  }
 }
 // @ts-expect-error a choice needs its items
 export const badChoice = (ask: ReturnType<typeof useSdConfirm>) => ask.withRadio('Which?',{valueField:'id'})
 const trail: SdBreadcrumbItem[] = [{label:'Home',url:'/'},{label:async()=>'Orders',clickable:true},{label:'1042'}]
 const layoutState: SplitterLayoutState = {v:1,panels:[{id:'list',size:240,unit:'px',collapsed:false}]}
 const exportSource: SdTaskSource<{file:string}> = {mode:'poll',load:async({id,signal})=>({id,status:signal.aborted?'cancelled':'running',progress:10})}
 export const job = new SdTaskService({random:()=>0.5}).watch<{file:string}>({id:'export',source:exportSource}).value.state.result?.file.trim()
 export const Job = () => <p>{useSdTask<{file:string}>('export')?.state.result?.file}</p>
 export const Layouts = () => <>
  <SdBreadcrumb items={trail} maxItems={3} onItemActivate={(item,event)=>{event.preventDefault();item.url?.trim()}} />
  <SdSection title="Order" collapsible="" onCollapsedChange={folded=>folded.valueOf()} ref={(r:SdSectionRef|null)=>r?.toggleCollapse()}>
   <SdSectionItem label="Total" labelWidth="auto"><SdView display={0} renderValue={({display})=>String(display)} /></SdSectionItem>
  </SdSection>
  <SdTabGroup variant="pills" ref={(r:SdTabGroupRef|null)=>r?.selectTab(0)} onTabClosed={({index,tab})=>tab.label.repeat(index)}>
   <SdTab label="General" closable beforeClose={async()=>true}>Body</SdTab>
  </SdTabGroup>
  <SdStepper linear ref={(r:SdStepperRef|null)=>r?.next()}><SdStep label="Name" stepControl={{invalid:false}}>Body</SdStep></SdStepper>
  <SdSplitter ref={(r:SdSplitterRef|null)=>r?.setLayout(layoutState)}><SdSplitterPanel panelId="list" size={240} unit="px" /><SdSplitterPanel /></SdSplitter>
  <SdAnchor hideNavOnMobile="false"><SdAnchorItem title="Contact" itemKey="contact">Body</SdAnchorItem></SdAnchor>
  <SdQuickAction opened message="1 selected" action={<SdButton title="Print" />} />
  <SdJobProgress state={{id:'a',status:'running'}} mode="compact" onCancel={()=>undefined} />
  <SdWindow title="Order" ref={(r:SdWindowRef|null)=>{if(r?.isOpened)r.minimize()}} beforeClose={()=>true}>Body</SdWindow>
 </>
 // @ts-expect-error a splitter panel uses pixels or a share
 export const badPanel = <SdSplitterPanel unit="%" />
 // @ts-expect-error SdView needs the text to display
 export const badView = <SdView label="Email" />
 // @ts-expect-error a tab needs a label
 export const badTab = <SdTab>Body</SdTab>
 const constraints: SdTimeConstraints = { min: '08:00', max: '17:00', step: 15 }
 const picker: SdTimePickerAdapter<Date> = new SdDateTimePickerAdapter()
 const normalized: SdTimeModelValue = picker.fromPickerValue(picker.toPickerValue(sdNormalizeTime('8:15')))
 const parts: SdTimeParts | null = sdParseTime(normalized)
 const minutes: number | null = sdTimeToMinutes(normalized)
 const error: SdTimeValidationError | null = sdValidateTime(normalized, constraints)
 const interval: SdTimeRangeValue = { from: normalized, to: '17:00' }
 const bounds: SdTimeRangeConstraints = { ...constraints, allowOpenEnded: true }
 const intervalError: SdTimeRangeValidationError | null = sdValidateTimeRange(interval, bounds)
 const span: SdTimeRangeModelValue = sdNormalizeTimeRange(interval)
 export const Shift = () => <>
  <SdTime model={normalized} onModelChange={v => v?.trim()} step={15} />
  <SdTimeRange model={span} onSdChange={v => v?.from?.trim()} allowOpenEnded />
 </>
 // @ts-expect-error The public clock model is a wall-clock string
 export const dateInTime = <SdTime model={new Date()} />
 // @ts-expect-error An endpoint cannot be a timestamp
 export const numberInTimeRange = <SdTimeRange model={{ from: 0 }} />
 type RecordRow = { id:number, label:string }
 const empty: (value:unknown)=>boolean = sdIsEmpty
 const table: SdTableOption<RecordRow> = {
   type:'local', rowKey:'id', items:()=>[],
   columns:[{field:'label', title:'Customer', type:'string'}]
 }
 // @ts-expect-error fields must refer to a member of the row
 const invalidField: SdTableOption<RecordRow>['rowKey'] = 'another'
 const regions = [{id:'n',name:'North'}]
 export const filtered: SdTableOption<RecordRow> = {
   type:'server', columns:[{field:'label', title:'Customer', type:'string', filter:{operator:{enable:true}}}],
   items: async (req, paging) => ({items:[], total: req.search?.term.length ?? paging.filters?.length ?? 0}),
   onFilter: (req, {searchValid}) => { if (searchValid) req.search?.filters['region'] },
   filter: {mode:'query-bar', applyOn:'search', savedFilters:{key:'customers'}, queryBar:{editor:'popover', pinned:['region']},
     search:{containFields:['label'], filters:[{field:'region', title:'Region', type:'values', required:true, option:{items:regions, valueField:'id', displayField:'name'}}]}},
 }
 export const resetTable = (ref: SdTableRef<RecordRow>|null) => { ref?.setFilter({search:{term:'a'}}); ref?.clearFilter() }
 export const paging = SdConvertToPagingReq({search:{term:'a',filters:{}}, columnOperator:{}, rawColumnFilter:{}, pageNumber:0, pageSize:20}, {columns:[], search:{containFields:['label']}})
 // @ts-expect-error applyOn is 'commit' or 'search'
 export const badApply: SdTableOption<RecordRow>['filter'] = {applyOn:'blur'}
 const queryFields: SdQueryField<RecordRow>[] = [{key:'label', label:'Customer', type:'string', operators:true, required:true}]
 export const Bar = () => <SdQueryBar<RecordRow> option={{fields:queryFields, showSearch:true, applyOn:'commit', onApply:(q:SdQuery<RecordRow>)=>q.filters.length}} />
 const builderFields: SdQueryBuilderField[] = [{key:'label', label:'Customer', type:'string'}, {key:'total', label:'Total', type:'number', compareGroup:'money'}]
 export const Rules = () => <SdQueryBuilder option={{fields:builderFields, comparisonMode:'value-or-field', onValueChange:f=>filterToTokens(treeToFilter(filterToTree(f)), builderFields).length}} />
 // @ts-expect-error builder fields have a known type
 export const badBuilder: SdQueryBuilderField = {key:'x', label:'X', type:'text'}
 export function useRecords() {
   const api=useSdApi()
   return (signal:AbortSignal)=>api.get<RecordRow[]>('/records',{signal})
 }
 export const Views=()=> <SdServicesProvider>
   <SdModal title="Customers" beforeClose={async()=>empty([])}><SdTable option={table} /></SdModal>
   <SdSideDrawer title="Regions"><SdTree items={[{id:'r',label:'Region',data:0}]} /></SdSideDrawer>
 </SdServicesProvider>
 const configuration={language:'vi'} satisfies ISdCoreConfiguration
 export const Example=()=> {
 const {t}=useSdI18n()
 t('core.component.preview-pdf.open-new-tab')
 t('core.component.preview-pdf.more')
 // @ts-expect-error unknown key
 t('not.a.key')
 return <SdCoreProvider configuration={configuration}>
 <SdInput model={null} label="Customer" onModelChange={v=>v?.trim()} maxlength={10} />
 <SdButton title="Save" type="fill" />
 </SdCoreProvider>
 }
 // @ts-expect-error vendor variant is not a Core type
 export const invalid=<SdButton type="primary" />`,
  );
  // The first example that people copy.
  const [, example] = /```tsx\n([^]*?)```/.exec(readFileSync(join(path, 'README.md'), 'utf8')) ?? [];
  assert(example?.includes('<SdServicesProvider>'));
  fixture('readme.tsx', example);
  // A bundler, such as Vite, brings this declaration.
  fixture('styles.d.ts', "declare module '*.css'");
  execFileSync(
    process.execPath,
    [
      resolve('node_modules/typescript/bin/tsc'),
      '--strict',
      '--skipLibCheck',
      '--module',
      'nodenext',
      '--target',
      'es2022',
      '--jsx',
      'react-jsx',
      '--noEmit',
      'consumer.tsx',
      'readme.tsx',
      'styles.d.ts',
    ],
    { cwd, stdio: 'inherit' },
  );
  fixture(
    'check.mjs',
    `import assert from 'node:assert/strict'
 import {createElement as h} from 'react'
 import {renderToString} from 'react-dom/server'
 import * as root from '@sdcorejs/react'
 import {SdButton} from '@sdcorejs/react/components'
 import {SdInput} from '@sdcorejs/react/forms'
 import {useSdI18n} from '@sdcorejs/react/i18n'
 import {SdCoreProvider} from '@sdcorejs/react/core'
 import {sdIsEmpty} from '@sdcorejs/react/utilities/data-state'
 assert.equal(root.sdIsEmpty,sdIsEmpty)
 assert.equal(sdIsEmpty([]),true)
 assert.equal(sdIsEmpty(0),false)
 assert.equal(root.SdButton,SdButton)
 const {SdCheckbox} = await import('@sdcorejs/react/forms/checkbox')
 assert.equal(SdCheckbox,root.SdCheckbox)
 assert.match(renderToString(h(SdCheckbox,{disabled:'', viewed:'inline', model:false})),/Không/)
 assert.match(renderToString(h(SdCheckbox,{disabled:'false',model:0,autoId:'paper'})),/data-autoid="forms-checkbox-paper"/)
 assert.match(renderToString(h(root.SdView,{label:'Total',display:0})),/>0</)
 assert.match(renderToString(h(root.SdTabGroup,{'aria-label':'Order'},h(root.SdTab,{label:'General'},'Draft'))),/role="tab"[^]*Draft/)
 assert.match(renderToString(h(root.SdStepper,null,h(root.SdStep,{label:'Name'},'Draft'))),/Draft/)
 assert.match(renderToString(h(root.SdSplitter,null,h(root.SdSplitterPanel,null,'A'),h(root.SdSplitterPanel,null,'B'))),/role="separator"/)
 assert.match(renderToString(h(root.SdAnchor,null,h(root.SdAnchorItem,{title:'Contact'},'Phone'))),/Phone/)
 assert.equal(renderToString(h(root.SdWindow,{title:'Order',open:true},'Body')),'')
 assert.match(renderToString(h(root.SdSearchField,{model:'ABC',ariaLabel:'Find'})),/value="ABC"/)
 assert.match(renderToString(h(root.SdChipCalendar,{viewed:true,model:['2026/03/11','2026/03/07']})),/07.03.2026, 11.03.2026/)
 const labels=renderToString(h(root.SdCoreProvider,{configuration:{language:'en'}},h(root.SdChipCalendar,{viewed:true,displayFormat:"EEE, d MMM yyyy",model:['2026/03/07']})))
 assert.match(labels,/Sat, 7 Mar 2026/)
 const calendarField=renderToString(h(root.SdChipCalendar,{model:['2026/03/07','2026/03/11'],autoId:'days',maxVisible:1}))
 assert.match(calendarField,/data-autoid="forms-chip-calendar-days"/)
 assert.match(calendarField,/data-autoid="forms-chip-calendar-days-more"/)
 assert.match(calendarField,/data-autoid="forms-chip-calendar-days-open"/)
 assert.doesNotMatch(calendarField,/role="dialog"/)
 assert.match(renderToString(h(root.SdChip,{viewed:true,model:[0,'Topic']})),/0, Topic/)
 const preview=renderToString(h(root.SdChip,{model:[0,0,'A'],renderPreview:v=>'Edit '+v.length}))
 assert.match(preview,/Edit 3/)
 assert.doesNotMatch(preview,/<input/)
 assert.match(renderToString(h(root.SdChip,{model:[0,0,'A'],viewed:true})),/0, 0, A/)
 const imported=renderToString(h(root.SdChip,{model:[0,0,'A'],autoId:'codes',maxVisible:1}))
 assert.match(imported,/data-count="3"/)
 assert.match(imported,/data-autoid="forms-chip-codes-more"/)
 const radio=await import('@sdcorejs/react/forms/radio')
 assert.equal(root.SdRadio,radio.SdRadio)
 const radioProps={label:'Frequency',valueField:'id',displayField:'title',items:[{id:0,title:'Now'},{id:false,title:'Off'}],model:false,viewed:'inline',autoId:'news'}
 assert.match(renderToString(h(root.SdRadio,{...radioProps,disabled:'false',required:''})),/forms-radio-news/)
 assert.match(renderToString(h(root.SdRadio,{...radioProps,disabled:''})),/sd-view-value">Off/)
 const models=await import('@sdcorejs/react/forms/models')
 const forms=await import('@sdcorejs/react/forms')
 assert.deepEqual(models.SD_TEMPORAL_VALUE_TRANSFORMS,['ISOString','UTCString'])
 const wire='2026-03-08T09:30:55.987Z'
 for(const key of ['sdSerializeTemporalValue','sdParseTransformedTemporal','sdIsTemporalValueTransform','sdLocalStartOfDay']){
   assert.equal(typeof models[key],'function')
   assert.equal(root[key],models[key])
   assert.equal(forms[key],models[key])
 }
 assert.equal(models.sdSerializeTemporalValue(models.sdParseTransformedTemporal(wire),'ISOString'),wire)
 assert.equal(models.sdSerializeTemporalValue(new Date(wire),'unsupported'),null)
 assert.equal(models.sdSerializeTemporalValue(new Date(wire),'constructor'),null)
 assert.equal('ɵsdParseTransformedInstant' in models,false)
 for(const key of ['sdViewedInline','sdViewedTransform','sdFormControlState','HandleSdCustomValidator','SdInlineErrorValidator']){
   assert.equal(typeof models[key],'function')
   assert.equal(root[key],models[key])
   assert.equal(forms[key],models[key])
 }
 assert.deepEqual(models.sdFormControlState(null),{value:undefined,disabled:false,touched:false,invalid:false})
 assert.deepEqual(await models.HandleSdCustomValidator(v=>v===0?'Zero':'')({value:0}),{customValidator:'Zero'})
 assert.equal(root.SdInput,SdInput)
 assert.ok(renderToString(h(root.SdInputNumber,{viewed:true,label:'Cost',model:1234.5,format:'1.234.567,89',renderLabel:label=>h('strong',null,label)})).includes('<strong>Cost</strong><span>1.234,5</span>'))
 assert.match(renderToString(h(root.SdInputNumber,{model:0,operator:'NULL',operators:['EQUAL','NULL'],autoId:'cost'})),/forms-input-number-cost-operator/)
 const colors = await import('@sdcorejs/react/forms/input-color')
 assert.equal(root.SdInputColor, colors.SdInputColor)
 assert.equal(root.SD_INPUT_COLOR_HEX_PATTERN, colors.SD_INPUT_COLOR_HEX_PATTERN)
 assert.match(renderToString(h(colors.SdInputColor,{viewed:'inline',label:'Accent',model:'#AbC'})),/type="color"/)
 const inventory={items:[{id:0,text:'North'},{id:1,text:'South'}],valueField:'id',displayField:'text',virtualScroll:true}
 assert.match(renderToString(h(root.SdSelect,{...inventory,multiple:true,model:[1,0]})),/South, North/)
 assert.match(renderToString(h(root.SdAutocomplete,{...inventory,model:0})),/North/)
 for (const Control of [root.SdSelect,root.SdAutocomplete]){
   const inline=renderToString(h(Control,{...inventory,label:'Delivery',model:0,viewed:'inline'}))
   assert.match(inline,/aria-haspopup="listbox"/)
   assert.match(inline,/aria-label="[^"]*Delivery"/)
   assert.match(inline,/North/)
   assert.doesNotMatch(renderToString(h(Control,{...inventory,model:0,viewed:'inline',disabled:true})),/role="combobox"/)
 }
 const footer={searchText:'query',filteredItems:[],selectedItems:[]}
 assert.match(renderToString(h(root.SdSelectFooterAction,{context:footer,when:'empty'},'Add result')),/Add result/)
 assert.equal(renderToString(h(root.SdSelectFooterAction,{context:footer,when:'has-result'},'Use result')),'')
 assert.match(renderToString(h(root.SdSelect,{items:[0,1],model:0,operators:['EQUAL','NULL'],operator:'NULL'})),/data-disabled="true"/)
 assert.deepEqual(root.normalizeTreeSelectKeys([0,1],false),[0])
 assert.match(renderToString(h(root.SdTreeSelect,{viewed:true,items:[{id:'a',label:'HQ',data:{key:0,text:'HQ'}}],valueField:'key',displayField:'text',model:0})),/HQ/)
 assert.match(renderToString(h(root.SdInlineText,{value:'Coffee'})),/size="6"/)
 assert.equal(root.sdResolveInputMask('VN_PHONE'),root.SD_INPUT_MASKS.VN_PHONE)
 assert.equal(root.sdCreateInputMask('AA-##').parse('AB-12').raw,'AB12')
 assert.match(renderToString(h(SdInput,{mask:'VN_PHONE',model:'0901234567'})),/0901 234 567/)
 assert.equal(root.SdCoreProvider,SdCoreProvider)
 function Consumer(){ return h(SdButton,{title:useSdI18n().t('core.common.cancel')}) }
 const html=renderToString(h(root.SdCoreProvider,{configuration:{language:'en'}},h(Consumer),h(SdInput,{model:'Alpha',label:'Customer'})))
 assert.match(html,/Cancel/)
 assert.match(html,/Alpha/)
 const label=renderToString(h(root.SdLabel,{label:'Work',for:'work',labelId:'tag',required:''}))
 assert.match(label,/for="work"/)
 assert.match(label,/id="tag"/)
 assert.match(label,/aria-hidden="true"/)
 assert.equal(renderToString(h(root.SdLabel,{label:null,helperText:'Info'})),'')
 assert.match(renderToString(h(root.SdTooltip,{content:'Open'},h('button',null,'A'))),/<button>A<[/]button>/)
 assert.match(renderToString(h(root.SdHref,{url:'javascript:alert(1)'},'A')),/href="#"/)
 assert.match(renderToString(h(root.SdDesktop,null,'Desk'),h(root.SdMobile,null,'Phone')),/^Desk$/)
 assert.match(renderToString(h(root.SdTimeDifferent,{value:'2026/12/17',different:'day'})),/17.12.2026/)
 assert.equal(root.sdSafeHtml('<b>').__html,'&lt;b&gt;')
 assert.deepEqual(root.readSdTokens(),{})
 assert.equal(root.SdUtilities.isMobile(),false)
 assert.equal('SdExcelService' in root,false)
 const {SdExcelService} = await import('@sdcorejs/react/services/excel')
 // The package for Excel is optional. Without it the error says what to install.
 await assert.rejects(new SdExcelService().export({columns:[{field:'a',title:'A'}],items:[]}),/exceljs/)
 // The editors come without their packages too: they load with the first editor on a page.
 assert.match(renderToString(h(root.SdEditor,{model:'<p>Draft</p>',label:'Text'})),/Text/)
 assert.match(renderToString(h(root.SdBarcode,{value:'8934563138165',format:'ean_13'})),/<svg/)
 await assert.rejects(import('@sdcorejs/react/components/editor-engine'),/@tiptap/)
 assert.equal(new root.SdDateTimeService('UTC').toFormat(0,'yyyy/MM/dd'),'1970/01/01')
 const dateEditor=renderToString(h(root.SdDate,{model:'2026/08/15',label:'Delivery',autoId:'duty'}))
 assert.match(dateEditor,/15[/]08[/]2026/)
 assert.match(dateEditor,/data-autoid="forms-date-duty"/)
 assert.match(dateEditor,/aria-expanded="false"/)
 assert.doesNotMatch(dateEditor,/role="dialog"/)
 const inlineDay=renderToString(h(root.SdDate,{model:'2026/08/15',label:'Dinner',viewed:'inline',renderLabel:t=>t+' day'}))
 assert.match(inlineDay,/Dinner day/)
 assert.match(inlineDay,/15[/]08[/]2026/)
 assert.match(inlineDay,/type="hidden"/)
 assert.doesNotMatch(inlineDay,/type="text"/)
 const lockedDay=renderToString(h(root.SdDate,{label:'Dinner',viewed:'inline',operator:'NULL',operators:['EQUAL','NULL'],autoId:'dinner'}))
 assert.match(lockedDay,/data-autoid="forms-date-dinner-operator"/)
 assert.match(lockedDay,/data-disabled="true"/)
 assert.match(renderToString(h(root.SdDatetime,{model:'2026/08/15 09:30:45',viewed:'inline'})),/aria-haspopup="dialog"/)
 assert.match(renderToString(h(root.SdDatetime,{model:'2026/08/15 09:30:45',showSeconds:true})),/15[/]08[/]2026 09:30:45/)
 const inlineRange=renderToString(h(root.SdDateRange,{model:{from:'2026/03/07'},viewed:'inline',name:'period'}))
 assert.match(inlineRange,/name="period-from"/)
 assert.match(inlineRange,/aria-haspopup="dialog"/)
 assert.doesNotMatch(inlineRange,/type="text"/)
 assert.match(renderToString(h(root.SdDateRange,{model:{from:'2026/03/07',to:'2026/03/09'},viewed:true})),/07[/]03[/]2026 → 09[/]03[/]2026/)
 assert.equal(root.sdTimeToMinutes('00:15'),15)
 assert.equal(root.sdValidateTimeRange({from:'14:15',to:'12:15'}),'range')
 const clock=renderToString(h(root.SdTime,{model:'8:15',label:'Appointment'}))
 assert.match(clock,/08:15/)
 const span=renderToString(h(root.SdTimeRange,{model:{from:'08:00',to:'17:00'},label:'Shift'}))
 assert.match(span,/08:00/)
 assert.match(span,/17:00/)
 for(const key of ${JSON.stringify(entries.map(([key]) => key).filter((k) => k !== '.' && !/\.(css|json)$/.test(k) && !k.endsWith('/editor-engine')))}) await import('@sdcorejs/react'+key.slice(1))
 `,
  );
  execFileSync(process.execPath, ['check.mjs'], { cwd, stdio: 'inherit' });
  fixture('small.js', "import {sdIsEmpty} from '@sdcorejs/react'; export {sdIsEmpty}");
  const result = await build({
    configFile: false,
    root: cwd,
    logLevel: 'error',
    build: {
      write: false,
      lib: { entry: join(cwd, 'small.js'), formats: ['es'] },
      rolldownOptions: { external: /^(react(-dom)?|antd|lucide-react|@sdcorejs\/utils)(\/|$)/ },
    },
  });
  const chunks = [result].flat().flatMap((r) => r.output.filter((x) => x.type === 'chunk'));
  const js = chunks.map((c) => c.code).join('');
  assert(
    js.includes('sdIsEmpty') && !/SdInput|SdButton|core.form.input|from "antd"/.test(js),
    'Unexpected UI code in a pure import',
  );
  console.log(
    JSON.stringify({
      react: json(join(cwd, 'node_modules/react/package.json')).version,
      antd: json(join(cwd, 'node_modules/antd/package.json')).version,
      packedBytes: pack.size,
      unpackedBytes: pack.unpackedSize,
      entries: entries.length,
      pureImportBytes: Buffer.byteLength(js),
      ssr: true,
      types: true,
    }),
  );
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
