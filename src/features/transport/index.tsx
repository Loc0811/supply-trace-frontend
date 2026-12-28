import { FeaturePlaceholder } from '@shared/components/FeaturePlaceholder';

export function VehiclesPage() {
  return (
    <FeaturePlaceholder
      title="Đội xe Vận tải"
      description="Quản lý danh sách phương tiện thuộc công ty (chuẩn hóa biển số duy nhất theo công ty)."
      sprint="FE Sprint 4"
      featurePath="src/features/transport/"
      endpoints={['GET/POST /api/v1/companies/{companyId}/vehicles']}
    />
  );
}

export function TransportMarketPage() {
  return (
    <FeaturePlaceholder
      title="Sàn Đấu thầu Vận tải & Lời mời"
      description="Danh sách chuyến đang mở thầu hoặc mời trực tiếp cho đơn vị vận tải (bundle TRANSPORT), nộp/rút giá thầu."
      sprint="FE Sprint 4"
      featurePath="src/features/transport/"
      endpoints={[
        'GET /api/v1/transport/market',
        'GET /api/v1/transport/invitations',
        'POST /api/v1/trips/{tripId}/bids',
        'POST /api/v1/trips/{tripId}/invitations/{invitationId}/accept|reject',
      ]}
    />
  );
}

export function TripsPage() {
  return (
    <FeaturePlaceholder
      title="Quản lý Chuyến xe, Điều phối & Live GPS Map"
      description="Gom lô đa workspace, khóa manifest, chọn vận tải (INTERNAL / DIRECT / BIDDING), phân công xe/tài xế, bản đồ Leaflet + STOMP realtime (/ops & /workspace/{wsId})."
      sprint="FE Sprint 4"
      featurePath="src/features/transport/"
      endpoints={[
        'GET/POST /api/v1/trips',
        'POST /api/v1/trips/{tripId}/lock-manifest',
        'POST /api/v1/trips/{tripId}/assignments',
        'POST /api/v1/trips/{tripId}/start & /stops/{stopId}/arrive',
        'GET /api/v1/trips/{tripId}/latest-position & /events',
        'WS /ws → /topic/trips/{tripId}/ops | /topic/trips/{tripId}/workspace/{workspaceId}',
      ]}
    />
  );
}
