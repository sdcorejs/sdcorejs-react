import type { SdI18n } from '../../../i18n/index.js';
import type { SdApiContractConfiguration } from './api-contract.configuration.js';
import type {
  SdApiContract,
  SdApiContractDataType,
  SdApiContractExpressionRoot,
} from './api-contract.model.js';
import {
  formatSdApiContractExpression,
  listSdApiContractResponseFields,
  listSdApiContractSchemaFields,
} from './api-contract.schema.js';

/** One reference the list of sources can offer. It is made from the contract and never saved. */
export interface Suggestion {
  /** The text for the contract, such as `${input.customer.id}`. */
  expression: string;
  type: SdApiContractDataType;
  /** What the list shows. It never holds a value. */
  display: string;
}

const suggest = (
  root: SdApiContractExpressionRoot,
  segments: readonly string[],
  type: SdApiContractDataType,
  note = '',
): Suggestion => ({
  expression: formatSdApiContractExpression(root, segments),
  type,
  display: `${root}.${segments.join('.')} — ${type}${note}`,
});

/** What each layer of a contract can read. A layer the contract does not have gives nothing. */
export function suggestionsOf(
  contract: SdApiContract | null | undefined,
  { env }: SdApiContractConfiguration,
  t: SdI18n['t'],
) {
  const input = contract?.input?.schema
    ? listSdApiContractSchemaFields(contract.input.schema, { arrays: 'stop' }).map((field) =>
        suggest('input', field.segments, field.type, field.label && ` (${field.label})`),
      )
    : [];
  const response = contract?.res
    ? listSdApiContractResponseFields(contract.res).map((field) => suggest('res', field.segments, field.type))
    : [];
  const secret = ' · ' + t('core.component.api-contract-builder.mapping.sensitive');
  const variables = Object.entries(env).map(([key, variable]) =>
    suggest('env', [key], variable.type, variable.sensitive ? secret : ''),
  );
  return {
    request: [...input, ...variables],
    output: [...response, ...input, ...variables],
  };
}
