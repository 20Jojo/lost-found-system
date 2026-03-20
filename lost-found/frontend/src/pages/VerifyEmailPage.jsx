import { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { CheckCircle, XCircle, Loader, Search, Mail } from 'lucide-react';
import { authApi } from '../lib/api';

export default function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const [status, setStatus] = useState('loading'); // loading | success | error
  const [error, setError] = useState('');
  const [resendEmail, setResendEmail] = useState('');
  const [resent, setResent] = useState(false);

  useEffect(() => {
    if (!token) {
      setStatus('error');
      setError('No verification token provided.');
      return;
    }
    authApi.verifyEmail(token)
      .then(() => setStatus('success'))
      .catch(e => {
        setStatus('error');
        setError(e.response?.data?.detail || 'Verification failed.');
      });
  }, [token]);

  const handleResend = async () => {
    if (!resendEmail) return;
    await authApi.resendVerification(resendEmail);
    setResent(true);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md text-center">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-brand-600 mb-6">
          <Search size={22} className="text-white" />
        </div>

        {status === 'loading' && (
          <div className="card p-8">
            <Loader size={40} className="text-brand-400 animate-spin mx-auto mb-4" />
            <p className="text-white font-medium">Verifying your email...</p>
          </div>
        )}

        {status === 'success' && (
          <div className="card p-8">
            <CheckCircle size={48} className="text-emerald-400 mx-auto mb-4" />
            <h1 className="font-display text-2xl font-bold text-white mb-2">Email Verified!</h1>
            <p className="text-slate-400 mb-6">Your account is now active. You can log in.</p>
            <Link to="/login" className="btn-primary inline-flex items-center gap-2">
              Go to Login
            </Link>
          </div>
        )}

        {status === 'error' && (
          <div className="card p-8">
            <XCircle size={48} className="text-red-400 mx-auto mb-4" />
            <h1 className="font-display text-2xl font-bold text-white mb-2">Verification Failed</h1>
            <p className="text-slate-400 mb-6">{error}</p>

            <div className="border-t border-slate-800 pt-5 mt-2">
              <p className="text-slate-400 text-sm mb-3">Request a new verification link:</p>
              {resent ? (
                <p className="text-emerald-400 text-sm flex items-center justify-center gap-2">
                  <Mail size={14} /> Check your inbox for a new link.
                </p>
              ) : (
                <div className="flex gap-2">
                  <input
                    className="input-field flex-1 text-sm"
                    placeholder="your@email.ac.ke"
                    value={resendEmail}
                    onChange={e => setResendEmail(e.target.value)}
                  />
                  <button onClick={handleResend} className="btn-primary text-sm px-4">
                    Send
                  </button>
                </div>
              )}
            </div>

            <Link to="/login" className="text-brand-400 text-sm hover:text-brand-300 mt-4 inline-block">
              Back to login
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
