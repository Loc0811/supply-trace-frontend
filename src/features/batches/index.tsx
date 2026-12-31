import { FeaturePlaceholder } from '@shared/components/FeaturePlaceholder';

export { SupplierBatchesPage } from './pages/SupplierBatchesPage';
export { WorkspaceBatchesPage } from './pages/WorkspaceBatchesPage';
export { useWorkspaceBatches, useWorkspaceBatch } from './api/batches.api';
export type { BatchView } from './types';
export { batchStatuses } from './types';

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
