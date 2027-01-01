import { ArrowDown, ArrowRight, CheckCircle2, FileText, Sprout, Store, Truck } from 'lucide-react';
import { formatDate, formatDateTime } from '@shared/utils/format';
import { publicCertificatePdfUrl } from '../api/publicTrace.api';
import type { PublicTraceView, TraceCertificate, TraceSection, TraceValue } from '../types';

const specificationLabels = { grade: 'Phân hạng', variety: 'Giống', origin: 'Xuất xứ', packaging: 'Đóng gói', netWeight: 'Khối lượng tịnh', ingredients: 'Thành phần', storageInstructions: 'Hướng dẫn bảo quản', certificationStandard: 'Tiêu chuẩn chứng nhận' } as const;
const productionTypes: Record<string, string> = { CROP: 'Trồng trọt', LIVESTOCK: 'Chăn nuôi', AQUACULTURE: 'Nuôi trồng thủy sản', PACKAGING_BATCH: 'Đóng gói' };
const eventLabels: Record<string, string> = { DEPARTED: 'Đã lấy hàng và khởi hành', PROVINCE_ENTERED: 'Đi qua tỉnh/thành', STOP_ARRIVED: 'Đã đến nơi nhận' };
const sensitiveField = /(price|cost|bid|phone|email|contact|staff|employee|driver|user|gps|latitude|longitude|coordinate|address|pod|token|secret)/i;
const hasValue = (value: TraceValue | undefined) => value != null && (typeof value !== 'string' || value.trim() !== '');
const valueText = (value: TraceValue | undefined) => typeof value === 'boolean' ? value ? 'Có' : 'Không' : String(value ?? '');

function Information({ values }: { values: [string, string][] }) {
  return <dl className="divide-y divide-outline-variant">{values.map(([label, value]) => <div key={label} className="flex flex-wrap items-start justify-between gap-3 py-4 first:pt-0 last:pb-0"><dt className="text-sm text-on-surface-variant">{label}</dt><dd className="min-w-0 text-sm font-semibold wrap-anywhere">{value}</dd></div>)}</dl>;
}
function certificateStatus(certificate: TraceCertificate) {
  const now = new Date(), today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const revoked = certificate.revokedNow || certificate.revokedAtPublication;
  const expired = !!certificate.validUntil && certificate.validUntil < today, future = !!certificate.validFrom && certificate.validFrom > today;
  return {
    label: revoked ? 'Đã thu hồi' : expired ? 'Hết hạn lịch sử' : future ? 'Chưa có hiệu lực' : 'Còn hiệu lực',
    className: revoked ? 'bg-red-50 text-error' : expired || future ? 'bg-surface-container-high text-on-surface-variant' : 'bg-emerald-50 text-emerald-800',
  };
}
function CertificateCard({ certificate, owner, token }: { certificate: TraceCertificate; owner: string; token: string }) {
  const status = certificateStatus(certificate);
  return <article className="space-y-3 rounded-md border border-outline-variant bg-white p-5">
    <h3 className="font-semibold wrap-anywhere">{certificate.name} • {certificate.number}</h3>
    <span className={'inline-block rounded-md px-2 py-1 text-xs font-semibold ' + status.className}>{status.label}</span>
    <p className="text-sm font-medium wrap-anywhere">{owner}</p>
    <p className="text-sm wrap-anywhere">{certificate.issuer}</p>{hasValue(certificate.scopeDescription) && <p className="text-sm text-on-surface-variant wrap-anywhere">{certificate.scopeDescription}</p>}
    <p className="text-sm">{formatDate(certificate.validFrom)} → {certificate.validUntil ? formatDate(certificate.validUntil) : 'Không thời hạn'}</p>
    <a href={publicCertificatePdfUrl(token, certificate.certificateId)} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-link hover:underline"><FileText size={17} className="shrink-0" aria-hidden="true" />Xem chứng chỉ (PDF)</a>
  </article>;
}
export function TraceParticipants({ trace }: { trace: PublicTraceView }) {
  const { names } = trace;
  const steps = [
    { label: 'Sản xuất & Cung cấp', name: names.supplierCompanyName, Icon: Sprout },
    { label: 'Vận chuyển', name: names.carrierCompanyName, Icon: Truck },
    { label: 'Phân phối', name: names.distributorCompanyName, Icon: Store },
  ];
  return <section className="space-y-5 rounded-md border border-outline-variant bg-white p-5 sm:p-6">
    <h2 className="text-lg font-semibold">Chuỗi đơn vị tham gia</h2>
    <ol className="grid gap-6 md:grid-cols-3">{steps.map(({ label, name, Icon }, index) => <li key={label} className="relative min-w-0 space-y-3 rounded-md bg-surface p-4">
      <Icon size={26} className="text-link" aria-hidden="true" /><p className="text-sm text-on-surface-variant">{label}</p><p className="font-semibold wrap-anywhere">{name?.trim() || 'Chưa ghi nhận'}</p>
      {index === 2 && hasValue(names.workspaceName) && <p className="text-xs text-on-surface-variant wrap-anywhere">{names.workspaceName}</p>}
      {index < steps.length - 1 && <><ArrowRight size={20} aria-hidden="true" className="absolute top-1/2 -right-5 z-1 hidden -translate-y-1/2 text-link md:block" /><ArrowDown size={20} aria-hidden="true" className="absolute -bottom-6 left-1/2 -translate-x-1/2 text-link md:hidden" /></>}
    </li>)}</ol>
  </section>;
}

export function TraceSections({ trace, section }: { trace: PublicTraceView; section: TraceSection }) {
  const { history: h, names } = trace;
  const supplyCertificates = h.certificates.filter((c) => c.scope == null || c.scope === 'SUPPLY');
  const productionType = h.productionCycle ? productionTypes[h.productionCycle.productionType] ?? h.productionCycle.productionType : null;
  if (section === 'overview') {
    const productValues: [string, string][] = [
      ['Tên sản phẩm', names.workspaceProductName || names.supplierProductName || h.product.nameAtPublication],
      ['Mã sản phẩm', h.product.code], ['Đơn vị tính', h.product.unitName || h.product.unitCode || ''],
      ...Object.entries(specificationLabels).filter(([key]) => hasValue(h.product.specification[key as keyof typeof specificationLabels])).map(([key, label]): [string, string] => [label, valueText(h.product.specification[key as keyof typeof specificationLabels])]),
    ].filter(([, value]) => hasValue(value)) as [string, string][];
    return <div className="space-y-5">
      <div className="grid items-start gap-5 lg:grid-cols-2">
      <section className="space-y-5 rounded-md border border-outline-variant bg-white p-5 sm:p-6"><h2 className="text-lg font-semibold">Thông tin sản phẩm</h2>{productValues.length ? <Information values={productValues} /> : <p className="text-sm text-on-surface-variant">Sản phẩm chưa khai báo thông tin chi tiết.</p>}</section>
      <section className="space-y-5 rounded-md border border-outline-variant bg-white p-5 sm:p-6"><h2 className="text-lg font-semibold">Chu kỳ sản xuất</h2>{h.productionCycle ? <Information values={[
        ['Tên chu kỳ', h.productionCycle.name], ['Loại hình sản xuất', productionType ?? 'Chưa ghi nhận'], ['Đơn vị sản xuất', names.supplierCompanyName || 'Chưa ghi nhận'],
        ['Bắt đầu', formatDate(h.productionCycle.startedOn)], ['Kết thúc', h.productionCycle.endedOn ? formatDate(h.productionCycle.endedOn) : 'Đang thực hiện'],
      ]} /> : <p className="text-sm text-on-surface-variant">Chưa có thông tin chu kỳ trong bản công bố.</p>}</section>
      </div>
      <section className="space-y-5 rounded-md border border-outline-variant bg-white p-5 sm:p-6"><h2 className="text-lg font-semibold">Nhật ký sản xuất</h2>
        {h.journals.length ? <ol>{h.journals.map((journal, index) => <li key={index} className="relative ml-2 border-l border-outline-variant pb-6 pl-6 last:border-transparent last:pb-0"><span aria-hidden="true" className="absolute top-1 -left-1.5 size-3 rounded-full border-2 border-white bg-primary" /><h3 className="font-semibold wrap-anywhere">{journal.activityName}</h3><p className="mt-1 text-sm text-on-surface-variant">{formatDateTime(journal.occurredAt)}</p>
          <dl className="mt-3 space-y-2 text-sm">{Object.entries(journal.data).filter(([key, value]) => !sensitiveField.test(key) && hasValue(value)).map(([key, value]) => <div key={key} className="grid gap-1 sm:grid-cols-2"><dt className="text-on-surface-variant wrap-anywhere">{key}</dt><dd className="wrap-anywhere">{valueText(value)}</dd></div>)}</dl>
        </li>)}</ol> : <p className="text-sm text-on-surface-variant">Chưa có hoạt động được công bố.</p>}
      </section>
    </div>;
  }
  if (section === 'transportation') {
    const milestones = [
      ...h.transportation.map((event) => ({ title: eventLabels[event.eventType] ?? 'Mốc hành trình', place: event.areaNameSnapshot, at: event.occurredAt, received: false })),
      ...(h.receipt?.receivedAt ? [{ title: 'Đã kiểm nhận tại đơn vị phân phối', place: null, at: h.receipt.receivedAt, received: true }] : []),
    ];
    return <section className="space-y-5 rounded-md border border-outline-variant bg-white p-5 sm:p-6"><h2 className="text-lg font-semibold">Các mốc hành trình</h2>
      {milestones.length ? <ol>{milestones.map((event, index) => <li key={index} className="relative ml-2 border-l border-outline-variant pb-6 pl-6 last:border-transparent last:pb-0">
        {event.received ? <CheckCircle2 size={20} aria-hidden="true" className="absolute top-0 -left-2.5 rounded-full bg-white text-emerald-700" /> : <span aria-hidden="true" className="absolute top-1 -left-1.5 size-3 rounded-full border-2 border-white bg-primary" />}
        <h3 className={'font-semibold ' + (event.received ? 'text-emerald-800' : '')}>{event.title}</h3>{event.place && <p className="mt-1 text-sm wrap-anywhere">{event.place}</p>}<p className="mt-1 text-sm text-on-surface-variant">{formatDateTime(event.at)}</p>
      </li>)}</ol> : <p className="text-sm text-on-surface-variant">Chưa có mốc hành trình trong bản công bố.</p>}
    </section>;
  }
  const companyScope = (certificate: TraceCertificate) => {
    if (certificate.scope != null) return certificate.scope;
    const carrier = certificate.companyId === h.carrierCompanyId, distributor = certificate.companyId === h.distributorCompanyId;
    return carrier === distributor ? null : carrier ? 'TRANSPORT' : 'DISTRIBUTION';
  };
  const companyName = (id: string) => id === h.supplierCompanyId ? names.supplierCompanyName : id === h.carrierCompanyId ? names.carrierCompanyName : id === h.distributorCompanyId ? names.distributorCompanyName : null;
  const groups = [
    { title: 'Chứng nhận sản xuất & lô hàng', role: 'Nhà cung cấp', scope: 'SUPPLY', certificates: supplyCertificates, empty: 'Chưa có chứng nhận sản xuất và lô hàng trong bản công bố này.' },
    { title: 'Chứng nhận vận chuyển', role: 'Đơn vị vận chuyển', scope: 'TRANSPORT', certificates: h.companyCertificates.filter((c) => companyScope(c) === 'TRANSPORT'), empty: 'Đơn vị vận chuyển chưa đính kèm chứng nhận riêng.' },
    { title: 'Chứng nhận phân phối', role: 'Đơn vị phân phối', scope: 'DISTRIBUTION', certificates: h.companyCertificates.filter((c) => companyScope(c) === 'DISTRIBUTION'), empty: 'Đơn vị phân phối chưa đính kèm chứng nhận riêng.' },
  ];
  const unclassified = h.companyCertificates.filter((c) => companyScope(c) === null);
  return <div className="space-y-6">
    {groups.map((group) => <section key={group.scope} className="space-y-4"><h2 className="text-lg font-semibold">{group.title}</h2>{group.certificates.length
      ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{group.certificates.map((c, index) => <CertificateCard key={c.certificateId + ':' + index} token={trace.token} certificate={c} owner={group.role + ': ' + ((group.scope === 'SUPPLY' ? names.supplierCompanyName : companyName(c.companyId)) || 'Chưa ghi nhận')} />)}</div>
      : <p className="text-sm text-on-surface-variant">{group.empty}</p>}</section>)}
    {!!unclassified.length && <p role="status" className="text-sm text-on-surface-variant">{unclassified.length} chứng nhận trong bản công bố cũ chưa đủ thông tin để phân loại phạm vi.</p>}
  </div>;
}
