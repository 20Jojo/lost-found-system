import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Users, ShieldCheck, UserX, UserCheck } from 'lucide-react';
import { adminApi } from '../lib/api';
import { PageHeader, LoadingSpinner, StatusBadge } from '../components/ui';
import { formatDate } from '../lib/utils';
import toast from 'react-hot-toast';

const roleColors = {
  admin: 'badge-red',
  security_officer: 'badge-yellow',
  student: 'badge-blue',
};

export default function AdminUsersPage() {
  const qc = useQueryClient();

  const { data: users, isLoading } = useQuery({
    queryKey: ['admin-users'],
    queryFn: () => adminApi.users({ limit: 100 }).then(r => r.data),
  });

  const toggleMut = useMutation({
    mutationFn: (id) => adminApi.toggleUser(id),
    onSuccess: () => {
      qc.invalidateQueries(['admin-users']);
      toast.success('User status updated');
    },
  });

  const roleMut = useMutation({
    mutationFn: ({ id, role }) => adminApi.changeRole(id, role),
    onSuccess: () => {
      qc.invalidateQueries(['admin-users']);
      toast.success('Role updated');
    },
  });

  return (
    <div>
      <PageHeader
        title="User Management"
        subtitle={`${users?.length ?? '…'} registered users`}
        action={
          <div className="flex items-center gap-2 text-slate-500 text-sm">
            <ShieldCheck size={14} />
            <span>Admin Panel</span>
          </div>
        }
      />

      {isLoading ? <LoadingSpinner /> : (
        <div className="card overflow-hidden">
          <table className="w-full">
            <thead className="border-b border-slate-800">
              <tr>
                <th className="th">User</th>
                <th className="th">Student ID</th>
                <th className="th">Role</th>
                <th className="th">Joined</th>
                <th className="th">Status</th>
                <th className="th">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users?.map(u => (
                <tr key={u.id} className="border-b border-slate-800/50 hover:bg-slate-800/30 transition-colors">
                  <td className="td">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-brand-600/20 border border-brand-600/30 flex items-center justify-center flex-shrink-0">
                        <span className="text-brand-300 text-xs font-bold">{u.full_name?.charAt(0)}</span>
                      </div>
                      <div>
                        <p className="text-white text-sm font-medium">{u.full_name}</p>
                        <p className="text-slate-500 text-xs">{u.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="td">
                    <span className="text-slate-400 font-mono text-xs">{u.student_id || '—'}</span>
                  </td>
                  <td className="td">
                    <select
                      className="bg-slate-800 border border-slate-700 rounded-lg text-xs px-2 py-1.5 text-slate-300"
                      value={u.role}
                      onChange={e => roleMut.mutate({ id: u.id, role: e.target.value })}
                    >
                      <option value="student">Student</option>
                      <option value="security_officer">Security Officer</option>
                      <option value="admin">Admin</option>
                    </select>
                  </td>
                  <td className="td">
                    <span className="text-slate-500 text-xs font-mono">{formatDate(u.created_at)}</span>
                  </td>
                  <td className="td">
                    <span className={u.is_active ? 'badge-green' : 'badge-red'}>
                      {u.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="td">
                    <button
                      onClick={() => toggleMut.mutate(u.id)}
                      className={`flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg transition-colors ${
                        u.is_active
                          ? 'text-red-400 hover:bg-red-500/10'
                          : 'text-emerald-400 hover:bg-emerald-500/10'
                      }`}
                    >
                      {u.is_active ? <><UserX size={12} /> Deactivate</> : <><UserCheck size={12} /> Activate</>}
                    </button>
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
