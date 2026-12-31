import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@core/api/client';
import type { PageResponse } from '@shared/types/common';
import type { TransportMarketTrip } from '../types';

export function useTransportMarket(companyId: string) {
  return useQuery({ queryKey: ['company', companyId, 'transport', 'market', 'trips'], enabled: !!companyId, retry: false,
    queryFn: async ({ signal }) => {
      const items = new Map<string, TransportMarketTrip>();
      for (let page = 0; page < 20; page++) {
        const { data } = await apiClient.get<PageResponse<TransportMarketTrip>>('/transport-market/trips', { signal, params: { page, size: 100 } });
        data.content.forEach((t) => items.set(t.tripId, t));
        if (page + 1 >= data.totalPages) return [...items.values()];
      }
      throw new Error('Chưa tải đầy đủ danh sách chuyến mở thầu.');
    },
  });
}
