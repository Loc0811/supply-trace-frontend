import { Building2, Plus } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuthStore } from '@core/auth/auth.store';
import { Button } from '@shared/components/Button';
import { CreateCompanyForm } from '../components/CreateCompanyForm';
import { JoinCompanyForm } from '../components/JoinCompanyForm';

export function CompanyOnboardingPage() {
  const company = useAuthStore((state) => state.actor?.company);
  const [params, setParams] = useSearchParams();
  const creating = params.get('mode') === 'create' && !company;
  return <div>
    <header className="mb-10 flex flex-wrap items-start justify-between gap-5">
      <div>
        <h1 className="text-3xl font-bold">Tìm công ty</h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-on-surface-variant">Tìm nơi bạn làm việc để gửi yêu cầu gia nhập. Mỗi tài khoản chỉ thuộc một công ty.</p>
      </div>
      {!company && <Button onClick={() => setParams({ mode: 'create' })} className="min-h-11 sm:min-w-52"><Plus size={18} aria-hidden="true" />Tạo công ty</Button>}
    </header>
    {company ? <section className="max-w-3xl rounded-md border border-outline-variant bg-surface-container-low p-6">
      <Building2 size={32} className="mb-4 text-link" aria-hidden="true" />
      <h2 className="text-xl font-bold">Bạn đã thuộc một công ty</h2>
      <p className="my-4 text-sm leading-6 text-on-surface-variant">Bạn chỉ có thể tham gia một công ty tại một thời điểm. Hãy quản lý công ty hiện tại trong mục Quản lý chung.</p>
      <Link to="/home/company" className="font-semibold text-link underline underline-offset-4">Xem công ty của bạn</Link>
    </section> : <JoinCompanyForm />}
    {creating && <CreateCompanyForm onClose={() => setParams({})} />}
  </div>;
}
