import { useEffect, useState } from 'react';
import { Link2 } from 'lucide-react';
import { useParams } from 'react-router-dom';
import { useAuthStore } from '@core/auth/auth.store';
import { useUiStore } from '@core/ui/ui.store';
import { Button, IconButton } from '@shared/components';
import { useUnits } from '../api/locations.api';
import { workspaceProducts } from '../api/products.api';
import { ProductCatalog } from '../components/ProductCatalog';
import { WorkspaceProductForm } from '../components/WorkspaceProductForm';
import { ProductMappingList } from '../components/ProductMappingList';
import { WorkspaceProductMappingsDialog } from '../components/WorkspaceProductMappingsDialog';
import type { WorkspaceProduct } from '../types';

function useWorkspaceCatalogAccess() {
  const { workspaceId } = useParams();
  const actor = useAuthStore((state) => state.actor);
  const hasWorkspacePermission = useAuthStore((state) => state.hasWorkspacePermission);
  const companyId = actor?.company?.companyId;
  const workspace = actor?.workspaces.find((item) => item.id === workspaceId);

  return {
    companyId,
    workspace,
    canManageProduct: Boolean(workspaceId && hasWorkspacePermission(workspaceId, 'WORKSPACE:product.manage')),
    canReviewMapping: Boolean(workspaceId && hasWorkspacePermission(workspaceId, 'WORKSPACE:mapping.approve')),
    canRequestMapping: Boolean(workspaceId && hasWorkspacePermission(workspaceId, 'WORKSPACE:mapping.request')),
  };
}

export function ProductMappingsPage() {
  const { companyId, workspace, canReviewMapping, canRequestMapping } = useWorkspaceCatalogAccess();
  if (!companyId || !workspace) return null;
  return <ProductMappingList key={`${companyId}:${workspace.id}`} companyId={companyId} workspaceId={workspace.id}
    workspaceName={workspace.name} hasSupply={canRequestMapping} canReview={canReviewMapping} />;
}

export function WorkspaceProductsPage() {
  const { companyId, workspace, canManageProduct, canReviewMapping } = useWorkspaceCatalogAccess();
  const [linkedProduct, setLinkedProduct] = useState<WorkspaceProduct | null>(null);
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
      resource={resource} canManage={canManageProduct && !!units.data}
      renderRowActions={(item) => (
        <IconButton label="Xem sản phẩm đã liên kết" variant="neutral" type="button" onClick={() => setLinkedProduct(item)}>
          <Link2 aria-hidden="true" />
        </IconButton>
      )}
      extraColumn={{ key: 'unitId', title: 'Đơn vị', className: 'w-[15%] min-w-24',
        render: (item) => codes.get(item.unitId) ?? (units.isPending ? 'Đang tải…' : '—') }}>
      {(dialog) => <WorkspaceProductForm {...dialog} resource={resource} scopeName={workspace.name} units={units.data ?? []} />}
    </ProductCatalog>
    {linkedProduct && (
      <WorkspaceProductMappingsDialog
        scope={{ companyId, workspaceId: workspace.id }}
        product={linkedProduct}
        canReview={canReviewMapping}
        onClose={() => setLinkedProduct(null)}
      />
    )}
  </>;
}
