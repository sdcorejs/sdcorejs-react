// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/import), MIT.
import { useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { SdButton } from '../../../../../../components/button/index.js';
import { SdInform } from '../../../../../../components/inform/index.js';
import { SdSection, SdSectionItem } from '../../../../../../components/section/index.js';
import { SdSegmentedComponent } from '../../../../../../forms/segmented/index.js';
import { SdStep, SdStepper } from '../../../../../../components/stepper/index.js';
import { SdHref } from '../../../../../../directives/index.js';
import { useSdForm } from '../../../../../../forms/models/index.js';
import { SdTextarea } from '../../../../../../forms/textarea/index.js';
import { useSdConfirm } from '../../../../../../services/confirm/index.js';
import { useSdNotify } from '../../../../../../services/notify/index.js';
import { SdPage } from '../../../../../layout/index.js';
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
