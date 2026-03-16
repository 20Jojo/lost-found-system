import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Search, Filter, Plus } from 'lucide-react';
import { lostApi } from '../lib/api';
import { PageHeader, LoadingSpinner, EmptyState, StatusBadge, CategoryChip } from '../components/ui';
import { formatDate, DEVICE_CATEGORIES } from '../lib/utils';
import { useAuthStore } from '../store/authStore';

export default function LostReportsPage() {
  const { user } = useAuthStore();
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [myOnly, setMyOnly] = useState(false);

  const { data: reports, isLoading } = useQuery({
    queryKey: ['lost-reports', { category, status, myOnly }],
    queryFn: () => lostApi.list({
      category: category || undefined,
      status: status || undefined,
      my_reports: myOnly,
      limit: 50,
    }).then(r => r.data),
  });

  return (
    <div>
      <PageHeader
        title="Lost Device Reports"
        subtitle={`${reports?.length ?? '…'} reports found`}
        action={
          <Link to="/report/lost" className="btn-primary flex items-center gap-2 text-sm">
            <Plus size={15} /> Report Lost
          </Link>
        }
      />

      {/* Filters */}
      <div className="card p-4 mb-5 flex flex-wrap gap-3 items-center">
        <Filter size={14} className="text-slate-500" />
        <select className="input-field w-44 py-2 text-sm" value={category}
          onChange={e => setCategory(e.target.value)}>
          <option value="">All categories</option>
          {DEVICE_CATEGORIES.map(c => (
            <option key={c.value} value={c.value}>{c.label}</option>
          ))}
        </select>
        <select className="input-field w-36 py-2 text-sm" value={status}
          onChange={e => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="matched">Matched</option>
          <option value="resolved">Resolved</option>
        </select>
        <label className="flex items-center gap-2 text-sm text-slate-400 cursor-pointer">
          <input type="checkbox" className="rounded" checked={myOnly}
            onChange={e => setMyOnly(e.target.checked)} />
          My reports only
        </label>
      </div>

      {isLoading ? <LoadingSpinner /> : !reports?.length ? (
        <EmptyState
          icon={Search}
          title="No lost reports found"
          description="No reports match your current filters."
          action={<Link to="/report/lost" className="btn-primary text-sm">Report a Lost Device</Link>}
        />
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full">
            <thead className="border-b border-slate-800">
              <tr>
                <th className="th">Device</th>
                <th className="th">Location</th>
                <th className="th">Reporter</th>
                <th className="th">Date</th>
                <th className="th">Status</th>
                <th className="th"></th>
              </tr>
            </thead>
            <tbody>
              {reports.map((r) => (
                <tr key={r.id} className="border-b border-slate-800/50 hover:bg-slate-800/30 transition-colors">
                  <td className="td">
                    <div>
                      <CategoryChip category={r.category} />
                      <p className="text-white text-sm font-medium mt-0.5 max-w-xs truncate">
                        {r.brand} {r.model}
                      </p>
                      <p className="text-slate-500 text-xs truncate max-w-xs">{r.description?.slice(0, 55)}…</p>
                    </div>
                  </td>
                  <td className="td">
                    <p className="text-slate-300 text-sm max-w-[140px] truncate">{r.last_seen_location}</p>
                  </td>
                  <td className="td">
                    <p className="text-slate-300 text-sm">{r.reporter?.full_name}</p>
                    <p className="text-slate-500 text-xs">{r.reporter?.student_id}</p>
                  </td>
                  <td className="td">
                    <p className="text-slate-400 text-xs font-mono">{formatDate(r.created_at)}</p>
                  </td>
                  <td className="td">
                    <StatusBadge status={r.status} />
                  </td>
                  <td className="td">
                    <Link to={`/lost/${r.id}`} className="text-brand-400 text-xs hover:text-brand-300">
                      View →
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
