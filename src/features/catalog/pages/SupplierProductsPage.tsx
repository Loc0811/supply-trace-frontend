import { useAuthStore } from '@core/auth/auth.store';
import { useCompanyQuery } from '@features/company';
import { supplierProducts } from '../api/products.api';
import { ProductCatalog } from '../components/ProductCatalog';
import { SupplierProductForm } from '../components/SupplierProductForm';

export function SupplierProductsPage() {
  const companyId = useAuthStore((state) => state.actor?.company?.companyId) ?? '';
  const company = useCompanyQuery(companyId);
  if (!companyId) return null;
  const name = company.data?.name ?? 'Công ty của bạn';
  const resource = supplierProducts(companyId);
  return <ProductCatalog key={companyId} title="Sản phẩm cung cấp" subtitle={`${name} / Danh sách sản phẩm của công ty.`}
    resource={resource} canManage extraColumn={{
      key: 'description', title: 'Mô tả', className: 'w-[32%] min-w-48',
      render: (item) => <span className="line-clamp-2 wrap-anywhere text-on-surface-variant">{item.description || '—'}</span>,
    }}>
    {(dialog) => <SupplierProductForm {...dialog} resource={resource} scopeName={name} />}
  </ProductCatalog>;
}
