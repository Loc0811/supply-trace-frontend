import { useParams } from 'react-router-dom';
import { FeaturePlaceholder } from '@shared/components/FeaturePlaceholder';

export function PublicTracePage() {
  const { token } = useParams<{ token: string }>();

  return (
    <div className="min-h-screen bg-surface p-4 md:p-8 flex justify-center">
      <FeaturePlaceholder
        title="Truy xuất nguồn gốc Công khai (Public QR)"
        description={`Trang công khai không yêu cầu đăng nhập cho token: ${token ?? '(chưa có)'}. Hiển thị Hybrid Snapshot (6.2), nhật ký đã duyệt, chứng nhận (kèm trạng thái thu hồi hiện tại) và mốc tỉnh/thành.`}
        sprint="FE Sprint 5"
        featurePath="src/features/trace/"
        endpoints={[
          'GET /api/v1/public/trace/{token}',
          'GET /api/v1/public/trace/{token}/qr',
        ]}
      />
    </div>
  );
}
