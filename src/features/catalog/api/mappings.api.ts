import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@core/api/client';
import { parseApiError } from '@core/api/problem';
import { getSessionVersion } from '@core/api/tokens';
import { useUiStore } from '@core/ui/ui.store';
import type { PageResponse } from '@shared/types/common';
import type { ApproveRequest, MappingScope, MappingWorkspaceOption, ProductMapping } from '../types';
import { useUnits } from './locations.api';
import { useProducts, workspaceProducts } from './products.api';

const path = (workspaceId: string) => `/workspaces/${workspaceId}/product-mappings`;
const mappingKey = ({ companyId, workspaceId }: MappingScope) =>
  ['company', companyId, 'workspace', workspaceId, 'product-mappings'] as const;
const supplierPath = (companyId: string, productId: string) =>
  `/companies/${companyId}/supplier-products/${productId}`;
const optionsKey = (companyId: string, productId: string) =>
  ['company', companyId, 'supplier-products', productId, 'mapping-workspaces'] as const;

export const maxProposalWorkspaces = 50;

export function useMappingWorkspaces(companyId: string, productId: string) {
  return useQuery({
    queryKey: optionsKey(companyId, productId),
    staleTime: 0,
    queryFn: async ({ signal }) => {
      const { data } = await apiClient.get<MappingWorkspaceOption[]>(`${supplierPath(companyId, productId)}/mapping-workspaces`, { signal });
      return data;
    },
    retry: false,
  });
}

interface Proposal {
  productId: string;
  workspaceIds: string[];
}

export function useProposeMappings(companyId: string) {
  const client = useQueryClient();
  const refresh = ({ productId, workspaceIds }: Proposal, refetchType: 'active' | 'none') => Promise.all([
    client.invalidateQueries({ queryKey: optionsKey(companyId, productId), refetchType }),
    ...workspaceIds.map((workspaceId) => client.invalidateQueries({ queryKey: mappingKey({ companyId, workspaceId }) })),
  ]);
  return useMutation({
    onMutate: () => getSessionVersion(),
    mutationFn: async ({ productId, workspaceIds }: Proposal) => {
      const url = `${supplierPath(companyId, productId)}/mapping-proposals`;
      return (await apiClient.post<ProductMapping[]>(url, { workspaceIds })).data;
    },
    onSuccess: (mappings, proposal, version) => {
      if (version !== getSessionVersion()) return;
      useUiStore.getState().toastSuccess(`Đã gửi lời mời liên kết tới ${mappings.length} không gian.`);
      return refresh(proposal, 'none');
    },
    onError: (error, proposal, version) => {
      if (version !== getSessionVersion()) return;
      const { status, detail } = parseApiError(error);
      if (status === 400) return;
      useUiStore.getState().toastError(
        status === 403 ? 'Bạn không có quyền đề xuất liên kết tại một trong các không gian đã chọn.'
          : status === 404 ? 'Không tìm thấy sản phẩm hoặc không gian đã chọn.'
          : status === 409 ? 'Sản phẩm này đang chờ duyệt hoặc đã liên kết với một trong các không gian đã chọn.'
          : status === 422 && detail.includes('Both products must be active') ? 'Sản phẩm cung cấp đã ngừng hoạt động.'
          : status === 422 ? 'Vui lòng kiểm tra trạng thái công ty và các không gian đã chọn.'
          : status === 429 ? 'Bạn gửi yêu cầu quá nhanh. Vui lòng thử lại sau.'
          : 'Không thể gửi lời mời liên kết. Vui lòng thử lại.',
      );
      if ([403, 404, 409, 422].includes(status)) return refresh(proposal, 'active');
    },
  });
}

export function useProductMappings(
  scope: MappingScope,
  page: number,
  filters?: { status?: string; workspaceProductId?: string },
) {
  const status = filters?.status;
  const workspaceProductId = filters?.workspaceProductId;
  return useQuery({
    queryKey: [...mappingKey(scope), page, status ?? '', workspaceProductId ?? ''],
    queryFn: async ({ signal }) => {
      const params: Record<string, string | number> = { page, size: 10 };
      if (status) params.status = status;
      if (workspaceProductId) params.workspaceProductId = workspaceProductId;
      const { data } = await apiClient.get<PageResponse<ProductMapping>>(path(scope.workspaceId), {
        params, signal,
      });
      return data;
    },
  });
}

export function useApprovedMappings(scope: MappingScope, enabled: boolean) {
  return useQuery({
    queryKey: [...mappingKey(scope), 'approved-all'],
    enabled,
    staleTime: 0,
    queryFn: async ({ signal }) => {
      const items: ProductMapping[] = [];
      for (let page = 0; page < 20; page++) {
        const { data } = await apiClient.get<PageResponse<ProductMapping>>(path(scope.workspaceId), {
          params: { page, size: 100, status: 'APPROVED' }, signal,
        });
        items.push(...data.content);
        if (page + 1 >= data.totalPages) return items;
      }
      return items;
    },
  });
}

export function useMappingTargets({ companyId, workspaceId }: MappingScope, enabled: boolean) {
  const products = useProducts(workspaceProducts(companyId, workspaceId), null, enabled);
  const units = useUnits(enabled);
  const codes = new Map(units.data?.map((unit) => [unit.id, unit.code]));
  const options = (products.data?.items ?? []).filter((item) => item.status === 'ACTIVE').map((item) => {
    const code = codes.get(item.unitId);
    return { value: item.id, label: `${item.code} • ${item.name}${code ? ' / ' + code : ''}` };
  });
  return { products, units, options };
}

type Change =
  | ({ id: string; decision: 'approve' } & ApproveRequest)
  | { id: string; decision: 'reject' | 'disable'; note?: string };

function conflictMessage(change: Change, detail: string) {
  if (detail.includes('Only pending') || detail.includes('Only approved') || detail.includes('Concurrent data change')) {
    return 'Trạng thái liên kết đã thay đổi. Vui lòng kiểm tra lại danh sách.';
  }
  if (detail.includes('already has an approved product linked')) {
    return 'Công ty này đã có một sản phẩm khác liên kết với sản phẩm không gian đã chọn.';
  }
  if (detail.includes('Mapping is already pending or approved')) return 'Cặp sản phẩm này đang chờ duyệt hoặc đã được liên kết.';
  if (change.decision === 'approve' && change.newWorkspaceProduct) {
    return 'Mã sản phẩm đã tồn tại trong không gian. Vui lòng nhập mã khác.';
  }
  return 'Cặp sản phẩm này đang chờ duyệt hoặc đã được liên kết.';
}

const success = {
  approve: 'Đã duyệt liên kết sản phẩm.',
  reject: 'Đã từ chối liên kết sản phẩm.',
  disable: 'Đã ngừng liên kết sản phẩm.',
};

export function useChangeMapping(scope: MappingScope) {
  const client = useQueryClient();
  const url = path(scope.workspaceId);
  const refresh = () => client.invalidateQueries({ queryKey: mappingKey(scope) });
  return useMutation({
    onMutate: () => getSessionVersion(),
    mutationFn: async (change: Change) => {
      const { id, decision, note } = change;
      const body = decision === 'approve'
        ? { workspaceProductId: change.workspaceProductId, newWorkspaceProduct: change.newWorkspaceProduct, note }
        : { note };
      return (await apiClient.post<ProductMapping>(`${url}/${id}/${decision}`, body)).data;
    },
    onSuccess: (mapping, change, version) => {
      if (version !== getSessionVersion()) return;
      useUiStore.getState().toastSuccess(success[change.decision]);
      const updates = [refresh()];
      if (mapping.supplierCompanyId === scope.companyId) {
        updates.push(client.invalidateQueries({ queryKey: optionsKey(scope.companyId, mapping.supplierProductId) }));
      }
      if (change.decision === 'approve' && change.newWorkspaceProduct) {
        updates.push(client.invalidateQueries({ queryKey: workspaceProducts(scope.companyId, scope.workspaceId).key }));
      }
      return Promise.all(updates);
    },
    onError: (error, change, version) => {
      if (version !== getSessionVersion()) return;
      const { status, detail, fieldErrors } = parseApiError(error);
      if (status === 400 && (fieldErrors.note || fieldErrors.workspaceProductId ||
        Object.keys(fieldErrors).some((key) => key.startsWith('newWorkspaceProduct.')))) return;
      useUiStore.getState().toastError(
        status === 403 && change.decision === 'approve' && change.newWorkspaceProduct
          ? 'Bạn cần quyền duyệt liên kết và quản lý sản phẩm để tạo sản phẩm mới.'
          : status === 403 ? 'Bạn không có quyền thực hiện thao tác này.'
          : status === 404 ? 'Không tìm thấy sản phẩm hoặc liên kết trong không gian này.'
          : status === 409 ? conflictMessage(change, detail)
          : status === 422 && detail.includes('Both products must be active') ? 'Cả hai sản phẩm phải đang hoạt động.'
          : status === 422 && detail.includes('Choose an existing product') ? 'Chỉ chọn một cách liên kết sản phẩm.'
          : status === 422 && detail.includes('workspace product is required') ? 'Vui lòng chọn hoặc tạo sản phẩm trong không gian trước khi duyệt.'
          : status === 422 ? 'Vui lòng kiểm tra trạng thái nhà cung cấp và sản phẩm.'
          : status === 429 ? 'Bạn gửi yêu cầu quá nhanh. Vui lòng thử lại sau.'
          : 'Không thể cập nhật liên kết sản phẩm. Vui lòng thử lại.',
      );
      if (status === 404 || status === 409 || status === 422) return refresh();
    },
  });
}
