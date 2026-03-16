import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Search, PackageSearch, PackagePlus, 
  GitMerge, Users, LogOut, Radar, ShieldCheck
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';

const navGroups = [
  {
    label: 'Overview',
    links: [
      { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
      { to: '/matches', icon: GitMerge, label: 'Matches' },
    ],
  },
  {
    label: 'Reports',
    links: [
      { to: '/lost', icon: Search, label: 'Lost Devices' },
      { to: '/found', icon: PackageSearch, label: 'Found Devices' },
      { to: '/report/lost', icon: PackagePlus, label: 'Report Lost' },
      { to: '/report/found', icon: Radar, label: 'Report Found' },
    ],
  },
];

const adminLinks = [
  { to: '/admin/users', icon: Users, label: 'Users' },
  { to: '/admin/stats', icon: ShieldCheck, label: 'System' },
];

export default function Sidebar() {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <aside className="fixed left-0 top-0 h-screen w-60 bg-slate-950 border-r border-slate-800/70 flex flex-col z-30">
      {/* Logo */}
      <div className="p-5 border-b border-slate-800/70">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-brand-600 flex items-center justify-center flex-shrink-0">
            <Search size={15} className="text-white" />
          </div>
          <div>
            <p className="font-display font-bold text-white text-sm leading-tight">FindIt</p>
            <p className="text-slate-500 text-[10px]">Lost & Found System</p>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto p-3 space-y-5">
        {navGroups.map((group) => (
          <div key={group.label}>
            <p className="text-[10px] font-semibold text-slate-600 uppercase tracking-widest px-3 mb-1.5">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.links.map(({ to, icon: Icon, label }) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) =>
                    `nav-link ${isActive ? 'nav-link-active' : ''}`
                  }
                >
                  <Icon size={16} />
                  <span>{label}</span>
                </NavLink>
              ))}
            </div>
          </div>
        ))}

        {/* Admin section */}
        {(user?.role === 'admin' || user?.role === 'security_officer') && (
          <div>
            <p className="text-[10px] font-semibold text-slate-600 uppercase tracking-widest px-3 mb-1.5">
              Administration
            </p>
            <div className="space-y-0.5">
              {adminLinks.map(({ to, icon: Icon, label }) => {
                if (to === '/admin/users' && user?.role !== 'admin') return null;
                return (
                  <NavLink
                    key={to}
                    to={to}
                    className={({ isActive }) =>
                      `nav-link ${isActive ? 'nav-link-active' : ''}`
                    }
                  >
                    <Icon size={16} />
                    <span>{label}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        )}
      </nav>

      {/* User footer */}
      <div className="p-3 border-t border-slate-800/70">
        <div className="flex items-center gap-3 px-2 py-2 rounded-xl">
          <div className="w-8 h-8 rounded-full bg-brand-600/30 border border-brand-600/40 flex items-center justify-center flex-shrink-0">
            <span className="text-brand-300 text-xs font-bold">
              {user?.full_name?.charAt(0).toUpperCase()}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-white truncate">{user?.full_name}</p>
            <p className="text-[10px] text-slate-500 capitalize">{user?.role?.replace('_', ' ')}</p>
          </div>
          <button
            onClick={handleLogout}
            className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-400/10 transition-colors"
            title="Logout"
          >
            <LogOut size={14} />
          </button>
        </div>
      </div>
    </aside>
  );
}
