// Adapted from SDCoreJS Angular v19 at 085d4788d (components/autoid-inspector/src/services/autoid-export.service.ts), MIT.
import type {
  AutoidBundle,
  AutoidElement,
  AutoidExportFormat,
  AutoidRegion,
  AutoidStep,
} from './autoid-inspector.model.js';

export const AUTOID_EXPORT_FORMATS = {
  md: { label: 'Markdown', extension: 'md', mime: 'text/markdown;charset=utf-8' },
  json: { label: 'JSON', extension: 'json', mime: 'application/json' },
  csv: { label: 'CSV', extension: 'csv', mime: 'text/csv;charset=utf-8' },
} as const satisfies Record<AutoidExportFormat, object>;

export const autoidValue = (element: AutoidElement) => element.state.dataValue ?? element.text;

export function autoidConstraints({ state }: AutoidElement): string[] {
  return [
    state.required === 'true' ? 'bắt buộc' : '',
    state.maxlength ? `tối đa ${state.maxlength}` : '',
    state.minlength ? `tối thiểu ${state.minlength}` : '',
    state.pattern ? `mẫu ${state.pattern}` : '',
  ].filter(Boolean);
}

export function autoidStates(element: AutoidElement, repeated?: number): string[] {
  const { invalid, errorMessage, disabled, loading, opened, count } = element.state;
  return [
    element.duplicate ? (repeated ? `trùng ×${repeated}` : 'trùng') : '',
    element.missingAutoid ? 'thiếu autoid' : '',
    invalid === 'true' ? (errorMessage ? `invalid: ${errorMessage}` : 'invalid') : '',
    disabled === 'true' ? 'disabled' : '',
    loading === 'true' ? 'loading' : '',
    opened === 'true' ? 'opened' : '',
    element.visible ? '' : 'ẩn',
    count === undefined ? '' : `${count} dòng`,
  ].filter(Boolean);
}

function repeats(step: AutoidStep): Map<string, number> {
  const counts = new Map<string, number>();
  for (const { autoid } of step.elements) if (autoid) counts.set(autoid, (counts.get(autoid) ?? 0) + 1);
  return counts;
}
const inRegion = (step: AutoidStep, region: AutoidRegion) =>
  step.elements.filter((element) => element.region === region.id);

function heading(region: AutoidRegion): string {
  if (region.kind === 'overlay') return `Hộp thoại · ${region.title}`;
  if (region.kind === 'table') return `Bảng \`${region.scope}\``;
  return region.title;
}
const cell = (value: unknown) => String(value).replaceAll('|', '\\|').replace(/\r?\n/gu, ' ') || '—';

const minutes = new Intl.DateTimeFormat('vi-VN', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

function toMarkdown(bundle: AutoidBundle): string {
  const total = bundle.steps.reduce((count, step) => count + step.elements.length, 0);
  const time = Object.fromEntries(
    minutes.formatToParts(new Date(bundle.generatedAt)).map((part) => [part.type, part.value]),
  );
  const lines = [
    '# Ngữ cảnh màn hình để sinh test case',
    '',
    `- Ứng dụng: ${bundle.origin}`,
    `- Xuất lúc: ${time['day']}/${time['month']}/${time['year']} ${time['hour']}:${time['minute']}`,
    `- Số bước: ${bundle.steps.length} · ${total} phần tử`,
    '- Locator: `//*[@data-autoid="<autoid>"]`. Phần tử thiếu autoid ghi xpath theo vị trí.',
  ];
  const requirement = bundle.requirement?.trim();
  if (requirement) lines.push('', '## Yêu cầu', '', requirement);
  const warnings: string[] = [];
  for (const [index, step] of bundle.steps.entries()) {
    const number = index + 1;
    const counts = repeats(step);
    lines.push(
      '',
      `## Bước ${number} · ${step.label}`,
      '',
      `- Tab: ${step.tabName ?? step.meta.pageTitle}`,
      `- URL: \`${step.meta.pageUrl}\``,
    );
    if (step.meta.params && Object.keys(step.meta.params).length)
      lines.push(`- Route params: ${new URLSearchParams(step.meta.params)}`);
    for (const region of step.regions) {
      const elements = inRegion(step, region);
      if (!elements.length) continue;
      lines.push(
        '',
        `### ${heading(region)}`,
        '',
        '| # | Tên | Loại | autoid | Ràng buộc | Trạng thái | Giá trị |',
        '| --- | --- | --- | --- | --- | --- | --- |',
      );
      for (const element of elements) {
        const values = [
          element.stt,
          element.name,
          element.tag,
          element.missingAutoid ? `THIẾU · \`${element.xpath}\`` : `\`${element.autoid}\``,
          autoidConstraints(element).join(' · '),
          autoidStates(element, counts.get(element.autoid)).join('; '),
          autoidValue(element),
        ];
        lines.push(`| ${values.map(cell).join(' | ')} |`);
        if (element.missingAutoid)
          warnings.push(
            `- Bước ${number} · ${heading(region)}: ${element.tag} "${cell(element.name)}" thiếu autoid, đang dùng \`${element.xpath}\``,
          );
      }
    }
    for (const [autoid, count] of counts)
      if (count > 1) warnings.push(`- Bước ${number}: \`${autoid}\` xuất hiện ${count} lần`);
  }
  if (warnings.length) lines.push('', '## Cảnh báo autoid', ...warnings);
  return lines.join('\n');
}

function toJson({ steps, generatedAt, origin, requirement }: AutoidBundle): string {
  return JSON.stringify(
    {
      version: 2,
      meta: { origin, generatedAt, requirement: requirement?.trim() || undefined },
      steps: steps.map((step, index) => ({
        index: index + 1,
        label: step.label,
        tab: step.tabName ?? step.meta.pageTitle,
        url: step.meta.pageUrl,
        params: step.meta.params,
        meta: step.meta,
        regions: step.regions.map((region) => ({
          kind: region.kind,
          title: region.title,
          scope: region.scope,
          elements: inRegion(step, region).map((element) => {
            const { required, maxlength, minlength, pattern } = element.state;
            return {
              name: element.name,
              tag: element.tag,
              autoid: element.autoid,
              xpath: element.xpath,
              missingAutoid: element.missingAutoid || undefined,
              duplicate: element.duplicate || undefined,
              required,
              maxlength,
              minlength,
              pattern,
              state: Object.keys(element.state).length ? element.state : undefined,
              value: autoidValue(element) || undefined,
              visible: element.visible,
            };
          }),
        })),
      })),
    },
    null,
    2,
  );
}

function toCsv(bundle: AutoidBundle): string {
  const lines = ['step,region,stt,name,tag,autoid,xpath,required,maxlength,pattern,state,value,visible'];
  for (const [index, step] of bundle.steps.entries()) {
    const counts = repeats(step);
    for (const region of step.regions) {
      for (const element of inRegion(step, region)) {
        const values = [
          index + 1,
          heading(region),
          element.stt,
          element.name,
          element.tag,
          element.autoid,
          element.xpath,
          element.state.required ?? '',
          element.state.maxlength ?? '',
          element.state.pattern ?? '',
          autoidStates(element, counts.get(element.autoid)).join('; '),
          autoidValue(element),
          element.visible,
        ];
        lines.push(
          values
            .map((value) => (typeof value === 'string' ? `"${value.replaceAll('"', '""')}"` : String(value)))
            .join(','),
        );
      }
    }
  }
  return lines.join('\n') + '\n';
}

export function serializeAutoids(bundle: AutoidBundle, format: AutoidExportFormat): string {
  return format === 'md' ? toMarkdown(bundle) : format === 'json' ? toJson(bundle) : toCsv(bundle);
}
