import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import toast from 'react-hot-toast';

export default function RegisterPage() {
  const [form, setForm] = useState({
    full_name: '', email: '', student_id: '', phone: '', password: '', role: 'student'
  });
  const { register, isLoading } = useAuthStore();
  const navigate = useNavigate();

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    const result = await register(form);
    if (result.success) {
      toast.success('Account created! Please log in.');
      navigate('/login');
    } else {
      toast.error(result.error);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-brand-600 mb-4">
            <Search size={22} className="text-white" />
          </div>
          <h1 className="font-display text-3xl font-bold text-white">Create Account</h1>
          <p className="text-slate-400 text-sm mt-1">Join FindIt to report lost or found devices</p>
        </div>

        <div className="card p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label">Full Name</label>
              <input className="input-field" placeholder="Alice Wanjiru" value={form.full_name}
                onChange={e => set('full_name', e.target.value)} required />
            </div>
            <div>
              <label className="label">Email</label>
              <input type="email" className="input-field" placeholder="alice@student.ac.ke"
                value={form.email} onChange={e => set('email', e.target.value)} required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Student ID</label>
                <input className="input-field" placeholder="S001234" value={form.student_id}
                  onChange={e => set('student_id', e.target.value)} />
              </div>
              <div>
                <label className="label">Phone</label>
                <input className="input-field" placeholder="+254 7XX XXX XXX" value={form.phone}
                  onChange={e => set('phone', e.target.value)} />
              </div>
            </div>
            <div>
              <label className="label">Password</label>
              <input type="password" className="input-field" placeholder="Min. 8 characters"
                value={form.password} onChange={e => set('password', e.target.value)}
                minLength={6} required />
            </div>
            <div>
              <label className="label">Role</label>
              <select className="input-field" value={form.role} onChange={e => set('role', e.target.value)}>
                <option value="student">Student / Staff</option>
                <option value="security_officer">Security Officer</option>
              </select>
            </div>
            <button type="submit" className="btn-primary w-full mt-2" disabled={isLoading}>
              {isLoading ? 'Creating account…' : 'Create Account'}
            </button>
          </form>
        </div>
        <p className="text-center text-slate-500 text-sm mt-4">
          Already have an account?{' '}
          <Link to="/login" className="text-brand-400 hover:text-brand-300">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
