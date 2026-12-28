import { FeaturePlaceholder } from '@shared/components/FeaturePlaceholder';

export function LocationsPage() {
  return (
    <FeaturePlaceholder
      title="Địa điểm & Kho bãi"
      description="Quản lý danh sách kho lấy hàng / kho nhận hàng kèm tọa độ bản đồ phục vụ định tuyến chuyến xe."
      sprint="FE Sprint 2"
      featurePath="src/features/catalog/"
      endpoints={[
        'GET /api/v1/companies/{companyId}/locations',
        'POST /api/v1/companies/{companyId}/locations',
        'GET /api/v1/units',
      ]}
    />
  );
}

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
