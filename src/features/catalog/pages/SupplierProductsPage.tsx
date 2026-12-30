import { useState } from 'react';
import { useAuthStore } from '@core/auth/auth.store';
import { useCompanyQuery } from '@features/company';
import { supplierProducts } from '../api/products.api';
import { ProductCatalog } from '../components/ProductCatalog';
import { SupplierProductForm } from '../components/SupplierProductForm';
import { SupplierMappingProposalDialog } from '../components/SupplierMappingProposalDialog';
import type { SupplierProduct } from '../types';

export function SupplierProductsPage() {
  const actor = useAuthStore((state) => state.actor);
  const companyId = actor?.company?.companyId ?? '';
  const hasSupply = actor?.bundles.includes('SUPPLY');
  const [proposal, setProposal] = useState<SupplierProduct | null>(null);
  const company = useCompanyQuery(companyId);
  if (!companyId) return null;
  const name = company.data?.name ?? 'Công ty của bạn';
  const resource = supplierProducts(companyId);
  return <>
    <ProductCatalog key={companyId} title="Sản phẩm cung cấp" subtitle={`${name} / Danh sách sản phẩm của công ty.`}
      resource={resource} canManage extraColumn={{
        key: 'description', title: 'Mô tả', className: 'w-[25%] min-w-40',
        render: (item) => <span className="line-clamp-2 wrap-anywhere text-on-surface-variant">{item.description || '—'}</span>,
      }}
      renderRowActions={(item) => hasSupply && item.status === 'ACTIVE' &&
        <button type="button" aria-label={`Gửi liên kết ${item.name}`} className="min-h-11 px-2 hover:underline"
          onClick={() => setProposal(item)}>Gửi liên kết</button>}>
      {(dialog) => <SupplierProductForm {...dialog} resource={resource} scopeName={name} />}
    </ProductCatalog>
    {hasSupply && proposal?.companyId === companyId &&
      <SupplierMappingProposalDialog product={proposal} onClose={() => setProposal(null)} />}
  </>;
}
