import { Users } from 'lucide-react';
import { Badge } from '@shared/components/Badge';
import { Button } from '@shared/components/Button';
import type { BundleCode } from '@shared/types/common';
import type { CompanyDiscoveryItem } from '../types';

const bundleLabels: Record<BundleCode, string> = { SUPPLY: 'Cung cấp', TRANSPORT: 'Vận chuyển', DISTRIBUTION: 'Phân phối' };
const relations = {
  PENDING: { label: 'Đang chờ duyệt', variant: 'warning' },
  ACTIVE: { label: 'Đã gia nhập', variant: 'success' },
  SUSPENDED: { label: 'Đang bị tạm khóa', variant: 'danger' },
} as const;

export function CompanyBundles({ bundles }: { bundles: BundleCode[] }) {
  return bundles.length ? <div className="flex flex-wrap gap-2">{bundles.map((code) => <Badge key={code} variant="neutral" size="sm">{bundleLabels[code]}</Badge>)}</div>
    : <span className="text-sm text-on-surface-variant">Chưa bật gói chức năng</span>;
}

export function CompanyJoinAction({ company, hasCompany, onJoin }: { company: CompanyDiscoveryItem; hasCompany: boolean; onJoin: () => void }) {
  const unavailable = company.relationStatus !== 'NONE' ? relations[company.relationStatus].label : hasCompany ? 'Bạn đã có công ty' : '';
  return <Button disabled={Boolean(unavailable)} onClick={onJoin} className="min-h-11 text-[13px]" aria-label={unavailable || `Gửi yêu cầu gia nhập ${company.name}`} aria-haspopup={unavailable ? undefined : 'dialog'}>{unavailable || 'Gửi yêu cầu gia nhập'}</Button>;
}

export function CompanyDiscoveryCard({ company, hasCompany, onView, onJoin }: {
  company: CompanyDiscoveryItem; hasCompany: boolean; onView: () => void; onJoin: () => void;
}) {
  return <article className="flex min-h-[220px] min-w-0 flex-col rounded-md border border-outline-variant bg-surface-container-low p-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0 flex-1 basis-48"><h3 className="break-words text-xl font-bold leading-6">{company.name}</h3>{company.taxCode && <p className="mt-2 break-words text-[13px] text-on-surface-variant">MST: {company.taxCode}</p>}</div>
      {company.relationStatus !== 'NONE' && <Badge variant={relations[company.relationStatus].variant}>{relations[company.relationStatus].label}</Badge>}
    </div>
    <div className="mt-5"><CompanyBundles bundles={company.bundles} /></div>
    <p className="mb-5 mt-4 flex items-center gap-2 text-[13px] text-on-surface-variant"><Users size={16} aria-hidden="true" />{company.memberCount} thành viên</p>
    <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant pt-3.5">
      <button type="button" onClick={onView} aria-label={`Xem thông tin ${company.name}`} aria-haspopup="dialog" className="min-h-11 text-left text-[13px] font-bold text-link hover:underline sm:min-h-9">Xem thông tin</button>
      <CompanyJoinAction company={company} hasCompany={hasCompany} onJoin={onJoin} />
    </div>
  </article>;
}
