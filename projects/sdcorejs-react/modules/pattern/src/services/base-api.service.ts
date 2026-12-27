// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/services/base-api.service), MIT.
import type { PagingReq } from '@sdcorejs/utils/models';
import type { SdApiService, SdGetOption } from '../../../../services/api/index.js';
import { resourceUrl } from '../utils/resource-url.js';

/**
 * Transport and URL helpers shared by the API services of the pattern features. The services do not know whether the mock
 * API or a real API answers.
 */
export abstract class BaseApiService {
  readonly #baseUrl: string;

  constructor(
    protected readonly api: SdApiService,
    baseUrl: string,
  ) {
    this.#baseUrl = baseUrl;
  }

  protected apiUrl(...segments: string[]): string {
    return resourceUrl(this.#baseUrl, ...segments);
  }

  /** GET without shared answers: a list read right after a save has to see the saved record. */
  protected read<T>(url: string, option?: Pick<SdGetOption, 'params' | 'signal' | 'timeout'>): Promise<T> {
    return this.api.get<T>(url, { ...option, dedupe: false });
  }

  /** Wire format of the sample API: scalar paging + JSON for filters/orders/fields. */
  protected buildPagingReq<T>(req: PagingReq<T>): Record<string, string | number> {
    const params: Record<string, string | number> = {};
    if (req.pageNumber !== undefined) params['pageNumber'] = req.pageNumber;
    if (req.pageSize !== undefined) params['pageSize'] = req.pageSize;
    for (const key of ['filters', 'orders', 'fields'] as const)
      if (req[key] !== undefined) params[key] = JSON.stringify(req[key]);
    return params;
  }
}
