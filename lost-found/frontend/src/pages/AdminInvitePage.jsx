import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Mail, Plus, Copy, Check, ShieldCheck, Users } from 'lucide-react';
import { authApi, adminApi } from '../lib/api';
import { PageHeader, LoadingSpinner } from '../components/ui';
import { formatDate } from '../lib/utils';
import toast from 'react-hot-toast';

export default function AdminInvitePage() {
  const qc = useQueryClient();
  const [form, setForm] = useState({ email: '', role: 'student' });
  const [lastInvite, setLastInvite] = useState(null);
  const [copied, setCopied] = useState(false);

  const { data: users, isLoading } = useQuery({
    queryKey: ['admin-users'],
    queryFn: () => adminApi.users({ limit: 100 }).then(r => r.data),
  });

  const inviteMut = useMutation({
    mutationFn: (data) => authApi.createInvite(data),
    onSuccess: (res) => {
      setLastInvite(res.data);
      toast.success(`Invite sent to ${form.email}`);
      setForm({ email: '', role: 'student' });
    },
    onError: (e) => toast.error(e.response?.data?.detail || 'Failed to send invite'),
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    inviteMut.mutate(form);
  };

  const copyLink = (token) => {
    const url = `${window.location.origin}/register?invite=${token}`;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const pendingUsers = users?.filter(u => !u.is_verified) || [];
  const verifiedUsers = users?.filter(u => u.is_verified) || [];

  return (
    <div>
      <PageHeader
        title="Invite Management"
        subtitle="Send role-specific invitations to institutional email addresses"
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        {/* Invite form */}
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <Mail size={14} className="text-brand-400" />
            <p className="section-title text-base">Send Invitation</p>
          </div>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label">Institutional Email</label>
              <input
                type="email"
                className="input-field"
                placeholder="officer@staff.ac.ke"
                value={form.email}
                onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                required
              />
            </div>
            <div>
              <label className="label">Role to Grant</label>
              <select
                className="input-field"
                value={form.role}
                onChange={e => setForm(f => ({ ...f, role: e.target.value }))}
              >
                <option value="student">Student</option>
                <option value="security_officer">Security Officer</option>
                <option value="admin" disabled>Admin (configured at setup only)</option>
              </select>
            </div>
            <button type="submit" className="btn-primary w-full flex items-center justify-center gap-2"
              disabled={inviteMut.isPending}>
              <Plus size={15} />
              {inviteMut.isPending ? 'Sending…' : 'Send Invitation'}
            </button>
          </form>

          {/* Last invite token */}
          {lastInvite && (
            <div className="mt-4 p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-xl">
              <p className="text-emerald-400 text-xs font-medium mb-2">Invite sent! Copy the link:</p>
              <div className="flex items-center gap-2">
                <code className="text-slate-300 text-xs bg-slate-800 px-2 py-1.5 rounded-lg flex-1 truncate">
                  {window.location.origin}/register?invite={lastInvite.token}
                </code>
                <button
                  onClick={() => copyLink(lastInvite.token)}
                  className="btn-secondary text-xs px-3 py-1.5 flex items-center gap-1"
                >
                  {copied ? <><Check size={12} /> Copied</> : <><Copy size={12} /> Copy</>}
                </button>
              </div>
              <p className="text-slate-500 text-xs mt-2">
                Or view the email in MailHog: <span className="text-brand-400">http://localhost:8025</span>
              </p>
            </div>
          )}
        </div>

        {/* Stats */}
        <div className="space-y-4">
          <div className="card p-5">
            <div className="flex items-center gap-2 mb-3">
              <Users size={14} className="text-brand-400" />
              <p className="section-title text-base">Account Status</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-emerald-500/10 rounded-xl p-3">
                <p className="text-2xl font-display font-bold text-emerald-400">{verifiedUsers.length}</p>
                <p className="text-slate-500 text-xs mt-0.5">Verified accounts</p>
              </div>
              <div className="bg-amber-500/10 rounded-xl p-3">
                <p className="text-2xl font-display font-bold text-amber-400">{pendingUsers.length}</p>
                <p className="text-slate-500 text-xs mt-0.5">Pending verification</p>
              </div>
            </div>
          </div>

          {pendingUsers.length > 0 && (
            <div className="card p-5">
              <p className="section-title text-base mb-3">Unverified Accounts</p>
              <div className="space-y-2">
                {pendingUsers.map(u => (
                  <div key={u.id} className="flex items-center gap-3 text-sm">
                    <div className="w-7 h-7 rounded-full bg-amber-500/20 flex items-center justify-center flex-shrink-0">
                      <span className="text-amber-400 text-xs font-bold">{u.full_name?.charAt(0)}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-white text-sm truncate">{u.full_name}</p>
                      <p className="text-slate-500 text-xs truncate">{u.email}</p>
                    </div>
                    <span className="badge badge-yellow">Pending</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* All users table */}
      {isLoading ? <LoadingSpinner /> : (
        <div className="card overflow-hidden">
          <div className="p-5 border-b border-slate-800">
            <p className="section-title">All Users ({users?.length})</p>
          </div>
          <table className="w-full">
            <thead className="border-b border-slate-800">
              <tr>
                <th className="th">User</th>
                <th className="th">Role</th>
                <th className="th">Verified</th>
                <th className="th">Status</th>
                <th className="th">Joined</th>
              </tr>
            </thead>
            <tbody>
              {users?.map(u => (
                <tr key={u.id} className="border-b border-slate-800/50 hover:bg-slate-800/30 transition-colors">
                  <td className="td">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-brand-600/20 border border-brand-600/30 flex items-center justify-center flex-shrink-0">
                        <span className="text-brand-300 text-xs font-bold">{u.full_name?.charAt(0)}</span>
                      </div>
                      <div>
                        <p className="text-white text-sm">{u.full_name}</p>
                        <p className="text-slate-500 text-xs">{u.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="td">
                    <span className={`badge ${u.role === 'admin' ? 'badge-red' : u.role === 'security_officer' ? 'badge-yellow' : 'badge-blue'}`}>
                      {u.role.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="td">
                    {u.is_verified
                      ? <span className="text-emerald-400 text-xs flex items-center gap-1"><ShieldCheck size={11} /> Verified</span>
                      : <span className="text-amber-400 text-xs">Pending</span>}
                  </td>
                  <td className="td">
                    <span className={u.is_active ? 'badge-green' : 'badge-red'}>
                      {u.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="td">
                    <span className="text-slate-500 text-xs">{formatDate(u.created_at)}</span>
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
