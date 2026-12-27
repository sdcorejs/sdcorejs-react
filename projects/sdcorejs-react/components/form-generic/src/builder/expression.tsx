// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/components/form-builder/components/attribute-expression), MIT.
import type { Filter } from '@sdcorejs/utils/models';
import { useEffect, useRef } from 'react';
import { useSdI18n } from '../../../../core/index.js';
import { SdButton } from '../../../button/index.js';
import { SdDataState } from '../../../data-state/index.js';
import { GlyphCheck } from '../../../icon/src/lucide.js';
import { SdModal } from '../../../modal/index.js';
import { filterToTokens, SdQueryBuilder, type SdQueryBuilderField } from '../../../query-builder/index.js';
import { useFormGeneric } from '../configurations/form-generic.configuration.js';
import { useEditDialog } from './dialog.js';
import { useBuilderText, useBuilderValue } from './state/builder-context.js';
import { cloneJson } from './state/builder-document.js';
import { builderQueryFields, loadCatalogValues, type CatalogValues } from './state/builder-query.js';
import { ValueBox } from './value-box.js';

interface Draft {
  readonly filter: Filter | null;
  /** Absent while the catalogs load. */
  readonly fields?: SdQueryBuilderField[];
}

/** A condition: its words in a box, and the query builder in a dialog. The value is the `Filter` itself. */
export function Expression({
  label,
  filter,
  onChange,
}: {
  label: string;
  filter: Filter | undefined;
  onChange: (filter: Filter | undefined) => void;
}) {
  const { service } = useFormGeneric();
  const { t } = useSdI18n();
  const { tx } = useBuilderText();
  const elements = useBuilderValue((s) => s.allElements());
  const variables = useBuilderValue((s) => s.doc.variables);
  const dialog = useEditDialog<Draft>();
  const { data } = dialog;
  const fieldsWith = (values?: CatalogValues) =>
    builderQueryFields(
      elements,
      variables,
      {
        yes: t('core.confirm.yes-short'),
        no: t('core.confirm.no-short'),
        variablePrefix: tx('variable.prefix'),
      },
      values,
    );
  const tokens = filterToTokens(filter ?? null, fieldsWith(), t as Parameters<typeof filterToTokens>[2]);

  const request = useRef(0);
  useEffect(
    () => () => {
      request.current += 1;
    },
    [],
  );
  function edit() {
    const draft = filter ? cloneJson(filter) : null;
    const mine = ++request.current;
    const values = loadCatalogValues(service, elements);
    dialog.show({ filter: draft, fields: values ? undefined : fieldsWith() });
    void values?.then((loaded) => {
      if (mine === request.current) dialog.change({ filter: draft, fields: fieldsWith(loaded) });
    });
  }
  function accept() {
    onChange(data?.filter ?? undefined);
    dialog.close();
  }

  return (
    <>
      <ValueBox
        label={label}
        text={tokens.map(({ text }) => text).join('')}
        empty={tx('expression.empty')}
        editLabel={tx('expression.edit')}
        onEdit={edit}
      >
        {tokens.map(({ kind, text }, index) => (
          <span key={index} className="sd-form-builder__token" data-kind={kind}>
            {text}
          </span>
        ))}
      </ValueBox>
      {data && (
        <SdModal
          {...dialog.props}
          title={tx('set-expression')}
          width="920px"
          footer={
            <SdButton
              type="fill"
              color="primary"
              prefixIcon={<GlyphCheck />}
              title={tx('confirm')}
              disabled={!data.fields}
              onClick={accept}
            />
          }
        >
          <div className="sd-form-builder__query">
            {data.fields ? (
              <SdQueryBuilder
                option={{
                  fields: data.fields,
                  value: data.filter,
                  onValueChange: (next) => dialog.change({ ...data, filter: next }),
                }}
              />
            ) : (
              <SdDataState state="loading" />
            )}
          </div>
        </SdModal>
      )}
    </>
  );
}
