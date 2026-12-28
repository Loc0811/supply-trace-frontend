import { FeaturePlaceholder } from '@shared/components/FeaturePlaceholder';

export function ReceivingPage() {
  return (
    <FeaturePlaceholder
      title="Nhận hàng, POD & Nhập kho"
      description="Xác nhận số lượng thực nhận (cho phép nhận thiếu hoặc 0kg — từ chối giao), đính kèm ảnh POD lên MinIO và tự động ghi sổ kho bất biến."
      sprint="FE Sprint 4"
      featurePath="src/features/receiving/"
      endpoints={[
        'POST /api/v1/workspaces/{workspaceId}/batches/{batchId}/receipt',
        'GET /api/v1/workspaces/{workspaceId}/inventory',
      ]}
    />
  );
}
