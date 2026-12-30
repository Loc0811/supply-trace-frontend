import { useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { useAuthStore } from '@core/auth/auth.store';
import { useUiStore } from '@core/ui/ui.store';
import { useWorkspaceList } from '@features/workspaces';
import { Button, LoadingSpinner } from '@shared/components';
import { useUnits } from '../api/locations.api';
import { workspaceProducts } from '../api/products.api';
import { ProductCatalog } from '../components/ProductCatalog';
import { WorkspaceProductForm } from '../components/WorkspaceProductForm';
import { ProductMappingList } from '../components/ProductMappingList';

function useWorkspaceCatalogAccess() {
  const { workspaceId } = useParams();
  const actor = useAuthStore((state) => state.actor);
  const companyId = actor?.company?.companyId;
  const workspace = actor?.workspaces.find((item) => item.id === workspaceId);
  const workspaces = useWorkspaceList(companyId ?? '');
  const isOwner = workspaces.isSuccess && workspaces.data.some((item) =>
    item.id === workspaceId && item.ownerCompanyId === companyId);
  useEffect(() => {
    if (workspaces.error) useUiStore.getState().toastError('Không tải được thông tin không gian.');
  }, [workspaces.error]);

  return {
    companyId, workspace, workspaces,
    canManage: isOwner && !!actor?.bundles.includes('DISTRIBUTION'),
    hasSupply: !!actor?.bundles.includes('SUPPLY'),
  };
}

export function ProductMappingsPage() {
  const { companyId, workspace, workspaces, canManage, hasSupply } = useWorkspaceCatalogAccess();
  if (!companyId || !workspace) return null;
  if (workspaces.isPending) return <LoadingSpinner label="Đang tải không gian..." />;
  if (workspaces.isError) return <Button variant="secondary" onClick={() => void workspaces.refetch()}>Tải lại thông tin không gian</Button>;
  return <ProductMappingList key={`${companyId}:${workspace.id}`} companyId={companyId} workspaceId={workspace.id}
    workspaceName={workspace.name} hasSupply={hasSupply} canReview={canManage} />;
}

export function WorkspaceProductsPage() {
  const { companyId, workspace, workspaces, canManage } = useWorkspaceCatalogAccess();
  const units = useUnits();
  useEffect(() => {
    if (units.error) useUiStore.getState().toastError('Không tải được danh sách đơn vị tính.');
  }, [units.error]);

  if (!companyId || !workspace) return null;
  const resource = workspaceProducts(companyId, workspace.id);
  const codes = new Map(units.data?.map((unit) => [unit.id, unit.code]));
  return <>
    {workspaces.isError && <Button variant="secondary" className="mb-4" onClick={() => void workspaces.refetch()}>Tải lại thông tin không gian</Button>}
    {units.isError && <Button variant="secondary" className="mb-4" onClick={() => void units.refetch()}>Tải lại đơn vị tính</Button>}
    <ProductCatalog key={`${companyId}:${workspace.id}`} title="Sản phẩm không gian"
      subtitle={`${workspace.name} / Danh mục dùng cho đặt và nhận hàng.`}
      resource={resource} canManage={canManage && !!units.data}
      extraColumn={{ key: 'unitId', title: 'Đơn vị', className: 'w-[15%] min-w-24',
        render: (item) => codes.get(item.unitId) ?? (units.isPending ? 'Đang tải…' : '—') }}>
      {(dialog) => <WorkspaceProductForm {...dialog} resource={resource} scopeName={workspace.name} units={units.data ?? []} />}
    </ProductCatalog>
  </>;
}
