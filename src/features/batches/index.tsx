import { FeaturePlaceholder } from '@shared/components/FeaturePlaceholder';

export function SupplierBatchesPage() {
  return (
    <FeaturePlaceholder
      title="Chuẩn bị Lô hàng (Supplier)"
      description="Tạo lô cho đơn đã trúng thầu (đúng số lượng đặt 5.1), gắn chu kỳ sản xuất & chứng nhận hợp lệ, chốt sẵn sàng giao."
      sprint="FE Sprint 3"
      featurePath="src/features/batches/"
      endpoints={[
        'GET/POST /api/v1/companies/{companyId}/batches',
        'POST /api/v1/companies/{companyId}/batches/{batchId}/certificates',
        'POST /api/v1/companies/{companyId}/batches/{batchId}/ready',
      ]}
    />
  );
}

export function WorkspaceTracePublicationsPage() {
  return (
    <FeaturePlaceholder
      title="Công bố QR Truy xuất (Workspace)"
      description="Công bố, làm mới revision, tạm ngừng hoặc mở lại mã QR cho các lô đã chốt nhận hàng (status = RECEIVED, số lượng > 0)."
      sprint="FE Sprint 5"
      featurePath="src/features/batches/"
      endpoints={[
        'GET /api/v1/workspaces/{workspaceId}/batches/{batchId}/trace-publication',
        'POST /api/v1/workspaces/{workspaceId}/batches/{batchId}/trace-publication',
        'POST /api/v1/workspaces/{workspaceId}/batches/{batchId}/trace-publication/suspend|resume',
        'GET /api/v1/public/trace/{token}/qr',
      ]}
    />
  );
}
