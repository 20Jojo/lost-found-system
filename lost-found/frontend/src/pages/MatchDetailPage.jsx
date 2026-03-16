import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle, XCircle, Package, BarChart2, GitMerge } from 'lucide-react';
import { matchApi } from '../lib/api';
import { LoadingSpinner, StatusBadge, CategoryChip, ScoreBar } from '../components/ui';
import { formatDate, fromNow, scoreLabel, scoreColor, scoreBarColor } from '../lib/utils';
import { useAuthStore } from '../store/authStore';
import toast from 'react-hot-toast';

const BREAKDOWN_LABELS = {
  text_similarity: 'Text Similarity',
  category: 'Device Category',
  time_proximity: 'Time Proximity',
  location: 'Location Match',
  brand_model: 'Brand / Model',
  color: 'Color',
};

export default function MatchDetailPage() {
  const { id } = useParams();
  const { user } = useAuthStore();
  const qc = useQueryClient();
  const [notes, setNotes] = useState('');

  const { data: match, isLoading } = useQuery({
    queryKey: ['match', id],
    queryFn: () => matchApi.get(id).then(r => r.data),
  });

  const reviewMut = useMutation({
    mutationFn: ({ status }) => matchApi.review(id, { status, review_notes: notes }),
    onSuccess: () => {
      qc.invalidateQueries(['match', id]);
      qc.invalidateQueries(['matches']);
      toast.success('Match reviewed successfully');
    },
    onError: (e) => toast.error(e.response?.data?.detail || 'Review failed'),
  });

  const returnMut = useMutation({
    mutationFn: () => matchApi.confirmReturn(id),
    onSuccess: () => {
      qc.invalidateQueries(['match', id]);
      toast.success('Device return confirmed!');
    },
  });

  if (isLoading) return <LoadingSpinner />;
  if (!match) return <p className="text-slate-500">Match not found</p>;

  const canReview = (user?.role === 'security_officer' || user?.role === 'admin') && match.status === 'pending';
  const canConfirmReturn = (user?.role === 'security_officer' || user?.role === 'admin') && match.status === 'approved';
  const pct = Math.round(match.score * 100);

  return (
    <div className="max-w-3xl">
      <div className="mb-5">
        <Link to="/matches" className="flex items-center gap-1.5 text-slate-400 hover:text-white text-sm mb-4 transition-colors w-fit">
          <ArrowLeft size={14} /> Back to Matches
        </Link>
        <div className="flex items-start justify-between">
          <div>
            <h1 className="page-title">Match Review #{match.id}</h1>
            <p className="text-slate-400 text-sm mt-1">Generated {fromNow(match.created_at)}</p>
          </div>
          <StatusBadge status={match.status} />
        </div>
      </div>

      {/* Score hero */}
      <div className="card p-6 mb-4 flex items-center gap-6">
        <div className="flex-shrink-0 w-20 h-20 rounded-2xl bg-slate-800 border-2 border-slate-700 flex flex-col items-center justify-center">
          <span className={`text-3xl font-display font-bold ${scoreColor(match.score)}`}>{pct}</span>
          <span className="text-slate-500 text-xs">% match</span>
        </div>
        <div className="flex-1">
          <p className={`text-lg font-display font-semibold ${scoreColor(match.score)}`}>
            {scoreLabel(match.score)}
          </p>
          <p className="text-slate-400 text-sm mt-0.5 mb-3">
            AI confidence score based on 6 weighted factors
          </p>
          <div className="w-full">
            <ScoreBar score={match.score} />
          </div>
        </div>
      </div>

      {/* Score breakdown */}
      {match.score_breakdown && (
        <div className="card p-5 mb-4">
          <div className="flex items-center gap-2 mb-4">
            <BarChart2 size={14} className="text-brand-400" />
            <p className="section-title text-base">Score Breakdown</p>
          </div>
          <div className="space-y-3">
            {Object.entries(match.score_breakdown).map(([key, val]) => (
              <div key={key} className="flex items-center gap-3">
                <p className="text-slate-400 text-xs w-32 flex-shrink-0">{BREAKDOWN_LABELS[key] || key}</p>
                <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-700 ${scoreBarColor(val)}`}
                    style={{ width: `${Math.round(val * 100)}%` }}
                  />
                </div>
                <span className={`text-xs font-mono w-10 text-right ${scoreColor(val)}`}>
                  {Math.round(val * 100)}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Side-by-side reports */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
        {/* Lost */}
        <div className="card p-5 border-red-500/20">
          <p className="text-xs font-semibold text-red-400 uppercase tracking-wider mb-3">📋 Lost Report</p>
          <CategoryChip category={match.lost_report?.category} />
          {match.lost_report?.brand && <p className="text-slate-300 text-sm mt-2"><span className="text-slate-500">Brand:</span> {match.lost_report.brand} {match.lost_report.model}</p>}
          {match.lost_report?.color && <p className="text-slate-300 text-sm"><span className="text-slate-500">Color:</span> {match.lost_report.color}</p>}
          <p className="text-slate-200 text-sm mt-2 leading-relaxed">{match.lost_report?.description}</p>
          {match.lost_report?.distinctive_features && (
            <p className="text-slate-400 text-xs mt-2 italic">{match.lost_report.distinctive_features}</p>
          )}
          <div className="mt-3 pt-3 border-t border-slate-800">
            <p className="text-slate-500 text-xs">📍 {match.lost_report?.last_seen_location}</p>
            <p className="text-slate-500 text-xs">{formatDate(match.lost_report?.last_seen_datetime)}</p>
            <p className="text-slate-500 text-xs mt-1">Reported by: <span className="text-slate-300">{match.lost_report?.reporter?.full_name}</span></p>
          </div>
          <Link to={`/lost/${match.lost_report_id}`} className="text-brand-400 text-xs hover:text-brand-300 mt-2 inline-block">
            View full report →
          </Link>
        </div>

        {/* Found */}
        <div className="card p-5 border-emerald-500/20">
          <p className="text-xs font-semibold text-emerald-400 uppercase tracking-wider mb-3">📦 Found Report</p>
          <CategoryChip category={match.found_report?.category} />
          {match.found_report?.brand && <p className="text-slate-300 text-sm mt-2"><span className="text-slate-500">Brand:</span> {match.found_report.brand} {match.found_report.model}</p>}
          {match.found_report?.color && <p className="text-slate-300 text-sm"><span className="text-slate-500">Color:</span> {match.found_report.color}</p>}
          <p className="text-slate-200 text-sm mt-2 leading-relaxed">{match.found_report?.description}</p>
          <div className="mt-3 pt-3 border-t border-slate-800">
            <p className="text-slate-500 text-xs">📍 {match.found_report?.found_location}</p>
            <p className="text-slate-500 text-xs">{formatDate(match.found_report?.found_datetime)}</p>
            {match.found_report?.custody_location && (
              <p className="text-emerald-400 text-xs mt-1">🔒 Custody: {match.found_report.custody_location}</p>
            )}
          </div>
          <Link to={`/found/${match.found_report_id}`} className="text-brand-400 text-xs hover:text-brand-300 mt-2 inline-block">
            View full report →
          </Link>
        </div>
      </div>

      {/* Review actions */}
      {canReview && (
        <div className="card p-5 mb-4">
          <div className="flex items-center gap-2 mb-4">
            <GitMerge size={14} className="text-brand-400" />
            <p className="section-title text-base">Security Officer Review</p>
          </div>
          <p className="text-slate-400 text-sm mb-4">
            Verify the match by checking the device physically against the lost report details. 
            Ask the owner for additional proof such as unlock PIN or serial number.
          </p>
          <div className="mb-4">
            <label className="label">Review Notes</label>
            <textarea className="input-field resize-none" rows={3}
              placeholder="Document your verification process, evidence checked, etc."
              value={notes} onChange={e => setNotes(e.target.value)} />
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => reviewMut.mutate({ status: 'rejected' })}
              disabled={reviewMut.isPending}
              className="btn-danger flex items-center gap-2 flex-1 justify-center">
              <XCircle size={15} /> Reject Match
            </button>
            <button
              onClick={() => reviewMut.mutate({ status: 'approved' })}
              disabled={reviewMut.isPending}
              className="btn-primary flex items-center gap-2 flex-1 justify-center bg-emerald-600 hover:bg-emerald-500 focus:ring-emerald-500">
              <CheckCircle size={15} /> Approve Match
            </button>
          </div>
        </div>
      )}

      {/* Confirm return */}
      {canConfirmReturn && (
        <div className="card p-5 bg-emerald-500/5 border-emerald-500/20">
          <div className="flex items-center gap-2 mb-3">
            <Package size={14} className="text-emerald-400" />
            <p className="section-title text-base">Confirm Device Return</p>
          </div>
          <p className="text-slate-400 text-sm mb-4">
            Once the device has been physically returned to {match.lost_report?.reporter?.full_name}, 
            confirm return to close this case.
          </p>
          <button onClick={() => returnMut.mutate()} disabled={returnMut.isPending}
            className="btn-primary flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 focus:ring-emerald-500">
            <Package size={15} /> Confirm Device Returned
          </button>
        </div>
      )}

      {/* Review history */}
      {match.reviewed_by && (
        <div className="card p-5 mt-4">
          <p className="section-title text-base mb-3">Review History</p>
          <div className="space-y-2 text-sm">
            <p className="text-slate-400">Reviewed by: <span className="text-white">{match.reviewed_by?.full_name}</span></p>
            <p className="text-slate-400">At: <span className="text-white">{formatDate(match.reviewed_at)}</span></p>
            {match.review_notes && (
              <p className="text-slate-400">Notes: <span className="text-slate-300 italic">"{match.review_notes}"</span></p>
            )}
            {match.returned_at && (
              <p className="text-emerald-400">✓ Returned on {formatDate(match.returned_at)}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
