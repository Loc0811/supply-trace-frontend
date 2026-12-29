import { Sprout, Store, Truck } from 'lucide-react';
import { LoadingSpinner } from '@shared/components/LoadingSpinner';
import type { BundleCode } from '@shared/types/common';
import type { CompanyBundle } from '../types';
import { CompanyQueryError } from './CompanyQueryError';

export const BUSINESS_BUNDLES = [
  { code: 'DISTRIBUTION', label: 'Phân phối', description: 'Đặt hàng, nhận hàng và công bố mã QR.', icon: Store },
  { code: 'TRANSPORT', label: 'Vận tải', description: 'Quản lý xe và điều phối tài xế.', icon: Truck },
  { code: 'SUPPLY', label: 'Cung cấp', description: 'Quản lý sản xuất, chào giá và chuẩn bị lô hàng.', icon: Sprout },
] as const;

interface BundleSettingsProps {
  bundles: CompanyBundle[] | undefined;
  draft: Partial<Record<BundleCode, boolean>>;
  loading: boolean;
  error: unknown;
  disabled: boolean;
  onRetry: () => void;
  onChange: (code: BundleCode, enabled: boolean) => void;
}

export function BundleSettings({ bundles, draft, loading, error, disabled, onRetry, onChange }: BundleSettingsProps) {
  return <section aria-labelledby="company-bundles-title" className="border-t border-outline-variant pt-7">
    <h3 id="company-bundles-title" className="text-lg font-bold">Gói chức năng</h3>
    <p className="mt-2 text-sm text-on-surface-variant">Các thay đổi chỉ được áp dụng khi bấm Lưu thay đổi.</p>
    {loading ? <LoadingSpinner label="Đang tải gói chức năng..." /> : error ? <div className="mt-4"><CompanyQueryError error={error} onRetry={onRetry} /></div> :
      <div className="mt-3 divide-y divide-outline-variant">
        {BUSINESS_BUNDLES.map(({ code, label, description, icon: Icon }) => {
          const bundle = bundles?.find((item) => item.code === code);
          const enabled = draft[code] ?? bundle?.enabled ?? false;
          const changed = Boolean(bundle) && enabled !== bundle?.enabled;
          return <div key={code} className="flex flex-wrap items-center gap-4 py-5">
            <Icon size={22} className="shrink-0 text-link" aria-hidden="true" />
            <div className="min-w-0 flex-1 basis-40"><h4 className="font-bold">{label}</h4><p className="mt-2 text-sm leading-6 text-on-surface-variant">{description}</p></div>
            <span className="text-sm text-on-surface-variant">{bundle ? changed ? enabled ? 'Sẽ bật' : 'Sẽ tắt' : enabled ? 'Đang bật' : 'Đang tắt' : 'Chưa có dữ liệu'}</span>
            <button type="button" role="switch" aria-checked={enabled} aria-label={`Gói ${label}`}
              disabled={!bundle || disabled}
              onClick={() => {
                if (bundle && !disabled) onChange(code, !enabled);
              }}
              className="grid min-h-11 min-w-14 place-items-center rounded-md disabled:cursor-not-allowed disabled:opacity-60">
              <span className={`flex h-[27px] w-[52px] items-center rounded-full p-[3px] transition-colors ${enabled ? 'bg-primary' : 'bg-surface-container-highest'}`}><span className={`size-[21px] rounded-full bg-surface-container-low transition-transform ${enabled ? 'translate-x-[25px]' : ''}`} /></span>
            </button>
          </div>;
        })}
      </div>}
  </section>;
}
