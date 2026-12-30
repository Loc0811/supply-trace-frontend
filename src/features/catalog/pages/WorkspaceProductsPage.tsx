import { useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { useAuthStore } from '@core/auth/auth.store';
import { useUiStore } from '@core/ui/ui.store';
import { Button } from '@shared/components';
import { useUnits } from '../api/locations.api';
import { workspaceProducts } from '../api/products.api';
import { ProductCatalog } from '../components/ProductCatalog';
import { WorkspaceProductForm } from '../components/WorkspaceProductForm';

export function WorkspaceProductsPage() {
  const { workspaceId } = useParams();
  const actor = useAuthStore((state) => state.actor);
  const companyId = actor?.company?.companyId;
  const workspace = actor?.workspaces.find((item) => item.id === workspaceId);
  const units = useUnits();
  useEffect(() => {
    if (units.error) useUiStore.getState().toastError('Không tải được danh sách đơn vị tính.');
  }, [units.error]);

  if (!companyId || !workspace) return null;
  const resource = workspaceProducts(companyId, workspace.id);
  const codes = new Map(units.data?.map((unit) => [unit.id, unit.code]));
  return <>
    {units.isError && <Button variant="secondary" className="mb-4" onClick={() => void units.refetch()}>Tải lại đơn vị tính</Button>}
    <ProductCatalog key={`${companyId}:${workspace.id}`} title="Sản phẩm không gian"
      subtitle={`${workspace.name} / Danh mục dùng cho đặt và nhận hàng.`}
      resource={resource} canManage={actor.bundles.includes('DISTRIBUTION') && !!units.data}
      extraColumn={{ key: 'unitId', title: 'Đơn vị', className: 'w-[15%] min-w-24',
        render: (item) => codes.get(item.unitId) ?? (units.isPending ? 'Đang tải…' : '—') }}>
      {(dialog) => <WorkspaceProductForm {...dialog} resource={resource} scopeName={workspace.name} units={units.data ?? []} />}
    </ProductCatalog>
  </>;
}
