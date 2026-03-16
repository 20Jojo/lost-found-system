import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Search, PackageSearch, GitMerge, TrendingUp, Clock, CheckCircle2, AlertTriangle } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { adminApi, matchApi, lostApi, foundApi } from '../lib/api';
import { PageHeader, StatCard, LoadingSpinner, ScoreBar } from '../components/ui';
import { scoreLabel, formatDate, categoryLabel, categoryIcon } from '../lib/utils';
import { useAuthStore } from '../store/authStore';

const COLORS = ['#3366ff', '#10b981', '#f59e0b', '#ef4444'];

export default function DashboardPage() {
  const { user } = useAuthStore();

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ['stats'],
    queryFn: () => adminApi.stats().then(r => r.data),
    refetchInterval: 30000,
  });

  const { data: matches } = useQuery({
    queryKey: ['matches-recent'],
    queryFn: () => matchApi.list({ limit: 5, min_score: 0.5 }).then(r => r.data),
  });

  const { data: lostReports } = useQuery({
    queryKey: ['lost-recent'],
    queryFn: () => lostApi.list({ limit: 5 }).then(r => r.data),
  });

  const pieData = stats ? [
    { name: 'Active Lost', value: stats.total_lost },
    { name: 'Active Found', value: stats.total_found },
    { name: 'Pending Match', value: stats.pending_matches },
    { name: 'Resolved', value: stats.total_matches - stats.pending_matches },
  ] : [];

  return (
    <div>
      <PageHeader
        title="Dashboard"
        subtitle={`Welcome back, ${user?.full_name?.split(' ')[0]}`}
        action={
          <Link to="/report/lost" className="btn-primary flex items-center gap-2 text-sm">
            <Search size={15} /> Report Lost Device
          </Link>
        }
      />

      {statsLoading ? (
        <LoadingSpinner />
      ) : stats ? (
        <>
          {/* Stats grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <StatCard label="Total Lost Reports" value={stats.total_lost} icon={Search} color="red" trend="All time" />
            <StatCard label="Found Reports" value={stats.total_found} icon={PackageSearch} color="green" trend="In custody or active" />
            <StatCard label="Pending Matches" value={stats.pending_matches} icon={GitMerge} color="amber" trend="Awaiting review" />
            <StatCard label="Recovery Rate" value={`${stats.recovery_rate}%`} icon={TrendingUp} color="brand" trend={`${stats.resolved_today} resolved today`} />
          </div>

          {/* Charts row */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
            {/* Bar chart placeholder */}
            <div className="card p-5 lg:col-span-2">
              <p className="section-title mb-4">Report Activity</p>
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={[
                  { name: 'Mon', lost: 3, found: 2 },
                  { name: 'Tue', lost: 5, found: 3 },
                  { name: 'Wed', lost: 2, found: 4 },
                  { name: 'Thu', lost: 7, found: 5 },
                  { name: 'Fri', lost: 4, found: 6 },
                  { name: 'Sat', lost: 1, found: 2 },
                  { name: 'Sun', lost: 2, found: 1 },
                ]}>
                  <XAxis dataKey="name" stroke="#475569" fontSize={11} tickLine={false} />
                  <YAxis stroke="#475569" fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: 10 }}
                    labelStyle={{ color: '#94a3b8' }}
                  />
                  <Bar dataKey="lost" fill="#ef4444" opacity={0.8} radius={[3,3,0,0]} />
                  <Bar dataKey="found" fill="#10b981" opacity={0.8} radius={[3,3,0,0]} />
                </BarChart>
              </ResponsiveContainer>
              <div className="flex gap-4 mt-2">
                <span className="flex items-center gap-1.5 text-xs text-slate-400"><span className="w-2.5 h-2.5 rounded-sm bg-red-500 inline-block" /> Lost</span>
                <span className="flex items-center gap-1.5 text-xs text-slate-400"><span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" /> Found</span>
              </div>
            </div>

            {/* Pie chart */}
            <div className="card p-5">
              <p className="section-title mb-4">Status Breakdown</p>
              <ResponsiveContainer width="100%" height={140}>
                <PieChart>
                  <Pie data={pieData} cx="50%" cy="50%" innerRadius={40} outerRadius={65}
                    dataKey="value" paddingAngle={3}>
                    {pieData.map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: 10 }}
                    labelStyle={{ color: '#94a3b8' }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="space-y-1 mt-2">
                {pieData.map((item, i) => (
                  <div key={item.name} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 text-slate-400">
                      <span className="w-2 h-2 rounded-full inline-block" style={{ background: COLORS[i] }} />
                      {item.name}
                    </span>
                    <span className="text-slate-300 font-mono">{item.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      ) : null}

      {/* Recent Matches */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="card">
          <div className="flex items-center justify-between p-5 border-b border-slate-800">
            <p className="section-title">Recent Matches</p>
            <Link to="/matches" className="text-brand-400 text-xs hover:text-brand-300">View all →</Link>
          </div>
          <div className="divide-y divide-slate-800">
            {matches?.length ? matches.map((m) => (
              <Link key={m.id} to={`/matches/${m.id}`} className="flex items-center gap-3 px-5 py-3.5 hover:bg-slate-800/40 transition-colors">
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-white font-medium truncate">
                    {categoryIcon(m.lost_report?.category)} {m.lost_report?.description?.slice(0, 45)}…
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">{scoreLabel(m.score)} · {m.status}</p>
                </div>
                <div className="w-24 flex-shrink-0">
                  <ScoreBar score={m.score} />
                </div>
              </Link>
            )) : (
              <p className="text-slate-500 text-sm text-center py-8">No matches yet</p>
            )}
          </div>
        </div>

        {/* Recent Lost Reports */}
        <div className="card">
          <div className="flex items-center justify-between p-5 border-b border-slate-800">
            <p className="section-title">Recent Lost Reports</p>
            <Link to="/lost" className="text-brand-400 text-xs hover:text-brand-300">View all →</Link>
          </div>
          <div className="divide-y divide-slate-800">
            {lostReports?.length ? lostReports.map((r) => (
              <Link key={r.id} to={`/lost/${r.id}`} className="flex items-center gap-3 px-5 py-3.5 hover:bg-slate-800/40 transition-colors">
                <div className="text-2xl">{categoryIcon(r.category)}</div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-white font-medium truncate">{r.description?.slice(0, 50)}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{r.last_seen_location} · {formatDate(r.created_at)}</p>
                </div>
                <span className={`badge ${r.status === 'active' ? 'badge-blue' : r.status === 'resolved' ? 'badge-green' : 'badge-yellow'}`}>
                  {r.status}
                </span>
              </Link>
            )) : (
              <p className="text-slate-500 text-sm text-center py-8">No reports yet</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
