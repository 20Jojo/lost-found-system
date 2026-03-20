import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Shield, Filter } from 'lucide-react';
import { adminApi } from '../lib/api';
import { PageHeader, LoadingSpinner } from '../components/ui';
import { formatDate } from '../lib/utils';

const ACTION_COLORS = {
  'user.registered': 'text-brand-400',
  'user.login': 'text-slate-400',
  'user.verified_email': 'text-emerald-400',
  'user.deactivated': 'text-red-400',
  'user.activated': 'text-emerald-400',
  'role.changed': 'text-amber-400',
  'invite.created': 'text-purple-400',
  'invite.used': 'text-purple-400',
  'lost_report.created': 'text-blue-400',
  'found_report.created': 'text-cyan-400',
  'found_report.custody_taken': 'text-cyan-400',
  'match.approved': 'text-emerald-400',
  'match.rejected': 'text-red-400',
  'match.returned': 'text-emerald-400',
  'claim.submitted': 'text-amber-400',
  'claim.approved': 'text-emerald-400',
  'claim.rejected': 'text-red-400',
};

export default function AuditLogPage() {
  const [actionFilter, setActionFilter] = useState('');

  const { data: logs, isLoading } = useQuery({
    queryKey: ['audit-logs', actionFilter],
    queryFn: () => adminApi.auditLogs({ action: actionFilter || undefined, limit: 100 }).then(r => r.data),
    refetchInterval: 15000,
  });

  return (
    <div>
      <PageHeader
        title="Audit Log"
        subtitle="Every sensitive action taken in the system"
      />

      <div className="card p-4 mb-5 flex gap-3 items-center">
        <Filter size={14} className="text-slate-500" />
        <select
          className="input-field w-56 py-2 text-sm"
          value={actionFilter}
          onChange={e => setActionFilter(e.target.value)}
        >
          <option value="">All actions</option>
          <optgroup label="Auth">
            <option value="user.registered">User Registered</option>
            <option value="user.login">User Login</option>
            <option value="user.verified_email">Email Verified</option>
            <option value="user.deactivated">User Deactivated</option>
          </optgroup>
          <optgroup label="Roles">
            <option value="role.changed">Role Changed</option>
            <option value="invite.created">Invite Created</option>
          </optgroup>
          <optgroup label="Reports">
            <option value="lost_report.created">Lost Report Created</option>
            <option value="found_report.created">Found Report Created</option>
            <option value="found_report.custody_taken">Custody Taken</option>
          </optgroup>
          <optgroup label="Matches">
            <option value="match.approved">Match Approved</option>
            <option value="match.rejected">Match Rejected</option>
            <option value="match.returned">Device Returned</option>
          </optgroup>
          <optgroup label="Claims">
            <option value="claim.submitted">Claim Submitted</option>
            <option value="claim.approved">Claim Approved</option>
            <option value="claim.rejected">Claim Rejected</option>
          </optgroup>
        </select>
        <span className="text-slate-500 text-sm">{logs?.length ?? '…'} entries</span>
      </div>

      {isLoading ? <LoadingSpinner /> : (
        <div className="card overflow-hidden">
          <table className="w-full">
            <thead className="border-b border-slate-800">
              <tr>
                <th className="th">Action</th>
                <th className="th">User</th>
                <th className="th">Entity</th>
                <th className="th">Details</th>
                <th className="th">IP</th>
                <th className="th">Time</th>
              </tr>
            </thead>
            <tbody>
              {logs?.map(log => (
                <tr key={log.id} className="border-b border-slate-800/50 hover:bg-slate-800/20 transition-colors">
                  <td className="td">
                    <div className="flex items-center gap-2">
                      <div className="w-1.5 h-1.5 rounded-full bg-current flex-shrink-0"
                        style={{ color: ACTION_COLORS[log.action]?.replace('text-', '') }} />
                      <span className={`font-mono text-xs ${ACTION_COLORS[log.action] || 'text-slate-400'}`}>
                        {log.action}
                      </span>
                    </div>
                  </td>
                  <td className="td">
                    <p className="text-slate-300 text-sm">{log.user_name || <span className="text-slate-600">System</span>}</p>
                  </td>
                  <td className="td">
                    {log.entity_type && (
                      <span className="text-slate-500 text-xs font-mono">
                        {log.entity_type}#{log.entity_id}
                      </span>
                    )}
                  </td>
                  <td className="td">
                    {log.details && Object.keys(log.details).length > 0 && (
                      <span className="text-slate-500 text-xs font-mono truncate max-w-[180px] block">
                        {JSON.stringify(log.details).slice(0, 60)}
                      </span>
                    )}
                  </td>
                  <td className="td">
                    <span className="text-slate-600 text-xs font-mono">{log.ip_address}</span>
                  </td>
                  <td className="td">
                    <span className="text-slate-500 text-xs font-mono">{formatDate(log.created_at)}</span>
                  </td>
                </tr>
              ))}
              {!logs?.length && (
                <tr>
                  <td colSpan={6} className="td text-center text-slate-500 py-10">No audit logs yet</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
