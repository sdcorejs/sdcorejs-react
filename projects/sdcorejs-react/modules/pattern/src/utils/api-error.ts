// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/utils/api-error), MIT.
import { SdApiError, SdApiHttpError } from '../../../../services/api/index.js';

/** Error body of the sample API: a message and, for validation errors, one entry per field. */
interface ApiErrorBody {
  readonly message?: string;
  readonly errors?: readonly { readonly field?: string; readonly message?: string }[];
}

const bodyOf = (error: unknown): ApiErrorBody | null =>
  (error instanceof SdApiHttpError || error instanceof SdApiError) &&
  error.body &&
  typeof error.body === 'object' &&
  !(error.body instanceof Error)
    ? (error.body as ApiErrorBody)
    : null;

/** Status of a failed request: 0 when the server gave no answer, null when the error is not from a request. */
export function apiErrorStatus(error: unknown): number | null {
  if (error instanceof SdApiHttpError) return error.status;
  return error instanceof Error && error.name === 'TimeoutError' ? 0 : null;
}

/** Why a record cannot show: it does not exist, the role may not see it, or something else that may pass. */
export function recordFailure(error: unknown): 'not-found' | 'forbidden' | 'error' {
  const status = apiErrorStatus(error);
  return status === 404 ? 'not-found' : status === 403 ? 'forbidden' : 'error';
}

/** Field errors returned by the API, keyed by field name, to show on the matching fields. */
export function apiFieldErrors(error: unknown): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const item of bodyOf(error)?.errors ?? [])
    if (item.field && item.message && !errors[item.field]) errors[item.field] = item.message;
  return errors;
}

/** Message to show for a failed request, with the field errors that no field of the screen shows. */
export function apiErrorMessage(error: unknown, fallback = 'Không thể thực hiện. Vui lòng thử lại.'): string {
  if (apiErrorStatus(error) === 0) return 'Không kết nối được máy chủ. Vui lòng thử lại.';
  const body = bodyOf(error);
  const details = (body?.errors ?? [])
    .map((item) => item.message)
    .filter((message): message is string => !!message);
  return [body?.message || fallback, ...details].join(' ');
}
