import { useState, useEffect } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { Search, Eye, EyeOff, CheckCircle, XCircle, Loader } from 'lucide-react';
import { authApi } from '../lib/api';
import toast from 'react-hot-toast';

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const navigate = useNavigate();

  const [tokenStatus, setTokenStatus] = useState('validating'); // validating | valid | invalid
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!token) { setTokenStatus('invalid'); return; }
    authApi.validateResetToken(token)
      .then(res => {
        setEmail(res.data.email);
        setTokenStatus('valid');
      })
      .catch(() => setTokenStatus('invalid'));
  }, [token]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (password !== confirm) {
      toast.error('Passwords do not match');
      return;
    }
    if (password.length < 6) {
      toast.error('Password must be at least 6 characters');
      return;
    }
    setLoading(true);
    try {
      await authApi.resetPassword(token, password);
      setDone(true);
      toast.success('Password reset successfully!');
      setTimeout(() => navigate('/login'), 2500);
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Reset failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ background: 'var(--bg-base)' }}>
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl mb-4"
            style={{ background: 'var(--brand)' }}>
            <Search size={22} className="text-white" />
          </div>
          <h1 className="font-display text-3xl font-bold" style={{ color: 'var(--text-heading)', fontFamily: 'Syne, sans-serif' }}>
            Reset Password
          </h1>
        </div>

        {tokenStatus === 'validating' && (
          <div className="card p-8 text-center">
            <Loader size={36} className="animate-spin mx-auto mb-3" style={{ color: 'var(--brand)' }} />
            <p style={{ color: 'var(--text-secondary)' }} className="text-sm">Validating reset link…</p>
          </div>
        )}

        {tokenStatus === 'invalid' && (
          <div className="card p-8 text-center">
            <XCircle size={48} className="text-red-400 mx-auto mb-4" />
            <h2 className="font-display text-xl font-bold mb-2" style={{ color: 'var(--text-heading)', fontFamily: 'Syne, sans-serif' }}>
              Invalid or Expired Link
            </h2>
            <p className="text-sm mb-6" style={{ color: 'var(--text-secondary)' }}>
              This reset link is no longer valid. Please request a new one.
            </p>
            <Link to="/forgot-password" className="btn-primary text-sm">
              Request New Link
            </Link>
          </div>
        )}

        {tokenStatus === 'valid' && !done && (
          <div className="card p-6">
            <p className="text-sm mb-4" style={{ color: 'var(--text-secondary)' }}>
              Setting new password for <span style={{ color: 'var(--text-heading)' }} className="font-medium">{email}</span>
            </p>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="label">New Password</label>
                <div className="relative">
                  <input
                    type={showPwd ? 'text' : 'password'}
                    className="input-field pr-10"
                    placeholder="Min. 6 characters"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    minLength={6}
                    required
                  />
                  <button type="button" onClick={() => setShowPwd(!showPwd)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 transition-colors"
                    style={{ color: 'var(--text-muted)' }}>
                    {showPwd ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>
              <div>
                <label className="label">Confirm New Password</label>
                <input
                  type={showPwd ? 'text' : 'password'}
                  className={`input-field ${confirm && confirm !== password ? 'border-red-500' : confirm && confirm === password ? 'border-emerald-500' : ''}`}
                  placeholder="Repeat password"
                  value={confirm}
                  onChange={e => setConfirm(e.target.value)}
                  required
                />
                {confirm && confirm !== password && (
                  <p className="text-red-400 text-xs mt-1">Passwords do not match</p>
                )}
              </div>
              <button type="submit" className="btn-primary w-full"
                disabled={loading || (confirm && confirm !== password)}>
                {loading ? 'Resetting…' : 'Reset Password'}
              </button>
            </form>
          </div>
        )}

        {done && (
          <div className="card p-8 text-center">
            <CheckCircle size={48} className="text-emerald-400 mx-auto mb-4" />
            <h2 className="font-display text-xl font-bold mb-2" style={{ color: 'var(--text-heading)', fontFamily: 'Syne, sans-serif' }}>
              Password Reset!
            </h2>
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              Redirecting you to login…
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
