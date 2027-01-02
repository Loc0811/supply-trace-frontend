import { Badge } from '@shared/components/Badge';
import { Button } from '@shared/components/Button';
import { IconButton } from '@shared/components/IconButton';
import { Input } from '@shared/components/Input';
import { PageHeader } from '@shared/components/PageHeader';
import { Table } from '@shared/components/Table';
import { normalizeSearchText } from '@shared/utils/search';
import { Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAdminUnits } from '../api/admin.api';
import { AdminQueryError } from '../components/AdminQueryError';
import { ModerationList } from '../components/ModerationList';
import { UnitEditor } from '../components/UnitEditor';
import type { SystemUnit } from '../types';

function UnitsPanel() {
  const query = useAdminUnits();
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<SystemUnit | null>(null);
  const [revision, setRevision] = useState(0);
  return <>
    <PageHeader title="Đơn vị tính" description="Danh mục dùng chung cho các công ty và không gian." action={<Button onClick={() => { setSelected(null); setRevision((value) => value + 1); }}><Plus size={18} aria-hidden="true" />Thêm đơn vị</Button>} />
    <div className="grid min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
      <section className="min-w-0 rounded-md border border-outline-variant bg-surface-container-low p-4 sm:p-6"><h2 className="mb-6 text-xl font-bold">Danh mục đơn vị</h2>
        <Input label="Tìm đơn vị" placeholder="Mã hoặc tên đơn vị" value={search} onChange={(event) => setSearch(event.target.value)} />
        <p className="my-4 text-sm text-on-surface-variant">Danh sách hiển thị đơn vị đang hoạt động. Đơn vị vừa tắt vẫn được giữ trong form để bạn có thể bật lại.</p>
        {query.isError ? <AdminQueryError error={query.error} onRetry={() => void query.refetch()} /> : <Table caption="Danh mục đơn vị tính" dataSource={(query.data ?? []).filter((unit) => normalizeSearchText(`${unit.code} ${unit.name}`).includes(normalizeSearchText(search)))} rowKey={(unit) => unit.id} loading={query.isPending} columns={[
          { key: 'code', title: 'Mã', render: (unit) => <span className="font-semibold">{unit.code}</span> },
          { key: 'name', title: 'Tên đơn vị', render: (unit) => unit.name },
          { key: 'fraction', title: 'Số lẻ', render: (unit) => unit.allowsFraction ? 'Cho phép' : 'Không' },
          { key: 'active', title: 'Trạng thái', render: (unit) => <Badge variant={unit.active ? 'success' : 'neutral'}>{unit.active ? 'Hoạt động' : 'Ngừng hoạt động'}</Badge> },
          { key: 'actions', title: 'Thao tác', render: (unit) => <IconButton label={"Chỉnh sửa"} variant={'neutral'} onClick={() => { setSelected(unit); setRevision((value) => value + 1); }}><Pencil aria-hidden="true" /></IconButton> },
        ]} />}
      </section>
      <UnitEditor key={revision} unit={selected} onSaved={(unit) => { setSelected(unit); setRevision((value) => value + 1); }} />
    </div>
  </>;
}
export function AdminModerationPage({ units = false }: { units?: boolean }) {
  const [params] = useSearchParams();
  if (units) return <UnitsPanel />;
  const kind = params.get('tab') === 'users' ? 'users' : 'companies';
  return <div><PageHeader title="Công ty và tài khoản" description="Quản lý trạng thái hoạt động trên toàn hệ thống." />
    <nav aria-label="Danh sách quản trị" className="mb-6 flex flex-wrap gap-2">{(['companies', 'users'] as const).map((value) => <Link key={value} to={`/admin/companies?tab=${value}`} aria-current={kind === value ? 'page' : undefined} className={`rounded-md px-5 py-3 text-sm font-semibold ${kind === value ? 'bg-primary-container text-link' : 'bg-surface-container-low hover:bg-surface-container-high'}`}>{value === 'companies' ? 'Công ty' : 'Tài khoản'}</Link>)}</nav>
    <ModerationList key={kind} kind={kind} />
  </div>;
}
