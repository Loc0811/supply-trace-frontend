import { FeaturePlaceholder } from '@shared/components/FeaturePlaceholder';

export { LocationsPage } from './pages/LocationsPage';
export { useUnits } from './api/locations.api';

export function SupplierProductsPage() {
  return (
    <FeaturePlaceholder
      title="Sản phẩm Nhà cung cấp"
      description="Danh mục sản phẩm do công ty sản xuất/cung cấp kèm đơn vị chuẩn và thông số kỹ thuật."
      sprint="FE Sprint 2"
      featurePath="src/features/catalog/"
      endpoints={[
        'GET/POST /api/v1/companies/{companyId}/products',
        'PATCH /api/v1/companies/{companyId}/products/{productId}',
      ]}
    />
  );
}

export function WorkspaceProductsPage() {
  return (
    <FeaturePlaceholder
      title="Sản phẩm Workspace & Product Mapping"
      description="Danh mục sản phẩm của Workspace phân phối và quy trình đề xuất/duyệt ánh xạ sản phẩm Supplier ↔ Workspace."
      sprint="FE Sprint 2"
      featurePath="src/features/catalog/"
      endpoints={[
        'GET/POST /api/v1/workspaces/{workspaceId}/products',
        'GET/POST /api/v1/workspaces/{workspaceId}/product-mappings',
        'POST /api/v1/workspaces/{workspaceId}/product-mappings/{mappingId}/approve|reject',
      ]}
    />
  );
}
