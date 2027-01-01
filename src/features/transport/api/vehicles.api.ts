import { cleanQuery, listQueryError } from '@shared/utils/listQuery';
import type { ListQuery } from '@shared/utils/listQuery';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@core/api/client';
import { getSessionVersion } from '@core/api/tokens';
import { parseApiError } from '@core/api/problem';
import type { PageResponse } from '@shared/types/common';
import type { VehicleChange, VehicleView } from '../types';

const key = (companyId: string) => ['company', companyId, 'vehicles'] as const;
const path = (companyId: string) => `/companies/${companyId}/vehicles`;
const byPlate = (a: VehicleView, b: VehicleView) => a.plateNumber.localeCompare(b.plateNumber) || a.id.localeCompare(b.id);

export function useVehicles(companyId: string) {
  return useQuery({
    queryKey: [...key(companyId), 'all'], enabled: !!companyId, retry: false,
    queryFn: async ({ signal }) => {
      const items = new Map<string, VehicleView>();
      for (let page = 0; page < 20; page++) {
        const params = new URLSearchParams({ page: String(page), size: '100' });
        const { data } = await apiClient.get<PageResponse<VehicleView>>(path(companyId), { signal, params });
        data.content.forEach((item) => items.set(item.id, item));
        if (page + 1 >= data.totalPages) return [...items.values()].sort(byPlate);
      }
      throw new Error('Chưa tải được đầy đủ danh sách phương tiện.');
    },
  });
}

export function useSaveVehicle(companyId: string) {
  const client = useQueryClient();
  return useMutation({
    onMutate: () => getSessionVersion(),
    mutationFn: async ({ id, input }: VehicleChange) => (id
      ? await apiClient.patch<VehicleView>(`${path(companyId)}/${id}`, input)
      : await apiClient.post<VehicleView>(path(companyId), input)).data,
    onSuccess: async (saved, _, session) => {
      if (session !== getSessionVersion()) return;
      await client.cancelQueries({ queryKey: key(companyId) });
      if (session !== getSessionVersion()) return;
      client.setQueryData<VehicleView[]>([...key(companyId), 'all'], (items = []) =>
        [saved, ...items.filter((item) => item.id !== saved.id)].sort(byPlate));
      void client.invalidateQueries({ queryKey: key(companyId) });
    },
    onError: (error, _, session) => {
      if (session === getSessionVersion() && [404, 409, 422].includes(parseApiError(error).status)) {
        void client.invalidateQueries({ queryKey: key(companyId) });
      }
    },
  });
}

export function vehicleError(error: unknown) {
  const listError = listQueryError(error); if (listError) return listError;
  const { status, detail } = parseApiError(error);
  if (status === 403) return 'Bạn không có quyền xem hoặc quản lý phương tiện của công ty này.';
  if (status === 404) return 'Phương tiện không còn tồn tại trong công ty.';
  if (detail.includes('in transit')) return 'Xe đang vận chuyển, không thể sửa biển số, tải trọng hoặc tình trạng lúc này.';
  if (status === 409) return 'Biển số này đã tồn tại trong công ty. Vui lòng kiểm tra lại.';
  if (detail.includes('normalized plate')) return 'Biển số sau chuẩn hóa cần từ 3 đến 30 ký tự chữ và số.';
  if (status === 422) return 'Phương tiện không đủ điều kiện cập nhật. Vui lòng kiểm tra lại thông tin.';
  if (status === 429) return 'Bạn thao tác quá nhanh. Vui lòng thử lại sau.';
  return 'Chưa hoàn tất thao tác với phương tiện. Vui lòng kiểm tra kết nối và thử lại.';
}

export function useVehiclePage(companyId: string, params: ListQuery) {
  return useQuery({ queryKey: [...key(companyId), 'page', params], enabled: !!companyId, retry: false,
    queryFn: async ({ signal }) => (await apiClient.get<PageResponse<VehicleView>>(path(companyId), { params: cleanQuery({ page: 0, size: 10, ...params }), signal })).data,
  });
}
