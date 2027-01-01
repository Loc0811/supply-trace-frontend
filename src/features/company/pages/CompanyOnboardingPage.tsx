import { useCallback, useEffect, useRef, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@core/auth/auth.store';
import { getSessionVersion } from '@core/api/tokens';
import { useUiStore } from '@core/ui/ui.store';
import { Button } from '@shared/components/Button';
import { Input } from '@shared/components/Input';
import { LoadingSpinner } from '@shared/components/LoadingSpinner';
import { Pagination } from '@shared/components/Pagination';
import { companyDiscoveryKeys, useCompanyDiscovery, useMyCompanyJoinRequests } from '../api/company.api';
import { companyError } from '../api/company.errors';
import { useCompanyContext } from '../api/useCompanyContext';
import { CreateCompanyForm } from '../components/CreateCompanyForm';
import { JoinCompanyForm } from '../components/JoinCompanyForm';
import { CompanyDiscoveryCard } from '../components/CompanyDiscoveryCard';
import { CompanyInfoDialog } from '../components/CompanyInfoDialog';
import { CompanyQueryError } from '../components/CompanyQueryError';
import { CompanySentRequests } from '../components/CompanySentRequests';
import type { CompanyDiscoveryItem } from '../types';

export function CompanyOnboardingPage() {
  const actor = useAuthStore((state) => state.actor);
  const userId = actor?.user.id ?? '';
  const hasCompany = Boolean(actor?.company);
  const [params, setParams] = useSearchParams();
  const creating = params.get('mode') === 'create' && !hasCompany;
  const [draft, setDraft] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [requestsOpen, setRequestsOpen] = useState(false);
  const [requestsPage, setRequestsPage] = useState(0);
  const [joinTarget, setJoinTarget] = useState<CompanyDiscoveryItem | null>(null);
  const [selectedInfo, setSelectedInfo] = useState<CompanyDiscoveryItem | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const checking = useRef(false);
  const syncing = useRef<Promise<boolean> | null>(null);
  const attemptedSync = useRef(new Set<string>());
  const queryClient = useQueryClient();
  const query = useCompanyDiscovery(search, page);
  const requests = useMyCompanyJoinRequests(requestsPage, requestsOpen);
  const refreshContext = useCompanyContext();
  const syncContext = useCallback(() => {
    if (!syncing.current) syncing.current = refreshContext().finally(() => { syncing.current = null; });
    return syncing.current;
  }, [refreshContext]);
  const items = query.data?.content ?? [];
  const info = items.find((item) => item.id === selectedInfo?.id) ?? selectedInfo;

  useEffect(() => {
    if (query.data && page > Math.max(0, query.data.totalPages - 1)) setPage(Math.max(0, query.data.totalPages - 1));
  }, [query.data, page]);
  useEffect(() => {
    if (requests.data && requestsPage > Math.max(0, requests.data.totalPages - 1)) setRequestsPage(Math.max(0, requests.data.totalPages - 1));
  }, [requests.data, requestsPage]);
  useEffect(() => {
    if (hasCompany) return;
    const signals = [
      ...(query.isError || query.isFetching ? [] : query.data?.content.filter((item) => item.relationStatus === 'ACTIVE').map((item) => `company:${item.id}`) ?? []),
      ...(requests.isError || requests.isFetching ? [] : requests.data?.content.filter((item) => item.status === 'APPROVED').map((item) => `request:${item.id}`) ?? []),
    ].filter((key) => !attemptedSync.current.has(key));
    if (!signals.length) return;
    signals.forEach((key) => attemptedSync.current.add(key));
    const version = getSessionVersion();
    void syncContext().catch((error: unknown) => {
      if (version === getSessionVersion() && useAuthStore.getState().actor?.user.id === userId) useUiStore.getState().toastError(companyError(error, 'Chưa thể đồng bộ công ty. Vui lòng kiểm tra lại trạng thái trong Yêu cầu đã gửi.'));
    });
  }, [hasCompany, query.data, query.isError, query.isFetching, requests.data, requests.isError, requests.isFetching, syncContext, userId]);

  const checkStatus = async () => {
    if (checking.current) return;
    checking.current = true;
    setRefreshing(true);
    const version = getSessionVersion();
    try {
      await Promise.all([
        requests.refetch({ throwOnError: true }),
        queryClient.invalidateQueries({ queryKey: companyDiscoveryKeys.discover(userId) }, { throwOnError: true, cancelRefetch: false }),
        ...(!useAuthStore.getState().actor?.company ? [syncContext()] : []),
      ]);
    } catch (error) {
      if (version === getSessionVersion() && useAuthStore.getState().actor?.user.id === userId) useUiStore.getState().toastError(companyError(error, 'Chưa thể kiểm tra trạng thái. Vui lòng thử lại.'));
    } finally {
      checking.current = false;
      if (version === getSessionVersion()) setRefreshing(false);
    }
  };

  return <div>
    <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <div><h1 className="text-3xl font-bold">Tìm công ty</h1><p className="mt-3 text-[15px] text-on-surface-variant">{hasCompany ? 'Khám phá thông tin công ty. Mỗi tài khoản chỉ thuộc một công ty.' : 'Tìm nơi bạn làm việc để gửi yêu cầu gia nhập. Mỗi tài khoản chỉ thuộc một công ty.'}</p>{hasCompany && <Link to="/home/company" className="mt-2 inline-block text-sm font-semibold text-link hover:underline">Xem công ty của bạn</Link>}</div>
      <div className="flex flex-wrap gap-3">
        <Button variant="secondary" className="min-h-11" aria-haspopup="dialog" aria-expanded={requestsOpen} aria-controls={requestsOpen ? 'company-sent-requests-dialog' : undefined} onClick={() => { setRequestsPage(0); setRequestsOpen(true); }}>Yêu cầu đã gửi</Button>
        {!hasCompany && <Button onClick={() => setParams({ mode: 'create' })} className="min-h-11" aria-haspopup="dialog"><Plus size={18} aria-hidden="true" />Tạo công ty</Button>}
      </div>
    </header>
    <form role="search" aria-label="Tìm kiếm công ty" onSubmit={(event) => {
      event.preventDefault();
      const value = draft.trim();
      const next = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value) ? value.toLowerCase() : value;
      if (next === search && page === 0) void query.refetch();
      setPage(0); setSearch(next);
    }} className="grid min-w-0 gap-4 rounded-md border border-outline-variant bg-surface-container-low p-5 sm:grid-cols-[minmax(0,1fr)_138px]">
      <div className="relative min-w-0"><Input type="search" aria-label="Tên công ty, mã số thuế hoặc mã UUID công ty" placeholder="Nhập tên công ty, mã số thuế hoặc mã UUID công ty" maxLength={254} value={draft} onChange={(event) => setDraft(event.target.value)} className="min-h-11! py-2.5! ps-11 text-sm!" /><Search size={18} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-3.5 text-on-surface-variant" /></div>
      <Button type="submit" className="min-h-11">Tìm kiếm</Button>
    </form>
    <section aria-labelledby="company-discovery-heading" className="mt-5">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-2"><h2 id="company-discovery-heading" className="text-xl font-bold">{search ? 'Kết quả tìm kiếm' : 'Công ty tiêu biểu'}</h2><p role="status" className="text-[13px] text-on-surface-variant">{query.isPending ? 'Đang tải…' : query.isError ? 'Chưa tải được dữ liệu' : `${query.data.totalElements} công ty`}</p></div>
      {query.isPending ? <LoadingSpinner label="Đang tìm công ty..." /> : query.isError ? <CompanyQueryError error={query.error} onRetry={() => void query.refetch()} />
        : <>{items.length ? <div className="grid min-w-0 gap-6 xl:grid-cols-2">{items.map((company) => <CompanyDiscoveryCard key={company.id} company={company} hasCompany={hasCompany} onView={() => setSelectedInfo(company)} onJoin={() => setJoinTarget(company)} />)}</div>
          : <p role="status" className="rounded-md border border-outline-variant bg-surface-container-low p-8 text-center text-sm text-on-surface-variant">{search ? 'Không tìm thấy công ty phù hợp.' : 'Chưa có công ty để khám phá.'}</p>}
          <Pagination page={page} totalPages={query.data.totalPages} onPageChange={setPage} />
        </>}
    </section>
    {requestsOpen && <CompanySentRequests query={requests} page={requestsPage} refreshing={refreshing} onPageChange={setRequestsPage} onRefresh={() => void checkStatus()} onClose={() => setRequestsOpen(false)} />}
    {info && <CompanyInfoDialog company={info} hasCompany={hasCompany} onClose={() => setSelectedInfo(null)} onJoin={() => { setJoinTarget(info); setSelectedInfo(null); }} />}
    {joinTarget && !hasCompany && <JoinCompanyForm key={joinTarget.id} company={joinTarget} onClose={() => setJoinTarget(null)} onConflict={checkStatus} />}
    {creating && <CreateCompanyForm onClose={() => setParams({})} />}
  </div>;
}
