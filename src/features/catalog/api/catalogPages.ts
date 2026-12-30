import { apiClient } from '@core/api/client';
import type { PageResponse } from '@shared/types/common';

export async function readPages<T extends { id: string }>(url: string, signal: AbortSignal): Promise<T[]> {
  const items = new Map<string, T>();
  for (let page = 0; page < 20; page++) {
    const { data } = await apiClient.get<PageResponse<T>>(url, { params: { page, size: 100 }, signal });
    data.content.forEach((item) => items.set(item.id, item));
    if (page + 1 >= data.totalPages) return [...items.values()];
  }
  throw new Error('Chưa thể tải đầy đủ danh mục.');
}
