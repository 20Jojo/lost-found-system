import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { PackageSearch, Filter, Plus, ShieldCheck } from 'lucide-react';
import { foundApi } from '../lib/api';
import { PageHeader, LoadingSpinner, EmptyState, StatusBadge, CategoryChip } from '../components/ui';
import { formatDate, DEVICE_CATEGORIES } from '../lib/utils';
import { useAuthStore } from '../store/authStore';

export default function FoundReportsPage() {
  const { user } = useAuthStore();
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');

  const { data: reports, isLoading } = useQuery({
    queryKey: ['found-reports', { category, status }],
    queryFn: () => foundApi.list({
      category: category || undefined,
      status: status || undefined,
      limit: 50,
    }).then(r => r.data),
  });

  return (
    <div>
      <PageHeader
        title="Found Device Reports"
        subtitle={`${reports?.length ?? '…'} reports`}
        action={
          <Link to="/report/found" className="btn-primary flex items-center gap-2 text-sm">
            <Plus size={15} /> Report Found
          </Link>
        }
      />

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
      </div>

      {isLoading ? <LoadingSpinner /> : !reports?.length ? (
        <EmptyState
          icon={PackageSearch}
          title="No found reports"
          description="Be the first to report a found device."
          action={<Link to="/report/found" className="btn-primary text-sm">Report Found Device</Link>}
        />
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full">
            <thead className="border-b border-slate-800">
              <tr>
                <th className="th">Device</th>
                <th className="th">Found Location</th>
                <th className="th">Custody</th>
                <th className="th">Date Found</th>
                <th className="th">Status</th>
                <th className="th"></th>
              </tr>
            </thead>
            <tbody>
              {reports.map((r) => (
                <tr key={r.id} className="border-b border-slate-800/50 hover:bg-slate-800/30 transition-colors">
                  <td className="td">
                    <CategoryChip category={r.category} />
                    <p className="text-white text-sm font-medium mt-0.5">{r.brand} {r.model}</p>
                    <p className="text-slate-500 text-xs max-w-xs truncate">{r.description?.slice(0, 50)}…</p>
                  </td>
                  <td className="td">
                    <p className="text-slate-300 text-sm max-w-[140px] truncate">{r.found_location}</p>
                  </td>
                  <td className="td">
                    {r.custody_officer ? (
                      <div>
                        <div className="flex items-center gap-1 text-emerald-400 text-xs">
                          <ShieldCheck size={11} /> In custody
                        </div>
                        <p className="text-slate-500 text-xs">{r.custody_location}</p>
                      </div>
                    ) : (
                      <span className="text-slate-600 text-xs">Not in custody</span>
                    )}
                  </td>
                  <td className="td">
                    <p className="text-slate-400 text-xs font-mono">{formatDate(r.found_datetime)}</p>
                  </td>
                  <td className="td">
                    <StatusBadge status={r.status} />
                  </td>
                  <td className="td">
                    <Link to={`/found/${r.id}`} className="text-brand-400 text-xs hover:text-brand-300">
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
