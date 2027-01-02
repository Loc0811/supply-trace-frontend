import { useAuthStore } from '@core/auth/auth.store';
import { useCompanyQuery } from '@features/company';
import { IconButton } from '@shared/components/IconButton';
import { Link2 } from 'lucide-react';
import { useState } from 'react';
import { supplierProducts } from '../api/products.api';
import { ProductCatalog } from '../components/ProductCatalog';
import { SupplierMappingProposalDialog } from '../components/SupplierMappingProposalDialog';
import { SupplierProductForm } from '../components/SupplierProductForm';
import type { SupplierProduct } from '../types';

export function SupplierProductsPage() {
  const actor = useAuthStore((state) => state.actor);
  const canManage = useAuthStore((state) => state.hasCompanyPermission('COMPANY:supplier_product.manage'));
  const companyId = actor?.company?.companyId ?? '';
  const hasSupply = actor?.bundles.includes('SUPPLY');
  const canProposeMapping = Boolean(hasSupply && actor?.workspaces.some((w) => w.permissions?.includes('WORKSPACE:mapping.request')));
  const [proposal, setProposal] = useState<SupplierProduct | null>(null);
  const company = useCompanyQuery(companyId);
  if (!companyId) return null;
  const name = company.data?.name ?? 'Công ty của bạn';
  const resource = supplierProducts(companyId);
  return <>
    <ProductCatalog key={companyId} title="Sản phẩm cung cấp" subtitle={`${name} / Danh sách sản phẩm của công ty.`}
      resource={resource} canManage={canManage} extraColumn={{
        key: 'description', title: 'Mô tả', className: 'w-[25%] min-w-40',
        render: (item) => <span className="line-clamp-2 wrap-anywhere text-on-surface-variant">{item.description || '—'}</span>,
      }}
      renderRowActions={(item) => canProposeMapping && item.status === 'ACTIVE' &&
        <IconButton label={"Gửi liên kết sản phẩm"} variant="neutral" type="button" onClick={() => setProposal(item)}><Link2 aria-hidden="true" /></IconButton>}>
      {(dialog) => <SupplierProductForm {...dialog} resource={resource} scopeName={name} />}
    </ProductCatalog>
    {canProposeMapping && proposal?.companyId === companyId &&
      <SupplierMappingProposalDialog product={proposal} onClose={() => setProposal(null)} />}
  </>;
}
