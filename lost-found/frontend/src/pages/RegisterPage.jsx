import { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Search, CheckCircle, Info } from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { authApi } from '../lib/api';
import toast from 'react-hot-toast';

const ALLOWED_DOMAINS = ['university.ac.ke', 'student.ac.ke', 'staff.ac.ke'];
const INVITE_ONLY_DOMAINS = ['university.ac.ke', 'staff.ac.ke'];

export default function RegisterPage() {
  const [searchParams] = useSearchParams();
  const inviteToken = searchParams.get('invite');
  const [form, setForm] = useState({
    full_name: '', email: '', student_id: '', phone: '', password: '',
    invite_token: inviteToken || '',
  });
  const [inviteInfo, setInviteInfo] = useState(null);
  const [domainValid, setDomainValid] = useState(null);
  const [inviteOnlyDomain, setInviteOnlyDomain] = useState(false);
  const [registered, setRegistered] = useState(false);
  const { register, isLoading } = useAuthStore();

  useEffect(() => {
    if (inviteToken) {
      authApi.validateInvite(inviteToken)
        .then(res => {
          setInviteInfo(res.data);
          setForm(f => ({ ...f, email: res.data.email }));
        })
        .catch(() => toast.error('Invalid or expired invite link'));
    }
  }, [inviteToken]);

  const set = (k, v) => {
    setForm(f => ({ ...f, [k]: v }));
    if (k === 'email') {
      const domain = v.split('@')[1]?.toLowerCase();
      setDomainValid(domain ? ALLOWED_DOMAINS.includes(domain) : null);
      setInviteOnlyDomain(domain ? INVITE_ONLY_DOMAINS.includes(domain) : false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (domainValid === false) { toast.error(`Email must be from: ${ALLOWED_DOMAINS.join(', ')}`); return; }
    if (inviteOnlyDomain && !form.invite_token) {
      toast.error('Staff and university accounts require an invite link from an administrator.');
      return;
    }
    const result = await register(form);
    if (result.success) setRegistered(true);
    else toast.error(result.error);
  };

  if (registered) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="w-full max-w-md text-center">
          <div className="card p-8">
            <CheckCircle size={48} className="text-emerald-400 mx-auto mb-4" />
            <h1 className="font-display text-2xl font-bold text-white mb-2">Check your inbox!</h1>
            <p className="text-slate-400 mb-2">Verification link sent to <span className="text-white font-medium">{form.email}</span></p>
            <p className="text-slate-500 text-sm mb-6">View it in MailHog: <span className="text-brand-400">http://localhost:8025</span></p>
            <Link to="/login" className="text-brand-400 hover:text-brand-300 text-sm">Back to login</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-brand-600 mb-4">
            <Search size={22} className="text-white" />
          </div>
          <h1 className="font-display text-3xl font-bold text-white">Create Account</h1>
          <p className="text-slate-400 text-sm mt-1">{inviteInfo ? `Invited as ${inviteInfo.role.replace('_',' ')}` : 'Join with your institutional email'}</p>
        </div>
        <div className="flex items-start gap-2 bg-slate-800/60 border border-slate-700 rounded-xl px-4 py-3 mb-5">
          <Info size={14} className="text-brand-400 mt-0.5 flex-shrink-0" />
          <p className="text-slate-400 text-xs">
            Students register with <span className="text-slate-300">@student.ac.ke</span>. 
            Staff and officer accounts require an <span className="text-slate-300">admin invite link</span>. 
            Admin access is configured at system setup only.
          </p>
        </div>
        <div className="card p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label">Full Name</label>
              <input className="input-field" placeholder="Alice Wanjiru" value={form.full_name} onChange={e => set('full_name', e.target.value)} required />
            </div>
            <div>
              <label className="label">Institutional Email</label>
              <div className="relative">
                <input type="email"
                  className={`input-field pr-8 ${domainValid===false ? 'border-red-500 focus:border-red-500' : domainValid===true ? 'border-emerald-500' : ''}`}
                  placeholder="you@student.ac.ke" value={form.email}
                  onChange={e => set('email', e.target.value)} disabled={!!inviteInfo} required />
                {domainValid === true && <CheckCircle size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-emerald-400" />}
              </div>
              {domainValid === false && <p className="text-red-400 text-xs mt-1">Domain not allowed. Use your institutional email.</p>}
              {inviteInfo && <p className="text-emerald-400 text-xs mt-1">✓ Invited as {inviteInfo.role.replace('_', ' ')}</p>}
              {inviteOnlyDomain && !inviteInfo && (
                <div className="mt-2 flex items-start gap-2 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2">
                  <Info size={13} className="text-amber-400 mt-0.5 flex-shrink-0" />
                  <p className="text-amber-300 text-xs">Staff and university accounts require an invite link from an administrator. You cannot self-register with this email domain.</p>
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Student ID</label>
                <input className="input-field" placeholder="S001234" value={form.student_id} onChange={e => set('student_id', e.target.value)} />
              </div>
              <div>
                <label className="label">Phone</label>
                <input className="input-field" placeholder="+254 7XX XXX XXX" value={form.phone} onChange={e => set('phone', e.target.value)} />
              </div>
            </div>
            <div>
              <label className="label">Password</label>
              <input type="password" className="input-field" placeholder="Min. 6 characters" value={form.password} onChange={e => set('password', e.target.value)} minLength={6} required />
            </div>
            <button type="submit" className="btn-primary w-full mt-2" disabled={isLoading || domainValid === false}>
              {isLoading ? 'Creating account…' : 'Create Account'}
            </button>
          </form>
        </div>
        <p className="text-center text-slate-500 text-sm mt-4">
          Already have an account? <Link to="/login" className="text-brand-400 hover:text-brand-300">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
