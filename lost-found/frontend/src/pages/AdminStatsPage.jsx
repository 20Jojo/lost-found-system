import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { adminApi, matchApi, lostApi, foundApi } from '../lib/api';
import toast from 'react-hot-toast';
import { PageHeader, LoadingSpinner, StatCard } from '../components/ui';
import { formatDate, fromNow } from '../lib/utils';
import {
  Search, PackageSearch, GitMerge, TrendingUp,
  CheckCircle2, Clock, XCircle, ShieldCheck,
  Database, Cpu, Activity, Users
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

export default function AdminStatsPage() {
  const { data: stats, isLoading } = useQuery({
    queryKey: ['stats'],
    queryFn: () => adminApi.stats().then(r => r.data),
    refetchInterval: 15000,
  });

  const { data: users } = useQuery({
    queryKey: ['admin-users'],
    queryFn: () => adminApi.users({ limit: 100 }).then(r => r.data),
  });

  const { data: reranker, isLoading: rerankerLoading } = useQuery({
    queryKey: ['reranker-status'],
    queryFn: () => adminApi.rerankerStatus().then(r => r.data),
    refetchInterval: 30000,
  });

  const qc = useQueryClient();
  const trainMut = useMutation({
    mutationFn: () => adminApi.rerankerTrain(),
    onSuccess: (res) => {
      qc.invalidateQueries(['reranker-status']);
      const d = res.data;
      if (d.status === 'trained') toast.success(`Reranker trained on ${d.samples} samples. Accuracy: ${d.accuracy}`);
      else if (d.status === 'insufficient_data') toast.error(`Need ${d.needed} samples, only have ${d.samples}`);
      else toast.error(d.status);
    },
  });

  const { data: recentMatches } = useQuery({
    queryKey: ['matches-all'],
    queryFn: () => matchApi.list({ limit: 100 }).then(r => r.data),
  });

  const { data: lostReports } = useQuery({
    queryKey: ['lost-all'],
    queryFn: () => lostApi.list({ limit: 100 }).then(r => r.data),
  });

  const { data: foundReports } = useQuery({
    queryKey: ['found-all'],
    queryFn: () => foundApi.list({ limit: 100 }).then(r => r.data),
  });

  // Compute match status breakdown
  const matchBreakdown = recentMatches ? {
    pending: recentMatches.filter(m => m.status === 'pending').length,
    approved: recentMatches.filter(m => m.status === 'approved').length,
    rejected: recentMatches.filter(m => m.status === 'rejected').length,
    returned: recentMatches.filter(m => m.status === 'returned').length,
  } : null;

  // Score distribution
  const scoreDistribution = recentMatches ? [
    { range: '90-100%', count: recentMatches.filter(m => m.score >= 0.9).length },
    { range: '75-90%', count: recentMatches.filter(m => m.score >= 0.75 && m.score < 0.9).length },
    { range: '65-75%', count: recentMatches.filter(m => m.score >= 0.65 && m.score < 0.75).length },
    { range: '50-65%', count: recentMatches.filter(m => m.score >= 0.5 && m.score < 0.65).length },
  ] : [];

  // User role breakdown
  const roleBreakdown = users ? {
    students: users.filter(u => u.role === 'student').length,
    officers: users.filter(u => u.role === 'security_officer').length,
    admins: users.filter(u => u.role === 'admin').length,
    active: users.filter(u => u.is_active).length,
  } : null;

  // Category breakdown for lost reports
  const categoryBreakdown = lostReports ? Object.entries(
    lostReports.reduce((acc, r) => {
      acc[r.category] = (acc[r.category] || 0) + 1;
      return acc;
    }, {})
  ).map(([name, count]) => ({ name: name.replace('_', ' '), count }))
    .sort((a, b) => b.count - a.count) : [];

  if (isLoading) return <LoadingSpinner />;

  return (
    <div>
      <PageHeader
        title="System Overview"
        subtitle="Live statistics and system health"
      />

      {/* Top stats */}
      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <StatCard label="Total Lost Reports" value={stats.total_lost} icon={Search} color="red" />
          <StatCard label="Total Found Reports" value={stats.total_found} icon={PackageSearch} color="green" />
          <StatCard label="Total Matches" value={stats.total_matches} icon={GitMerge} color="brand" />
          <StatCard label="Recovery Rate" value={`${stats.recovery_rate}%`} icon={TrendingUp} color="green" />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
        {/* Match status breakdown */}
        {matchBreakdown && (
          <div className="card p-5">
            <div className="flex items-center gap-2 mb-4">
              <GitMerge size={14} className="text-brand-400" />
              <p className="section-title text-base">Match Status Breakdown</p>
            </div>
            <div className="space-y-3">
              {[
                { label: 'Pending Review', value: matchBreakdown.pending, icon: Clock, color: 'text-amber-400', bg: 'bg-amber-500' },
                { label: 'Approved', value: matchBreakdown.approved, icon: CheckCircle2, color: 'text-emerald-400', bg: 'bg-emerald-500' },
                { label: 'Returned', value: matchBreakdown.returned, icon: ShieldCheck, color: 'text-brand-400', bg: 'bg-brand-500' },
                { label: 'Rejected', value: matchBreakdown.rejected, icon: XCircle, color: 'text-red-400', bg: 'bg-red-500' },
              ].map(({ label, value, icon: Icon, color, bg }) => {
                const total = Object.values(matchBreakdown).reduce((a, b) => a + b, 0);
                const pct = total > 0 ? Math.round((value / total) * 100) : 0;
                return (
                  <div key={label} className="flex items-center gap-3">
                    <Icon size={14} className={color} />
                    <p className="text-slate-400 text-sm w-32">{label}</p>
                    <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                      <div className={`h-full rounded-full ${bg}`} style={{ width: `${pct}%` }} />
                    </div>
                    <span className={`text-sm font-mono font-medium ${color}`}>{value}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Score distribution */}
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <Activity size={14} className="text-brand-400" />
            <p className="section-title text-base">Match Score Distribution</p>
          </div>
          {scoreDistribution.length > 0 ? (
            <ResponsiveContainer width="100%" height={160}>
              <BarChart data={scoreDistribution}>
                <XAxis dataKey="range" stroke="#475569" fontSize={11} tickLine={false} />
                <YAxis stroke="#475569" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: 10 }}
                  labelStyle={{ color: '#94a3b8' }}
                />
                <Bar dataKey="count" fill="#3366ff" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-slate-500 text-sm text-center py-10">No match data yet</p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
        {/* User breakdown */}
        {roleBreakdown && (
          <div className="card p-5">
            <div className="flex items-center gap-2 mb-4">
              <Users size={14} className="text-brand-400" />
              <p className="section-title text-base">User Accounts</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: 'Students', value: roleBreakdown.students, color: 'text-brand-400 bg-brand-500/10' },
                { label: 'Security Officers', value: roleBreakdown.officers, color: 'text-amber-400 bg-amber-500/10' },
                { label: 'Admins', value: roleBreakdown.admins, color: 'text-purple-400 bg-purple-500/10' },
                { label: 'Active Accounts', value: roleBreakdown.active, color: 'text-emerald-400 bg-emerald-500/10' },
              ].map(({ label, value, color }) => (
                <div key={label} className={`rounded-xl p-4 ${color.split(' ')[1]}`}>
                  <p className={`text-2xl font-display font-bold ${color.split(' ')[0]}`}>{value}</p>
                  <p className="text-slate-400 text-xs mt-1">{label}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Device category breakdown */}
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <Database size={14} className="text-brand-400" />
            <p className="section-title text-base">Lost Devices by Category</p>
          </div>
          {categoryBreakdown.length > 0 ? (
            <div className="space-y-2.5">
              {categoryBreakdown.map(({ name, count }) => {
                const max = categoryBreakdown[0].count;
                const pct = Math.round((count / max) * 100);
                return (
                  <div key={name} className="flex items-center gap-3">
                    <p className="text-slate-400 text-sm w-32 capitalize">{name}</p>
                    <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                      <div className="h-full rounded-full bg-brand-500" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="text-slate-300 text-sm font-mono">{count}</span>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-slate-500 text-sm text-center py-10">No reports yet</p>
          )}
        </div>
      </div>

      {/* Adaptive Reranker */}
      <div className="card p-5 mb-4">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Cpu size={14} className="text-brand-400" />
            <p className="section-title text-base">Adaptive Matching Engine</p>
          </div>
          <button
            onClick={() => trainMut.mutate()}
            disabled={trainMut.isPending || (reranker && !reranker.ready_to_train)}
            className="btn-secondary text-xs px-3 py-1.5 flex items-center gap-1.5"
          >
            <Activity size={12} />
            {trainMut.isPending ? 'Training…' : 'Retrain Now'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
          <div className={`rounded-xl p-4 border ${reranker?.model_loaded ? 'bg-emerald-500/10 border-emerald-500/20' : 'bg-amber-500/10 border-amber-500/20'}`}>
            <div className="flex items-center gap-2 mb-1">
              <div className={`w-2 h-2 rounded-full ${reranker?.model_loaded ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
              <span className={`text-sm font-medium ${reranker?.model_loaded ? 'text-emerald-400' : 'text-amber-400'}`}>
                {reranker?.model_loaded ? 'Learned Model Active' : 'Static Weights Active'}
              </span>
            </div>
            <p className="text-slate-400 text-xs">
              {reranker?.model_loaded
                ? 'Scoring from officer decision history'
                : `Need ${reranker?.minimum_needed ?? 20} decisions to activate`}
            </p>
          </div>

          <div className="bg-slate-800 rounded-xl p-4">
            <p className="text-slate-500 text-xs mb-1">Training Data</p>
            <div className="flex items-center gap-3">
              <div>
                <p className="text-white text-lg font-display font-bold">{reranker?.total_outcomes ?? 0}</p>
                <p className="text-slate-500 text-xs">decisions logged</p>
              </div>
              <div className="flex-1 space-y-1">
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-emerald-400">✓ {reranker?.positives ?? 0} confirmed</span>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-red-400">✗ {reranker?.negatives ?? 0} rejected</span>
                </div>
              </div>
            </div>
            {reranker && !reranker.ready_to_train && (
              <div className="mt-2">
                <div className="h-1 bg-slate-700 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-brand-500 rounded-full transition-all"
                    style={{ width: `${Math.min(100, (reranker.total_outcomes / reranker.minimum_needed) * 100)}%` }}
                  />
                </div>
                <p className="text-slate-600 text-xs mt-1">
                  {reranker.minimum_needed - reranker.total_outcomes} more decisions needed
                </p>
              </div>
            )}
          </div>

          <div className="bg-slate-800 rounded-xl p-4">
            <p className="text-slate-500 text-xs mb-2">Base Model</p>
            <p className="text-white text-sm font-mono">all-MiniLM-L6-v2</p>
            <p className="text-slate-500 text-xs mt-1">384-dim embeddings</p>
            <p className="text-slate-500 text-xs mt-2">Retrieval: Top-20 candidates</p>
          </div>
        </div>

        {/* Learned weights */}
        {reranker?.learned_weights && (
          <div>
            <p className="text-slate-500 text-xs mb-2 uppercase tracking-wider">Learned Feature Weights</p>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
              {Object.entries(reranker.learned_weights).map(([key, val]) => (
                <div key={key} className="bg-slate-900 rounded-lg p-3">
                  <p className="text-slate-400 text-xs capitalize mb-1">{key.replace('_', ' ')}</p>
                  <p className={`text-sm font-mono font-medium ${val > 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                    {val > 0 ? '+' : ''}{val.toFixed(3)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Recent activity */}
      <div className="card">
        <div className="p-5 border-b border-slate-800">
          <p className="section-title">Recent Match Activity</p>
        </div>
        <div className="divide-y divide-slate-800">
          {recentMatches?.slice(0, 8).map(m => (
            <div key={m.id} className="flex items-center gap-4 px-5 py-3.5">
              <div className={`w-2 h-2 rounded-full flex-shrink-0 ${
                m.status === 'returned' ? 'bg-emerald-400' :
                m.status === 'approved' ? 'bg-brand-400' :
                m.status === 'rejected' ? 'bg-red-400' : 'bg-amber-400'
              }`} />
              <div className="flex-1 min-w-0">
                <p className="text-sm text-white truncate">
                  {m.lost_report?.description?.slice(0, 50)}…
                </p>
                <p className="text-xs text-slate-500">{fromNow(m.created_at)}</p>
              </div>
              <span className={`text-xs font-mono font-medium ${
                m.score >= 0.75 ? 'text-emerald-400' :
                m.score >= 0.55 ? 'text-amber-400' : 'text-red-400'
              }`}>
                {Math.round(m.score * 100)}%
              </span>
              <span className={`badge ${
                m.status === 'returned' ? 'badge-green' :
                m.status === 'approved' ? 'badge-blue' :
                m.status === 'rejected' ? 'badge-red' : 'badge-yellow'
              }`}>
                {m.status}
              </span>
            </div>
          ))}
          {!recentMatches?.length && (
            <p className="text-slate-500 text-sm text-center py-8">No activity yet</p>
          )}
        </div>
      </div>
    </div>
  );
}
