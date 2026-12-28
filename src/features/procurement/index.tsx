import { FeaturePlaceholder } from '@shared/components/FeaturePlaceholder';

export function SupplyOrdersPage() {
  return (
    <FeaturePlaceholder
      title="Đơn cung cấp & Đấu thầu Nhà cung cấp"
      description="Tạo đơn (DIRECT / BIDDING, SUPPLIER_ARRANGED / BUYER_PICKUP), phiên báo giá đa vòng, chọn hoặc thu hồi nhà cung cấp trúng thầu."
      sprint="FE Sprint 3"
      featurePath="src/features/procurement/"
      endpoints={[
        'GET/POST /api/v1/workspaces/{workspaceId}/supply-orders',
        'POST /api/v1/workspaces/{workspaceId}/supply-orders/{orderId}/bidding/open|close',
        'POST /api/v1/workspaces/{workspaceId}/supply-orders/{orderId}/bids',
        'POST /api/v1/workspaces/{workspaceId}/supply-orders/{orderId}/awards',
      ]}
    />
  );
}
