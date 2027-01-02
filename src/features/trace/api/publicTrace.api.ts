import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { ApiError, parseApiError } from '@core/api/problem';
import type { PublicTraceView } from '../types';

const origin = import.meta.env.VITE_API_BASE_URL?.trim();
const base = origin ? origin.replace(/\/+$/, '') + '/api/v1' : '/api/v1';
export const publicCertificatePdfUrl = (token: string, certificateId: string) =>
  `${base}/public/trace/${encodeURIComponent(token)}/certificates/${encodeURIComponent(certificateId)}/pdf`;
export const publicProductImageUrl = (token: string) =>
  `${base}/public/trace/${encodeURIComponent(token)}/product-image`;
const tokenPattern = /^[A-Za-z0-9_-]{32,100}$/;
export const validTraceToken = (token: string) => tokenPattern.test(token);
export function traceTokenFromInput(input: string) {
  const value = input.trim();
  if (validTraceToken(value)) return value;
  try {
    const url = new URL(value, value.startsWith('/') ? window.location.origin : undefined);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null;
    return /^\/trace\/([A-Za-z0-9_-]{32,100})\/?$/.exec(url.pathname)?.[1] ?? null;
  } catch { return null; }
}
const text = z.string().nullable(), primitive = z.union([z.string(), z.number(), z.boolean(), z.null()]);
const certificate = z.object({ certificateId: z.string(), companyId: z.string(), scope: z.enum(['SUPPLY', 'TRANSPORT', 'DISTRIBUTION']).nullish(), name: z.string(), number: z.string(), issuer: z.string(), scopeDescription: text, validFrom: text, validUntil: text, revokedAtPublication: z.boolean(), revokedNow: z.boolean() });
const schema = z.object({
  token: z.string().regex(tokenPattern), revisionNumber: z.number().int().positive(), publishedAt: z.string(),
  names: z.object({ supplierCompanyName: text, carrierCompanyName: text, distributorCompanyName: text, workspaceName: text, supplierProductName: text, workspaceProductName: text, hasProductImage: z.boolean().optional().default(false) }),
  history: z.object({
    schemaVersion: z.number().int().positive(), batchCode: z.string(), supplierCompanyId: z.string(), carrierCompanyId: text, distributorCompanyId: z.string(), workspaceId: z.string(), supplierProductId: z.string(), workspaceProductId: z.string(),
    product: z.object({ nameAtPublication: z.string(), code: z.string(), specification: z.object({ grade: primitive.optional(), variety: primitive.optional(), origin: primitive.optional(), packaging: primitive.optional(), netWeight: primitive.optional(), ingredients: primitive.optional(), storageInstructions: primitive.optional(), certificationStandard: primitive.optional() }), unitCode: text, unitName: text }),
    productionCycle: z.object({ name: z.string(), productionType: z.string(), startedOn: text, endedOn: text }).nullable(),
    journals: z.array(z.object({ activityName: z.string(), occurredAt: z.string(), data: z.record(primitive) })),
    certificates: z.array(certificate), companyCertificates: z.array(certificate),
    transportation: z.array(z.object({ eventType: z.string(), areaNameSnapshot: text, occurredAt: z.string() })),
    receipt: z.object({ receivedAt: z.string(), receivedQuantity: z.number().positive(), unitCode: text }).nullable(),
  }),
});

export function publicTraceError(error: unknown) {
  const { status } = parseApiError(error);
  return status === 404 ? 'Mã không tồn tại hoặc đang tạm ngừng công bố.'
    : status === 429 ? 'Có nhiều lượt truy xuất. Vui lòng thử lại sau.'
    : status === 409 ? 'Thông tin vừa được cập nhật. Vui lòng tải lại.'
    : status === 503 ? 'Dịch vụ truy xuất đang bận. Vui lòng thử lại sau.' : 'Chưa tải được thông tin truy xuất. Vui lòng kiểm tra kết nối và thử lại.';
}
export function usePublicTrace(token: string) {
  return useQuery({ queryKey: ['public-trace', token], enabled: validTraceToken(token), retry: false, staleTime: 0, gcTime: 0, refetchOnWindowFocus: true,
    queryFn: async ({ signal }): Promise<PublicTraceView> => {
      const response = await fetch(`${base}/public/trace/${encodeURIComponent(token)}`, { signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' });
      if (!response.ok) throw new ApiError({ status: response.status, detail: 'Không tải được truy xuất.' });
      const parsed = schema.safeParse(await response.json());
      if (!parsed.success || parsed.data.token !== token) throw new Error('Dữ liệu truy xuất chưa hợp lệ.');
      return parsed.data;
    },
  });
}
