import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { GitMerge, Filter, Sparkles } from 'lucide-react';
import { matchApi } from '../lib/api';
import { PageHeader, LoadingSpinner, EmptyState, StatusBadge, ScoreBar, CategoryChip } from '../components/ui';
import { fromNow, scoreLabel, scoreColor } from '../lib/utils';

export default function MatchesPage() {
  const [status, setStatus] = useState('');
  const [minScore, setMinScore] = useState(0.5);

  const { data: matches, isLoading } = useQuery({
    queryKey: ['matches', { status, minScore }],
    queryFn: () => matchApi.list({
      status: status || undefined,
      min_score: minScore,
      limit: 50,
    }).then(r => r.data),
  });

  return (
    <div>
      <PageHeader
        title="Match Results"
        subtitle="AI-generated matches between lost and found reports"
      />

      {/* Explainer */}
      <div className="flex items-start gap-3 bg-slate-800/60 border border-slate-700 rounded-xl px-4 py-3 mb-5">
        <Sparkles size={15} className="text-brand-400 mt-0.5 flex-shrink-0" />
        <p className="text-sm text-slate-400">
          The matching engine uses semantic NLP similarity combined with category, time, location,
          brand, and color scoring to rank potential matches. Scores above <span className="text-emerald-400 font-medium">75%</span> are
          strong matches; <span className="text-amber-400 font-medium">55–75%</span> are likely; below that are weak.
        </p>
      </div>

      {/* Filters */}
      <div className="card p-4 mb-5 flex flex-wrap gap-3 items-center">
        <Filter size={14} className="text-slate-500" />
        <select className="input-field w-40 py-2 text-sm" value={status}
          onChange={e => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="returned">Returned</option>
        </select>
        <div className="flex items-center gap-2">
          <label className="text-slate-500 text-xs">Min score:</label>
          <input type="range" min="0" max="1" step="0.05" value={minScore}
            onChange={e => setMinScore(parseFloat(e.target.value))}
            className="w-24 accent-brand-500" />
          <span className={`text-xs font-mono font-medium ${scoreColor(minScore)}`}>
            {Math.round(minScore * 100)}%
          </span>
        </div>
      </div>

      {isLoading ? <LoadingSpinner /> : !matches?.length ? (
        <EmptyState
          icon={GitMerge}
          title="No matches found"
          description="Matches appear automatically when lost and found reports are submitted."
        />
      ) : (
        <div className="space-y-3">
          {matches.map((m) => (
            <Link key={m.id} to={`/matches/${m.id}`}
              className="card-hover block p-5 transition-all">
              <div className="flex items-start gap-4">
                {/* Score circle */}
                <div className="flex-shrink-0 w-14 h-14 rounded-2xl bg-slate-800 border border-slate-700 flex flex-col items-center justify-center">
                  <span className={`text-lg font-display font-bold ${scoreColor(m.score)}`}>
                    {Math.round(m.score * 100)}
                  </span>
                  <span className="text-slate-600 text-[9px]">%</span>
                </div>

                <div className="flex-1 min-w-0 grid grid-cols-1 md:grid-cols-2 gap-3">
                  {/* Lost report */}
                  <div className="bg-red-500/5 border border-red-500/15 rounded-xl p-3">
                    <p className="text-[10px] font-semibold text-red-400 uppercase tracking-wider mb-1">Lost</p>
                    <CategoryChip category={m.lost_report?.category} />
                    <p className="text-white text-sm mt-1 truncate">{m.lost_report?.description?.slice(0, 65)}…</p>
                    <p className="text-slate-500 text-xs mt-1">📍 {m.lost_report?.last_seen_location}</p>
                    <p className="text-slate-600 text-xs">{fromNow(m.lost_report?.last_seen_datetime)}</p>
                  </div>

                  {/* Found report */}
                  <div className="bg-emerald-500/5 border border-emerald-500/15 rounded-xl p-3">
                    <p className="text-[10px] font-semibold text-emerald-400 uppercase tracking-wider mb-1">Found</p>
                    <CategoryChip category={m.found_report?.category} />
                    <p className="text-white text-sm mt-1 truncate">{m.found_report?.description?.slice(0, 65)}…</p>
                    <p className="text-slate-500 text-xs mt-1">📍 {m.found_report?.found_location}</p>
                    <p className="text-slate-600 text-xs">{fromNow(m.found_report?.found_datetime)}</p>
                  </div>
                </div>

                <div className="flex-shrink-0 flex flex-col items-end gap-2">
                  <StatusBadge status={m.status} />
                  <p className={`text-xs font-medium ${scoreColor(m.score)}`}>{scoreLabel(m.score)}</p>
                  <div className="w-24">
                    <ScoreBar score={m.score} />
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
