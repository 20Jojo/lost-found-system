import { scoreBarColor, scoreColor, scoreLabel, statusBadgeClass, categoryIcon, categoryLabel } from '../../lib/utils';
import { AlertCircle, Inbox } from 'lucide-react';

export function ScoreBar({ score }) {
  const pct = Math.round(score * 100);
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-700 ${scoreBarColor(score)}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className={`text-sm font-mono font-medium tabular-nums ${scoreColor(score)}`}>
        {pct}%
      </span>
    </div>
  );
}

export function StatusBadge({ status }) {
  return (
    <span className={statusBadgeClass(status)}>
      {status?.charAt(0).toUpperCase() + status?.slice(1)}
    </span>
  );
}

export function CategoryChip({ category }) {
  return (
    <span className="inline-flex items-center gap-1 text-xs text-slate-400">
      <span>{categoryIcon(category)}</span>
      <span>{categoryLabel(category)}</span>
    </span>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <div className="w-14 h-14 rounded-2xl bg-slate-800 flex items-center justify-center mb-4">
        <Icon size={24} className="text-slate-500" />
      </div>
      <p className="text-white font-medium mb-1">{title}</p>
      {description && <p className="text-slate-500 text-sm mb-4 max-w-xs">{description}</p>}
      {action}
    </div>
  );
}

export function LoadingSpinner({ size = 20 }) {
  return (
    <div className="flex items-center justify-center py-12">
      <div
        className="border-2 border-slate-700 border-t-brand-500 rounded-full animate-spin"
        style={{ width: size, height: size }}
      />
    </div>
  );
}

export function ErrorBanner({ message }) {
  return (
    <div className="flex items-center gap-2 bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3 text-red-400 text-sm">
      <AlertCircle size={15} />
      <span>{message}</span>
    </div>
  );
}

export function PageHeader({ title, subtitle, action }) {
  return (
    <div className="flex items-start justify-between mb-6">
      <div>
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="text-slate-400 text-sm mt-1">{subtitle}</p>}
      </div>
      {action && <div>{action}</div>}
    </div>
  );
}

export function StatCard({ label, value, icon: Icon, trend, color = 'brand' }) {
  const colorMap = {
    brand: 'text-brand-400 bg-brand-500/10',
    green: 'text-emerald-400 bg-emerald-500/10',
    amber: 'text-amber-400 bg-amber-500/10',
    red: 'text-red-400 bg-red-500/10',
  };
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between mb-3">
        <p className="text-slate-400 text-sm">{label}</p>
        {Icon && (
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${colorMap[color]}`}>
            <Icon size={15} className={colorMap[color].split(' ')[0]} />
          </div>
        )}
      </div>
      <p className="text-3xl font-display font-bold text-white">{value}</p>
      {trend !== undefined && (
        <p className="text-xs text-slate-500 mt-1">{trend}</p>
      )}
    </div>
  );
}
