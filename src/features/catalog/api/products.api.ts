import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@core/api/client';
import { getSessionVersion } from '@core/api/tokens';
import type { PageResponse } from '@shared/types/common';
import type { Product, ProductPayload, SupplierProduct, WorkspaceProduct } from '../types';
import { readPages } from './catalogPages';

export const productPageSize = 10;

function products<T extends Product>(path: string, key: string[]) {
  return {
    key,
    async list(page: number | null, signal: AbortSignal) {
      // The BE only accepts page and size. Search and status filters need the full catalog.
      if (page === null) {
        const items = await readPages<T>(path, signal);
        return { items, total: items.length };
      }
      const { data } = await apiClient.get<PageResponse<T>>(path, { params: { page, size: productPageSize }, signal });
      return { items: data.content, total: data.totalElements };
    },
    async save({ id, payload }: { id?: string; payload: ProductPayload<T> }) {
      const response = id ? await apiClient.patch<T>(`${path}/${id}`, payload) : await apiClient.post<T>(path, payload);
      return response.data;
    },
  };
}

export type ProductResource<T extends Product> = ReturnType<typeof products<T>>;

export const supplierProducts = (companyId: string) => products<SupplierProduct>(
  `/companies/${companyId}/supplier-products`, ['company', companyId, 'supplier-products'],
);

export const workspaceProducts = (companyId: string, workspaceId: string) => products<WorkspaceProduct>(
  `/workspaces/${workspaceId}/products`, ['company', companyId, 'workspace', workspaceId, 'products'],
);

export function useProducts<T extends Product>(resource: ProductResource<T>, page: number | null, enabled = true) {
  return useQuery({
    enabled,
    queryKey: [...resource.key, page ?? 'all'],
    queryFn: ({ signal }) => resource.list(page, signal),
  });
}

export function useSaveProduct<T extends Product>(resource: ProductResource<T>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: resource.save,
    onMutate: () => getSessionVersion(),
    onSuccess: (_, __, version) => {
      if (version === getSessionVersion()) return client.invalidateQueries({ queryKey: resource.key });
    },
  });
}
