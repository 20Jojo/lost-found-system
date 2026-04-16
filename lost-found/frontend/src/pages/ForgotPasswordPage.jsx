import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Mail, CheckCircle, ArrowLeft } from 'lucide-react';
import { authApi } from '../lib/api';
import toast from 'react-hot-toast';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await authApi.forgotPassword(email);
      setSent(true);
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Something went wrong');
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
            Forgot Password
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
            Enter your email and we'll send you a reset link
          </p>
        </div>

        {sent ? (
          <div className="card p-8 text-center">
            <CheckCircle size={48} className="text-emerald-400 mx-auto mb-4" />
            <h2 className="font-display text-xl font-bold mb-2" style={{ color: 'var(--text-heading)', fontFamily: 'Syne, sans-serif' }}>
              Check your inbox
            </h2>
            <p className="text-sm mb-2" style={{ color: 'var(--text-secondary)' }}>
              If <span style={{ color: 'var(--text-heading)' }} className="font-medium">{email}</span> exists in our system, a reset link has been sent.
            </p>
            <p className="text-sm mb-6" style={{ color: 'var(--text-muted)' }}>
              Open MailHog at{' '}
              <a href="http://localhost:8025" target="_blank" rel="noreferrer"
                style={{ color: 'var(--brand)' }} className="hover:underline">
                localhost:8025
              </a>{' '}
              to view the email.
            </p>
            <Link to="/login" className="btn-primary inline-flex items-center gap-2 text-sm">
              <ArrowLeft size={14} /> Back to Login
            </Link>
          </div>
        ) : (
          <div className="card p-6">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="label">Institutional Email</label>
                <div className="relative">
                  <input
                    type="email"
                    className="input-field pl-10"
                    placeholder="you@student.ac.ke"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    required
                  />
                  <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2"
                    style={{ color: 'var(--text-muted)' }} />
                </div>
              </div>
              <button type="submit" className="btn-primary w-full" disabled={loading}>
                {loading ? 'Sending…' : 'Send Reset Link'}
              </button>
            </form>
          </div>
        )}

        <p className="text-center text-sm mt-4">
          <Link to="/login" className="flex items-center justify-center gap-1 hover:underline"
            style={{ color: 'var(--text-muted)' }}>
            <ArrowLeft size={13} /> Back to Login
          </Link>
        </p>
      </div>
    </div>
  );
}
