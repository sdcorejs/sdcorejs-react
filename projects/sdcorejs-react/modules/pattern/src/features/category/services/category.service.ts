// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/category), MIT.
import { BaseApiService } from '../../../services/base-api.service.js';
import { RecordChanges } from '../../../services/record-changes.js';
import type { CategoryDto, CategoryNodeDto, CategorySaveReq } from './category.model.js';

export class CategoryService extends BaseApiService {
  /** Counts the saved and deleted records: the list reads again only after a change. */
  readonly changes = new RecordChanges();

  /** All categories, the ones without a parent first. */
  tree(): Promise<CategoryNodeDto[]> {
    return this.read<CategoryNodeDto[]>(this.apiUrl('categories', 'tree'));
  }

  detail(id: string, option?: { signal?: AbortSignal; timeout?: number }): Promise<CategoryDto> {
    return this.read<CategoryDto>(this.apiUrl('categories', id), option);
  }

  create(req: CategorySaveReq): Promise<CategoryDto> {
    return this.#change(this.api.post<CategoryDto>(this.apiUrl('categories'), req));
  }

  update(id: string, req: CategorySaveReq): Promise<CategoryDto> {
    return this.#change(this.api.put<CategoryDto>(this.apiUrl('categories', id), req));
  }

  delete(id: string): Promise<void> {
    return this.#change(this.api.delete<void>(this.apiUrl('categories', id)));
  }

  async #change<T>(request: Promise<T>): Promise<T> {
    const answer = await request;
    this.changes.add();
    return answer;
  }
}
