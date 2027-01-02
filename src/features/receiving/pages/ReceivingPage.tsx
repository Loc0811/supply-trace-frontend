import { useAuthStore } from '@core/auth/auth.store';
import { useParams } from 'react-router-dom';
import { InventoryLedger } from '../components/InventoryLedger';
import type { ReceivingScope } from '../types';

export function ReceivingPage() {
  const { workspaceId } = useParams();
  const companyId = useAuthStore((s) => s.actor?.company?.companyId);
  return companyId && workspaceId ? <Receiving key={companyId + workspaceId} scope={{ companyId, workspaceId }} /> : null;
}

function Receiving({ scope }: { scope: ReceivingScope }) {
  const canViewInventory = useAuthStore((s) => s.hasWorkspacePermission(scope.workspaceId, 'WORKSPACE:inventory.view'));
  return (
    <>
      <header className="mb-6">
        <h1 className="text-3xl font-bold">Sổ nhập và tổng hợp</h1>
        <p className="mt-3 text-sm text-on-surface-variant">
          Dữ liệu trong phạm vi không gian của bạn. Phiếu đã chốt và sổ nhập kho không thể sửa hoặc xóa.
        </p>
      </header>
      {canViewInventory ? (
        <InventoryLedger scope={scope} />
      ) : (
        <p role="status" className="rounded-md border border-outline-variant bg-white p-6 text-sm text-on-surface-variant">
          Bạn không có quyền xem sổ nhập và tổng hợp kho.
        </p>
      )}
    </>
  );
}
