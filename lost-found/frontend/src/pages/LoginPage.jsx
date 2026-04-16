import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, Eye, EyeOff } from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import toast from 'react-hot-toast';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const { login, isLoading } = useAuthStore();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    const result = await login(email, password);
    if (result.success) {
      toast.success('Welcome back!');
      navigate('/dashboard');
    } else {
      toast.error(result.error);
    }
  };

  const fillDemo = (role) => {
    const creds = {
      admin: ['admin@university.ac.ke', 'admin123'],
      officer: ['officer@staff.ac.ke', 'officer123'],
      student: ['alice@student.ac.ke', 'student123'],
    };
    const [e, p] = creds[role];
    setEmail(e); setPassword(p);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ background: 'var(--bg-base)' }}>
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl mb-4"
            style={{ background: 'var(--brand)' }}>
            <Search size={22} className="text-white" />
          </div>
          <h1 className="font-display text-3xl font-bold" style={{ color: 'var(--text-heading)', fontFamily: 'Syne, sans-serif' }}>FindIt</h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>Intelligent Lost &amp; Found System</p>
        </div>

        {/* Demo credentials */}
        <div className="card p-4 mb-5">
          <p className="text-xs font-medium uppercase tracking-wider mb-2.5" style={{ color: 'var(--text-muted)' }}>Quick demo login</p>
          <div className="flex gap-2">
            {[
              { role: 'admin', label: 'Admin', color: 'var(--brand)' },
              { role: 'officer', label: 'Security', color: '#f59e0b' },
              { role: 'student', label: 'Student', color: '#10b981' },
            ].map(({ role, label, color }) => (
              <button key={role} type="button" onClick={() => fillDemo(role)}
                className="flex-1 text-xs font-medium py-1.5 rounded-lg border transition-colors"
                style={{ color, borderColor: color + '40', background: color + '10' }}
                onMouseEnter={e => e.currentTarget.style.background = color + '20'}
                onMouseLeave={e => e.currentTarget.style.background = color + '10'}>
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Form */}
        <div className="card p-6">
          <h2 className="section-title mb-5">Sign In</h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label">Email address</label>
              <input type="email" className="input-field" placeholder="you@university.ac.ke"
                value={email} onChange={e => setEmail(e.target.value)} required />
            </div>
            <div>
              <label className="label">Password</label>
              <div className="relative">
                <input type={showPwd ? 'text' : 'password'} className="input-field pr-10"
                  placeholder="••••••••" value={password}
                  onChange={e => setPassword(e.target.value)} required />
                <button type="button" onClick={() => setShowPwd(!showPwd)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 transition-colors"
                  style={{ color: 'var(--text-muted)' }}>
                  {showPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              <div className="flex justify-end mt-1">
                <Link to="/forgot-password" className="text-xs hover:underline"
                  style={{ color: 'var(--text-muted)' }}>
                  Forgot password?
                </Link>
              </div>
            </div>
            <button type="submit" className="btn-primary w-full mt-2" disabled={isLoading}>
              {isLoading ? 'Signing in…' : 'Sign In'}
            </button>
          </form>
        </div>

        <p className="text-center text-sm mt-4" style={{ color: 'var(--text-muted)' }}>
          No account?{' '}
          <Link to="/register" style={{ color: 'var(--brand)' }} className="hover:underline">Register here</Link>
        </p>
        <p className="text-center text-xs mt-2" style={{ color: 'var(--text-muted)' }}>
          <Link to="/info" className="hover:underline" style={{ color: 'var(--text-muted)' }}>How it works</Link>
          {' · '}
          <Link to="/info#faq" className="hover:underline" style={{ color: 'var(--text-muted)' }}>FAQ</Link>
          {' · '}
          <Link to="/info#privacy" className="hover:underline" style={{ color: 'var(--text-muted)' }}>Privacy</Link>
        </p>
      </div>
    </div>
  );
}
