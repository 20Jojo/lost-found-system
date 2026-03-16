import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, MapPin, Clock, Tag, GitMerge } from 'lucide-react';
import { lostApi, matchApi } from '../lib/api';
import { LoadingSpinner, StatusBadge, CategoryChip, ScoreBar, PageHeader } from '../components/ui';
import { formatDate, fromNow, scoreLabel, scoreColor } from '../lib/utils';

export default function LostDetailPage() {
  const { id } = useParams();

  const { data: report, isLoading } = useQuery({
    queryKey: ['lost', id],
    queryFn: () => lostApi.get(id).then(r => r.data),
  });

  const { data: matches } = useQuery({
    queryKey: ['lost-matches', id],
    queryFn: () => matchApi.list({ limit: 10 }).then(r =>
      r.data.filter(m => m.lost_report_id === parseInt(id))
    ),
    enabled: !!id,
  });

  if (isLoading) return <LoadingSpinner />;
  if (!report) return <p className="text-slate-500">Report not found</p>;

  return (
    <div className="max-w-3xl">
      <div className="mb-5">
        <Link to="/lost" className="flex items-center gap-1.5 text-slate-400 hover:text-white text-sm mb-4 transition-colors w-fit">
          <ArrowLeft size={14} /> Back to Lost Reports
        </Link>
        <div className="flex items-start justify-between">
          <div>
            <h1 className="page-title">Lost Device Report #{report.id}</h1>
            <p className="text-slate-400 text-sm mt-1">Submitted {fromNow(report.created_at)}</p>
          </div>
          <StatusBadge status={report.status} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {/* Device info */}
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <Tag size={14} className="text-brand-400" />
            <p className="section-title text-base">Device Details</p>
          </div>
          <div className="grid grid-cols-2 gap-x-8 gap-y-3 text-sm">
            <InfoRow label="Category"><CategoryChip category={report.category} /></InfoRow>
            <InfoRow label="Brand">{report.brand || '—'}</InfoRow>
            <InfoRow label="Model">{report.model || '—'}</InfoRow>
            <InfoRow label="Color">{report.color || '—'}</InfoRow>
            {report.serial_number && <InfoRow label="Serial No.">{report.serial_number}</InfoRow>}
          </div>
          <div className="mt-4 pt-4 border-t border-slate-800">
            <p className="text-xs text-slate-500 mb-1">Description</p>
            <p className="text-slate-200 text-sm leading-relaxed">{report.description}</p>
          </div>
          {report.distinctive_features && (
            <div className="mt-3">
              <p className="text-xs text-slate-500 mb-1">Distinctive Features</p>
              <p className="text-slate-200 text-sm">{report.distinctive_features}</p>
            </div>
          )}
        </div>

        {/* Location & time */}
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <MapPin size={14} className="text-brand-400" />
            <p className="section-title text-base">Location &amp; Time</p>
          </div>
          <div className="grid grid-cols-1 gap-3 text-sm">
            <InfoRow label="Last seen location">{report.last_seen_location}</InfoRow>
            <InfoRow label="Last seen">{formatDate(report.last_seen_datetime)}</InfoRow>
          </div>
        </div>

        {/* Reporter */}
        <div className="card p-5">
          <p className="section-title text-base mb-3">Reported By</p>
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-brand-600/20 border border-brand-600/30 flex items-center justify-center">
              <span className="text-brand-300 text-sm font-bold">
                {report.reporter?.full_name?.charAt(0)}
              </span>
            </div>
            <div>
              <p className="text-white font-medium text-sm">{report.reporter?.full_name}</p>
              <p className="text-slate-500 text-xs">{report.reporter?.email} · {report.reporter?.student_id}</p>
            </div>
          </div>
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
                      Found: {m.found_report?.description?.slice(0, 60)}…
                    </p>
                    <p className="text-slate-500 text-xs mt-0.5">
                      📍 {m.found_report?.found_location} · {fromNow(m.found_report?.found_datetime)}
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
              <p className="text-slate-500 text-sm">No matches detected yet.</p>
              <p className="text-slate-600 text-xs mt-1">The engine will automatically match when a found report is submitted.</p>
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
      <p className="text-slate-200">{children}</p>
    </div>
  );
}
