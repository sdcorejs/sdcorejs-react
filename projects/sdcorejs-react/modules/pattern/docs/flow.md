# Flow

Quy trình nhiều bước: `SdPage` hẹp + `SdStepper` trong thân + nút bước ở `footerLeft` / `footerRight`. Route mẫu: `/pattern/import` (bốn bước ngang: nguồn, ánh xạ, xem trước & xung đột, xác nhận), `/pattern/partner/create` (bước dọc, rẽ nhánh theo loại, kiểm tra trùng mã, lưu nháp).

## Khi nào dùng / khi nào không

- Dùng khi bước sau phụ thuộc kết quả bước trước (ánh xạ cột rồi mới xem trước), hoặc khi dữ liệu nhiều đến mức chia bước giúp người dùng.
- Các nhóm độc lập, nhập theo thứ tự nào cũng được: dùng [form](form.md) với mục lục.

## Code mẫu

Bước ngang, mỗi bước có cổng (`stepControl`) chỉ mở khi bước đã qua kiểm tra; bước cuối mới ghi dữ liệu:

<!-- @source features/import/pages/flow.page.tsx -->
```tsx
import { useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { SdButton } from '@sdcorejs/react/components/button';
import { SdInform } from '@sdcorejs/react/components/inform';
import { SdSection, SdSectionItem } from '@sdcorejs/react/components/section';
import { SdSegmentedComponent } from '@sdcorejs/react/forms/segmented';
import { SdStep, SdStepper } from '@sdcorejs/react/components/stepper';
import { SdHref } from '@sdcorejs/react/directives';
import { useSdForm } from '@sdcorejs/react/forms/models';
import { SdTextarea } from '@sdcorejs/react/forms/textarea';
import { useSdConfirm } from '@sdcorejs/react/services/confirm';
import { useSdNotify } from '@sdcorejs/react/services/notify';
import { SdPage } from '@sdcorejs/react/modules/layout';
import { useApiService } from '../../../core/pattern-runtime.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { apiErrorMessage } from '../../../utils/api-error.js';
import { focusFirstInvalid } from '../../../utils/focus-first-invalid.js';
import { MappingForm } from '../components/mapping-form.js';
import { PreviewView } from '../components/preview-view.js';
import {
  guessMapping,
  IMPORT_FIELDS,
  IMPORT_SAMPLE,
  parseCsv,
  type ImportCommitRes,
  type ImportDuplicatePolicy,
  type ImportMapping,
  type ImportPreviewRowDto,
} from '../services/import.model.js';
import { ImportService, type ImportRowReq } from '../services/import.service.js';

const DUPLICATES: { value: ImportDuplicatePolicy; label: string }[] = [
  { value: 'skip', label: 'Bỏ qua dòng trùng' },
  { value: 'overwrite', label: 'Ghi đè sản phẩm đã có' },
];

const NO_MAPPING: ImportMapping = { code: null, name: null, unit: null, price: null };

/**
 * Steps from left to right: a page with the buttons of the steps in its footer. Four steps keep their values on
 * the way back. Each one checks its own values before the next opens, and only the last one writes.
 */
export default function FlowPage() {
  const imports = useApiService(ImportService);
  const confirm = useSdConfirm();
  const notify = useSdNotify();
  const { href } = usePatternRouter();
  const host = useRef<HTMLDivElement>(null);
  /** Lets the field of the source show its error before the user typed anything. */
  const sourceForm = useSdForm();
  const [step, setStep] = useState(0);
  /** How many steps passed their check. A click on a heading cannot jump over the others. */
  const [passed, setPassed] = useState(0);
  const [showErrors, setShowErrors] = useState(false);
  const [source, setSource] = useState('');
  const [mapping, setMapping] = useState(NO_MAPPING);
  const [preview, setPreview] = useState<readonly ImportPreviewRowDto[]>([]);
  const [duplicates, setDuplicates] = useState<ImportDuplicatePolicy>('skip');
  const [checking, setChecking] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [result, setResult] = useState<ImportCommitRes | null>(null);
  const { columns, rows } = useMemo(() => parseCsv(source), [source]);

  const count = (kind: ImportPreviewRowDto['result']) => preview.filter((row) => row.result === kind).length;
  const added = count('new');
  const repeated = count('duplicate');
  const invalid = count('invalid');
  const gate = (index: number) => ({ invalid: index >= passed });

  /** Another source has to pass all steps again. */
  function editSource(value: string) {
    setSource(value);
    setPassed(0);
  }

  /** Other columns make another preview. */
  function editMapping(value: ImportMapping) {
    setMapping(value);
    setPassed((old) => Math.min(old, 1));
  }

  const mappedRows = (): ImportRowReq[] => {
    const cell = (row: Readonly<Record<string, string>>, column: string | null, none = '') =>
      column ? (row[column] ?? '') : none;
    return rows.map((row) => ({
      code: cell(row, mapping.code),
      name: cell(row, mapping.name),
      unit: cell(row, mapping.unit),
      price: cell(row, mapping.price, '0'),
    }));
  };

  /** The errors of this step have to be on the screen before the first one gets the focus. */
  function refuse() {
    flushSync(() => {
      sourceForm.markAllAsTouched();
      setShowErrors(true);
    });
    focusFirstInvalid(host.current);
  }

  async function check(): Promise<boolean> {
    setChecking(true);
    try {
      setPreview((await imports.preview(mappedRows())).rows);
      return true;
    } catch (error) {
      notify.error(apiErrorMessage(error, 'Không kiểm tra được dữ liệu. Thử lại.'));
      return false;
    } finally {
      setChecking(false);
    }
  }

  async function next() {
    if (step === 0) {
      if (!rows.length) return refuse();
      // The source did not change since the last time: what the user chose for its columns stays.
      if (passed === 0) setMapping(guessMapping(columns));
    }
    if (step === 1) {
      if (IMPORT_FIELDS.some(({ field, required }) => required && !mapping[field])) return refuse();
      if (!(await check())) return;
    }
    setShowErrors(false);
    setPassed((old) => Math.max(old, step + 1));
    setStep(step + 1);
  }

  async function commit() {
    const overwritten = duplicates === 'overwrite' ? repeated : 0;
    try {
      await confirm.confirm(
        `Thêm ${added} sản phẩm${overwritten ? `, ghi đè ${overwritten} sản phẩm` : ''}?`,
        { title: 'Nhập dữ liệu', yesTitle: 'Nhập dữ liệu', noTitle: 'Không' },
      );
    } catch {
      return;
    }
    setCommitting(true);
    try {
      setResult(await imports.commit(mappedRows(), duplicates));
    } catch (error) {
      notify.error(apiErrorMessage(error, 'Không nhập được dữ liệu. Thử lại.'));
    } finally {
      setCommitting(false);
    }
  }

  return (
    <SdPage
      title="Nhập dữ liệu sản phẩm"
      description="Nhập danh mục sản phẩm từ tệp CSV."
      backLink={href([])}
      width="medium"
      footerLeft={
        <SdButton
          title="Quay lại"
          type="outline"
          autoId="import-previous"
          disabled={step === 0 || checking || committing || !!result}
          onClick={() => setStep(step - 1)}
        />
      }
      footerRight={
        step < 3 ? (
          <SdButton
            title="Tiếp tục"
            type="fill"
            color="primary"
            autoId="import-next"
            loading={checking}
            onClick={() => void next()}
          />
        ) : (
          !result && (
            <SdButton
              title="Nhập dữ liệu"
              type="fill"
              color="primary"
              autoId="import-commit"
              loading={committing}
              onClick={() => void commit()}
            />
          )
        )
      }
    >
      <div ref={host}>
        <SdStepper linear selectedIndex={step} onSelectedIndexChange={setStep} autoId="import-steps">
          <SdStep label="Nguồn dữ liệu" stepControl={gate(0)} editable={!result}>
            <div className="sd-pattern-stack">
              <SdInform type="tip" description="Dán nội dung CSV có dòng tiêu đề, hoặc dùng dữ liệu mẫu." />
              <SdTextarea
                form={sourceForm}
                name="source"
                label="Nội dung CSV"
                autoId="import-source"
                model={source}
                onModelChange={(value) => editSource(value ?? '')}
                inlineError={
                  showErrors && !rows.length ? 'Cần ít nhất một dòng dữ liệu dưới dòng tiêu đề.' : undefined
                }
                maxlength={20_000}
                required
              />
              <div>
                <SdButton
                  title="Dùng dữ liệu mẫu"
                  type="text"
                  prefixIcon="description"
                  autoId="import-sample"
                  onClick={() => editSource(IMPORT_SAMPLE)}
                />
              </div>
            </div>
          </SdStep>
          <SdStep label="Nhận diện & ánh xạ" stepControl={gate(1)} editable={!result}>
            <div className="sd-pattern-stack">
              <div className="sd-pattern-note">{`Đọc được ${rows.length} dòng, ${columns.length} cột.`}</div>
              <MappingForm
                columns={columns}
                mapping={mapping}
                onMappingChange={editMapping}
                showErrors={showErrors}
              />
            </div>
          </SdStep>
          <SdStep label="Xem trước & xung đột" stepControl={gate(2)} editable={!result}>
            <div className="sd-pattern-stack">
              <div>{`${added} dòng mới · ${repeated} dòng trùng mã · ${invalid} dòng lỗi (bỏ qua)`}</div>
              <PreviewView rows={preview} />
              {repeated > 0 && (
                <SdSegmentedComponent
                  ariaLabel="Xử lý dòng trùng"
                  autoId="import-duplicates"
                  items={DUPLICATES}
                  model={duplicates}
                  onSdChange={(value) => setDuplicates(value === 'overwrite' ? 'overwrite' : 'skip')}
                />
              )}
            </div>
          </SdStep>
          <SdStep label="Xác nhận">
            <div className="sd-pattern-stack">
              {result ? (
                <>
                  <SdInform
                    success
                    live
                    title="Đã nhập dữ liệu"
                    description={`${result.created} sản phẩm mới, ${result.updated} cập nhật, ${result.skipped} bỏ qua.`}
                  />
                  <div>
                    <SdHref className="sd-pattern-link" url={href(['product'])}>
                      Xem danh sách sản phẩm
                    </SdHref>
                  </div>
                </>
              ) : (
                <SdSection title="Tóm tắt">
                  <SdSectionItem label="Thêm mới">{added}</SdSectionItem>
                  <SdSectionItem label="Trùng mã">
                    {`${repeated} (${duplicates === 'overwrite' ? 'ghi đè' : 'bỏ qua'})`}
                  </SdSectionItem>
                  <SdSectionItem label="Lỗi, bỏ qua">{invalid}</SdSectionItem>
                </SdSection>
              )}
            </div>
          </SdStep>
        </SdStepper>
      </div>
    </SdPage>
  );
}
```

Bước dọc, rẽ nhánh theo loại đối tác, kiểm tra trùng mã khi rời bước đầu:

<!-- @source features/partner/pages/create.page.tsx -->
```tsx
import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { SdButton } from '@sdcorejs/react/components/button';
import { SdInform } from '@sdcorejs/react/components/inform';
import { SdSection, SdSectionItem } from '@sdcorejs/react/components/section';
import { SdSegmentedComponent } from '@sdcorejs/react/forms/segmented';
import { SdStep, SdStepper } from '@sdcorejs/react/components/stepper';
import { SdInput } from '@sdcorejs/react/forms/input';
import { useSdForm } from '@sdcorejs/react/forms/models';
import { useSdFormat } from '@sdcorejs/react/pipes';
import { useSdConfirm } from '@sdcorejs/react/services/confirm';
import { useSdNotify } from '@sdcorejs/react/services/notify';
import { SdPage } from '@sdcorejs/react/modules/layout';
import { useApiService } from '../../../core/pattern-runtime.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { apiErrorMessage, apiFieldErrors } from '../../../utils/api-error.js';
import { focusFirstInvalid } from '../../../utils/focus-first-invalid.js';
import { removePartnerDraft, usePartnerDraft } from '../components/use-partner-draft.js';
import { PARTNER_TYPE_OPTIONS, type PartnerSaveReq } from '../services/partner.model.js';
import { PartnerService } from '../services/partner.service.js';

/** What the API gets: a clean code, and a representative only for a company. */
const saveReqOf = (value: PartnerSaveReq): PartnerSaveReq => ({
  ...value,
  code: value.code.trim().toUpperCase(),
  representative: value.type === 'business' ? (value.representative ?? '') : null,
});

/** A step without one of its values. The fields of a step that is not open yet cannot say it themselves. */
const lacks = ({ code, type, name, identity, representative, email, phone }: PartnerSaveReq) => [
  !code,
  !name || !identity || (type === 'business' && !representative),
  !email || !phone,
];

/**
 * Steps from top to bottom: a narrow page with the buttons of the steps in its footer. The second step depends on the
 * kind of partner. The API checks the code before the first step is left. Every change is kept as a draft.
 */
export default function CreatePage() {
  const partners = useApiService(PartnerService);
  const confirm = useSdConfirm();
  const notify = useSdNotify();
  const { href, go } = usePatternRouter();
  const { datetime } = useSdFormat();
  const { value, patch, step, setStep, restoredAt, discard } = usePartnerDraft();
  const host = useRef<HTMLDivElement>(null);
  /** Another round draws the steps again, without the errors of the fields before. */
  const [round, setRound] = useState(0);
  const [codeError, setCodeError] = useState<string>();
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);

  // One form for each step: a step with an error does not let the user go on.
  const kind = useSdForm();
  const identity = useSdForm();
  const contact = useSdForm();
  const forms = [kind, identity, contact];
  const missing = lacks(value);
  const controls = forms.map((form, index) => ({
    get invalid() {
      return !!missing[index] || form.invalid;
    },
  }));
  const business = value.type === 'business';
  const summary = saveReqOf(value);

  async function codeAvailable(): Promise<boolean> {
    setChecking(true);
    try {
      const { available } = await partners.checkCode(summary.code);
      if (!available) refuseCode(`Mã ${summary.code} đã được dùng.`);
      return available;
    } catch (error) {
      notify.error(apiErrorMessage(error, 'Không kiểm tra được mã. Thử lại.'));
      return false;
    } finally {
      setChecking(false);
    }
  }

  function refuseCode(message: string) {
    flushSync(() => {
      setCodeError(message);
      setStep(0);
    });
    focusFirstInvalid(host.current);
  }

  async function next() {
    if (controls[step]?.invalid) {
      flushSync(() => forms[step]?.markAllAsTouched());
      focusFirstInvalid(host.current);
      return;
    }
    if (step === 0 && !(await codeAvailable())) return;
    setStep(step + 1);
  }

  async function save() {
    if (saving) return;
    setSaving(true);
    try {
      const partner = await partners.create(summary);
      removePartnerDraft();
      notify.success(`Đã tạo đối tác ${partner.code}.`);
      go(href([]));
    } catch (error) {
      const { code } = apiFieldErrors(error);
      // Somebody took the code meanwhile: back to its step, with the values of the other steps.
      if (code) refuseCode(code);
      else
        notify.error(apiErrorMessage(error, 'Không tạo được đối tác. Dữ liệu vẫn được giữ trong bản nháp.'));
    } finally {
      setSaving(false);
    }
  }

  async function startAgain() {
    try {
      await confirm.confirm('Xóa bản nháp và nhập lại từ đầu?', {
        title: 'Bỏ nháp',
        yesTitle: 'Bỏ nháp',
        noTitle: 'Giữ lại',
        yesButtonColor: 'warning',
      });
    } catch {
      return;
    }
    setCodeError(undefined);
    setRound((old) => old + 1);
    discard();
  }

  return (
    <SdPage
      title="Tạo đối tác"
      description="Đối tác cá nhân hoặc doanh nghiệp."
      backLink={href([])}
      width="narrow"
      footerLeft={
        <SdButton
          title="Quay lại"
          type="outline"
          autoId="partner-previous"
          disabled={step === 0 || saving}
          onClick={() => setStep(step - 1)}
        />
      }
      footerRight={
        step < 3 ? (
          <SdButton
            title="Tiếp tục"
            type="fill"
            color="primary"
            autoId="partner-next"
            loading={checking}
            onClick={() => void next()}
          />
        ) : (
          <SdButton
            title="Tạo đối tác"
            type="fill"
            color="primary"
            autoId="partner-save"
            loading={saving}
            onClick={() => void save()}
          />
        )
      }
    >
      <div ref={host} className="sd-pattern-stack">
        {restoredAt && (
          <SdInform
            color="info"
            autoId="partner-draft"
            description={`Đã khôi phục bản nháp lưu lúc ${datetime(restoredAt)}.`}
            actionLabel="Bỏ nháp"
            onAction={() => void startAgain()}
          />
        )}
        <SdStepper
          key={round}
          linear
          orientation="vertical"
          autoId="partner-steps"
          selectedIndex={step}
          onSelectedIndexChange={setStep}
        >
          <SdStep label="Loại và mã đối tác" stepControl={controls[0]}>
            <div className="sd-pattern-fields" data-flush="">
              <div>
                <SdSegmentedComponent
                  ariaLabel="Loại đối tác"
                  autoId="partner-type"
                  items={PARTNER_TYPE_OPTIONS}
                  model={value.type}
                  onSdChange={(type) => patch({ type: type === 'business' ? 'business' : 'individual' })}
                />
              </div>
              <SdInput
                form={kind}
                name="code"
                label="Mã đối tác"
                autoId="partner-code"
                model={value.code}
                onModelChange={(code) => {
                  setCodeError(undefined);
                  patch({ code: code ?? '' });
                }}
                inlineError={codeError}
                maxlength={20}
                required
              />
            </div>
          </SdStep>
          <SdStep label={business ? 'Thông tin doanh nghiệp' : 'Thông tin cá nhân'} stepControl={controls[1]}>
            <div className="sd-pattern-fields" data-flush="">
              <SdInput
                form={identity}
                name="name"
                label={business ? 'Tên doanh nghiệp' : 'Họ và tên'}
                autoId="partner-name"
                model={value.name}
                onModelChange={(name) => patch({ name: name ?? '' })}
                required
              />
              <SdInput
                form={identity}
                name="identity"
                label={business ? 'Mã số thuế' : 'Số CCCD'}
                autoId="partner-identity"
                model={value.identity}
                onModelChange={(number) => patch({ identity: number ?? '' })}
                maxlength={business ? 14 : 12}
                required
              />
              {business && (
                <SdInput
                  form={identity}
                  name="representative"
                  label="Người đại diện"
                  autoId="partner-representative"
                  model={value.representative}
                  onModelChange={(representative) => patch({ representative: representative ?? '' })}
                  required
                />
              )}
            </div>
          </SdStep>
          <SdStep label="Liên hệ" stepControl={controls[2]}>
            <div className="sd-pattern-fields" data-flush="">
              <SdInput
                form={contact}
                name="email"
                label="Email"
                autoId="partner-email"
                model={value.email}
                onModelChange={(email) => patch({ email: email ?? '' })}
                pattern="EMAIL"
                required
              />
              <SdInput
                form={contact}
                name="phone"
                label="Điện thoại"
                autoId="partner-phone"
                model={value.phone}
                onModelChange={(phone) => patch({ phone: phone ?? '' })}
                maxlength={15}
                required
              />
              <SdInput
                form={contact}
                name="address"
                label="Địa chỉ"
                autoId="partner-address"
                model={value.address}
                onModelChange={(address) => patch({ address: address ?? '' })}
                maxlength={200}
              />
            </div>
          </SdStep>
          <SdStep label="Xác nhận">
            <SdSection title="Kiểm tra lại">
              <SdSectionItem label="Mã đối tác">{summary.code}</SdSectionItem>
              <SdSectionItem label="Loại">{business ? 'Doanh nghiệp' : 'Cá nhân'}</SdSectionItem>
              <SdSectionItem label="Tên">{summary.name}</SdSectionItem>
              <SdSectionItem label={business ? 'Mã số thuế' : 'Số CCCD'}>{summary.identity}</SdSectionItem>
              {business && <SdSectionItem label="Người đại diện">{summary.representative}</SdSectionItem>}
              <SdSectionItem label="Email">{summary.email}</SdSectionItem>
              <SdSectionItem label="Điện thoại">{summary.phone}</SdSectionItem>
            </SdSection>
          </SdStep>
        </SdStepper>
      </div>
    </SdPage>
  );
}
```

Mọi thay đổi được giữ làm nháp trong tab trình duyệt:

<!-- @source features/partner/components/use-partner-draft.ts -->
```ts
import { useEffect, useState } from 'react';
import { readSessionValue, writeSessionValue } from '../../../core/session-state.js';
import type { PartnerSaveReq } from '../services/partner.model.js';

const DRAFT_KEY = 'sd-pattern.partner.draft';

/** What the steps start from. */
interface Start {
  readonly value: PartnerSaveReq;
  readonly step: number;
}

interface PartnerDraft extends Start {
  readonly savedAt: string;
}

const EMPTY: Start = {
  value: {
    code: '',
    type: 'individual',
    name: '',
    identity: '',
    representative: null,
    email: '',
    phone: '',
    address: '',
  },
  step: 0,
};

/** Forgets the draft of this tab. */
export const removePartnerDraft = () => writeSessionValue(DRAFT_KEY, undefined);

/**
 * The values and the step, kept in this browser tab: they are still there after the page is loaded again. Without a
 * storage the steps work the same, only without that.
 */
export function usePartnerDraft() {
  const [draft, setDraft] = useState(() => readSessionValue<PartnerDraft | null>(DRAFT_KEY, null));
  const start: Start = draft ?? EMPTY;
  const [value, setValue] = useState(start.value);
  const [step, setStep] = useState(start.step);
  useEffect(() => {
    if (value === start.value && step === start.step) return;
    writeSessionValue(DRAFT_KEY, { value, step, savedAt: new Date().toISOString() } satisfies PartnerDraft);
  }, [value, step, start]);
  return {
    value,
    patch: (change: Partial<PartnerSaveReq>) => setValue((old) => ({ ...old, ...change })),
    step,
    setStep,
    /** When the draft these values came from was kept. Null without one. */
    restoredAt: draft?.savedAt ?? null,
    /** Starts again without a draft. */
    discard() {
      removePartnerDraft();
      setDraft(null);
      setValue(EMPTY.value);
      setStep(EMPTY.step);
    },
  };
}
```

## Quy tắc

- MUST dùng `SdPage` với `backLink` và `width="narrow"`, riêng bước ngang từ bốn bước trở lên dùng `width="medium"` để tên bước cuối không bị cắt; nút bước (Quay lại, Tiếp tục, nút hoàn tất) ở footer, không ở header (E3).
- MUST giữ dữ liệu ở component của trang, không ở từng bước: quay lại bước trước hoặc chuyển bước vẫn còn (E8). Đổi dữ liệu nguồn hay ánh xạ thì các bước sau phải kiểm tra lại.
- MUST kiểm tra bước hiện tại trước khi sang bước sau (validation của form bước, kiểm tra với API như trùng mã); dùng `linear` + `stepControl` để người dùng không vượt bước bằng tiêu đề.
- MUST đưa focus về field lỗi đầu tiên khi bước chưa qua kiểm tra.
- MUST chỉ ghi dữ liệu ở bước cuối; việc ghi hàng loạt phải hỏi xác nhận. Trước đó chỉ đọc hoặc kiểm tra.
- SHOULD lưu nháp vào storage của tab khi quy trình dài; tải lại trang thì khôi phục và báo rõ, kèm cách bỏ nháp.
- SHOULD hiện tóm tắt ở bước Xác nhận để người dùng kiểm tra lại trước khi ghi.

## Lỗi hay gặp

- Mỗi bước là một route riêng: dữ liệu mất khi tải lại hoặc quay lại.
- Bấm tiêu đề bước sau để bỏ qua kiểm tra: dữ liệu lỗi tới bước ghi.
- Chỉ dựa vào lỗi của field để mở cổng: bước chưa từng mở thì chưa có field nào báo lỗi. Tính cổng từ giá trị.
- Rẽ nhánh bằng cách ẩn field bằng CSS: field ẩn vẫn bắt buộc và chặn bước. Không dựng field đó.
