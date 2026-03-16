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
      officer: ['officer@university.ac.ke', 'officer123'],
      student: ['alice@student.ac.ke', 'student123'],
    };
    const [e, p] = creds[role];
    setEmail(e);
    setPassword(p);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-brand-600 mb-4">
            <Search size={22} className="text-white" />
          </div>
          <h1 className="font-display text-3xl font-bold text-white">FindIt</h1>
          <p className="text-slate-400 text-sm mt-1">Intelligent Lost &amp; Found System</p>
        </div>

        {/* Demo credentials */}
        <div className="card p-4 mb-5">
          <p className="text-xs text-slate-500 mb-2.5 font-medium uppercase tracking-wider">Quick demo login</p>
          <div className="flex gap-2">
            {[
              { role: 'admin', label: 'Admin', color: 'text-purple-400 border-purple-500/30 hover:bg-purple-500/10' },
              { role: 'officer', label: 'Security', color: 'text-amber-400 border-amber-500/30 hover:bg-amber-500/10' },
              { role: 'student', label: 'Student', color: 'text-brand-400 border-brand-500/30 hover:bg-brand-500/10' },
            ].map(({ role, label, color }) => (
              <button
                key={role}
                type="button"
                onClick={() => fillDemo(role)}
                className={`flex-1 text-xs font-medium py-1.5 rounded-lg border transition-colors ${color}`}
              >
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
              <input
                type="email"
                className="input-field"
                placeholder="you@university.ac.ke"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="label">Password</label>
              <div className="relative">
                <input
                  type={showPwd ? 'text' : 'password'}
                  className="input-field pr-10"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPwd(!showPwd)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                >
                  {showPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
            <button type="submit" className="btn-primary w-full mt-2" disabled={isLoading}>
              {isLoading ? 'Signing in…' : 'Sign In'}
            </button>
          </form>
        </div>

        <p className="text-center text-slate-500 text-sm mt-4">
          No account?{' '}
          <Link to="/register" className="text-brand-400 hover:text-brand-300">
            Register here
          </Link>
        </p>
      </div>
    </div>
  );
}
