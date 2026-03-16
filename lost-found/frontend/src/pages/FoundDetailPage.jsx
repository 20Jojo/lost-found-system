import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, MapPin, Tag, GitMerge, ShieldCheck, Package } from 'lucide-react';
import { foundApi, matchApi } from '../lib/api';
import { LoadingSpinner, StatusBadge, CategoryChip, ScoreBar } from '../components/ui';
import { formatDate, fromNow, scoreLabel, scoreColor } from '../lib/utils';
import { useAuthStore } from '../store/authStore';
import toast from 'react-hot-toast';

export default function FoundDetailPage() {
  const { id } = useParams();
  const { user } = useAuthStore();
  const qc = useQueryClient();
  const [custodyLoc, setCustodyLoc] = useState('');
  const [showCustody, setShowCustody] = useState(false);

  const { data: report, isLoading } = useQuery({
    queryKey: ['found', id],
    queryFn: () => foundApi.get(id).then(r => r.data),
  });

  const { data: matches } = useQuery({
    queryKey: ['found-matches', id],
    queryFn: () => matchApi.list({ limit: 20 }).then(r =>
      r.data.filter(m => m.found_report_id === parseInt(id))
    ),
    enabled: !!id,
  });

  const custodyMut = useMutation({
    mutationFn: () => foundApi.takeCustody(id, custodyLoc),
    onSuccess: () => {
      qc.invalidateQueries(['found', id]);
      toast.success('Custody recorded');
      setShowCustody(false);
    },
    onError: (e) => toast.error(e.response?.data?.detail || 'Failed'),
  });

  if (isLoading) return <LoadingSpinner />;
  if (!report) return <p className="text-slate-500">Report not found</p>;

  const canManage = user?.role === 'security_officer' || user?.role === 'admin';

  return (
    <div className="max-w-3xl">
      <div className="mb-5">
        <Link to="/found" className="flex items-center gap-1.5 text-slate-400 hover:text-white text-sm mb-4 transition-colors w-fit">
          <ArrowLeft size={14} /> Back to Found Reports
        </Link>
        <div className="flex items-start justify-between">
          <div>
            <h1 className="page-title">Found Device Report #{report.id}</h1>
            <p className="text-slate-400 text-sm mt-1">Found {fromNow(report.found_datetime)}</p>
          </div>
          <StatusBadge status={report.status} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {/* Device */}
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <Tag size={14} className="text-emerald-400" />
            <p className="section-title text-base">Device Details</p>
          </div>
          <div className="grid grid-cols-2 gap-x-8 gap-y-3 text-sm">
            <InfoRow label="Category"><CategoryChip category={report.category} /></InfoRow>
            <InfoRow label="Brand">{report.brand || '—'}</InfoRow>
            <InfoRow label="Model">{report.model || '—'}</InfoRow>
            <InfoRow label="Color">{report.color || '—'}</InfoRow>
          </div>
          <div className="mt-4 pt-4 border-t border-slate-800">
            <p className="text-xs text-slate-500 mb-1">Description</p>
            <p className="text-slate-200 text-sm leading-relaxed">{report.description}</p>
          </div>
        </div>

        {/* Location */}
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-3">
            <MapPin size={14} className="text-emerald-400" />
            <p className="section-title text-base">Found Location &amp; Time</p>
          </div>
          <InfoRow label="Location Found">{report.found_location}</InfoRow>
          <div className="mt-3">
            <InfoRow label="Date Found">{formatDate(report.found_datetime)}</InfoRow>
          </div>
        </div>

        {/* Custody */}
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <ShieldCheck size={14} className="text-emerald-400" />
              <p className="section-title text-base">Custody Status</p>
            </div>
            {canManage && !report.custody_officer && (
              <button onClick={() => setShowCustody(true)}
                className="btn-secondary text-xs px-3 py-1.5 flex items-center gap-1">
                <Package size={12} /> Take Custody
              </button>
            )}
          </div>

          {report.custody_officer ? (
            <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-2">
                <ShieldCheck size={14} className="text-emerald-400" />
                <span className="text-emerald-400 text-sm font-medium">In Official Custody</span>
              </div>
              <p className="text-slate-300 text-sm">Officer: <span className="text-white">{report.custody_officer?.full_name}</span></p>
              <p className="text-slate-300 text-sm">Location: <span className="text-white">{report.custody_location}</span></p>
              <p className="text-slate-500 text-xs mt-1">Since {formatDate(report.custody_taken_at)}</p>
            </div>
          ) : (
            <p className="text-slate-500 text-sm">Device not yet in official custody.</p>
          )}

          {showCustody && (
            <div className="mt-4 p-4 bg-slate-800 rounded-xl">
              <label className="label">Storage Location</label>
              <input className="input-field mb-3" placeholder="e.g. Security Office, Cabinet 3"
                value={custodyLoc} onChange={e => setCustodyLoc(e.target.value)} />
              <div className="flex gap-2">
                <button className="btn-secondary text-sm px-4 py-2"
                  onClick={() => setShowCustody(false)}>Cancel</button>
                <button className="btn-primary text-sm px-4 py-2"
                  onClick={() => custodyMut.mutate()}
                  disabled={!custodyLoc || custodyMut.isPending}>
                  Confirm Custody
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Matches */}
        <div className="card">
          <div className="flex items-center gap-2 p-5 border-b border-slate-800">
            <GitMerge size={14} className="text-brand-400" />
            <p className="section-title text-base">AI-Detected Matches ({matches?.length ?? 0})</p>
          </div>
          {matches?.length ? (
            <div className="divide-y divide-slate-800">
              {matches.map(m => (
                <Link key={m.id} to={`/matches/${m.id}`}
                  className="flex items-center gap-4 px-5 py-4 hover:bg-slate-800/40 transition-colors">
                  <div className="flex-1 min-w-0">
                    <p className="text-white text-sm font-medium truncate">
                      Lost: {m.lost_report?.description?.slice(0, 60)}…
                    </p>
                    <p className="text-slate-500 text-xs mt-0.5">
                      Reported by {m.lost_report?.reporter?.full_name} · {fromNow(m.lost_report?.created_at)}
                    </p>
                    <p className={`text-xs font-medium mt-1 ${scoreColor(m.score)}`}>
                      {scoreLabel(m.score)}
                    </p>
                  </div>
                  <div className="w-32 flex-shrink-0">
                    <ScoreBar score={m.score} />
                  </div>
                  <StatusBadge status={m.status} />
                </Link>
              ))}
            </div>
          ) : (
            <div className="py-10 text-center">
              <p className="text-slate-500 text-sm">No matches found yet.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function InfoRow({ label, children }) {
  return (
    <div>
      <p className="text-slate-500 text-xs mb-0.5">{label}</p>
      <p className="text-slate-200 text-sm">{children}</p>
    </div>
  );
}
