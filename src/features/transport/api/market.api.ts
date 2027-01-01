import { cleanQuery } from '@shared/utils/listQuery';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@core/api/client';
import type { PageResponse } from '@shared/types/common';
import type { TransportMarketTrip } from '../types';

export function useTransportMarket(companyId: string, q = '', page = 0) {
 return useQuery({queryKey: ['company', companyId, 'transport', 'market', q, page], enabled: !!companyId, retry: false,
 queryFn: async ({ signal }) => (await apiClient.get<PageResponse<TransportMarketTrip>>('/transport-market/trips', { signal, params: cleanQuery({ q, page, size: 10 }) })).data });
}
