import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Search, PackageSearch, PackagePlus,
  GitMerge, Users, LogOut, Radar, ShieldCheck,
  BarChart2, Mail, ScrollText
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { useThemeStore } from '../../store/themeStore';
import ThemeToggle from '../ui/ThemeToggle';

export default function Sidebar() {
  const { user, logout, hasPermission } = useAuthStore();
  const navigate = useNavigate();

  const handleLogout = () => { logout(); navigate('/login'); };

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
    hasPermission('view_system_stats') && { to: '/admin/stats', icon: BarChart2, label: 'System Stats' },
    hasPermission('manage_users') && { to: '/admin/users', icon: Users, label: 'Users' },
    hasPermission('create_invite') && { to: '/admin/invite', icon: Mail, label: 'Invitations' },
    hasPermission('view_audit_logs') && { to: '/admin/audit', icon: ScrollText, label: 'Audit Log' },
  ].filter(Boolean);

  return (
    <aside className="fixed left-0 top-0 h-screen w-60 flex flex-col z-30 sidebar-bg"
      style={{ borderRight: '1px solid var(--border)' }}>

      {/* Logo */}
      <div className="p-5" style={{ borderBottom: '1px solid var(--border)' }}>
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
            style={{ background: 'var(--brand)' }}>
            <Search size={15} className="text-white" />
          </div>
          <div>
            <p className="font-display font-bold text-sm leading-tight" style={{ color: 'var(--text-heading)', fontFamily: 'Syne, sans-serif' }}>FindIt</p>
            <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Lost & Found System</p>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto p-3 space-y-5">
        {navGroups.map((group) => (
          <div key={group.label}>
            <p className="text-[10px] font-semibold uppercase tracking-widest px-3 mb-1.5"
              style={{ color: 'var(--text-muted)' }}>
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.links.map(({ to, icon: Icon, label }) => (
                <NavLink key={to} to={to}
                  className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}>
                  <Icon size={16} /><span>{label}</span>
                </NavLink>
              ))}
            </div>
          </div>
        ))}

        {adminLinks.length > 0 && (
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-widest px-3 mb-1.5"
              style={{ color: 'var(--text-muted)' }}>
              Administration
            </p>
            <div className="space-y-0.5">
              {adminLinks.map(({ to, icon: Icon, label }) => (
                <NavLink key={to} to={to}
                  className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}>
                  <Icon size={16} /><span>{label}</span>
                </NavLink>
              ))}
            </div>
          </div>
        )}
      </nav>

      {/* Theme toggle */}
      <div className="px-3 pb-2">
        <div className="flex items-center justify-between px-1">
          <span className="text-[10px] font-semibold uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>
            Appearance
          </span>
          <ThemeToggle />
        </div>
      </div>

      {/* User footer */}
      <div className="p-3" style={{ borderTop: '1px solid var(--border)' }}>
        <div className="flex items-center gap-3 px-2 py-2 rounded-xl">
          <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0"
            style={{ background: 'var(--brand-subtle)', border: '1px solid var(--brand-border)' }}>
            <span className="text-xs font-bold" style={{ color: 'var(--brand)' }}>
              {user?.full_name?.charAt(0).toUpperCase()}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate" style={{ color: 'var(--text-heading)' }}>{user?.full_name}</p>
            <div className="flex items-center gap-1">
              <p className="text-[10px] capitalize" style={{ color: 'var(--text-muted)' }}>{user?.role?.replace('_', ' ')}</p>
              {user?.is_verified && <ShieldCheck size={9} className="text-emerald-500" />}
            </div>
          </div>
          <button onClick={handleLogout}
            className="p-1.5 rounded-lg transition-colors"
            style={{ color: 'var(--text-muted)' }}
            onMouseEnter={e => e.currentTarget.style.color = '#f87171'}
            onMouseLeave={e => e.currentTarget.style.color = 'var(--text-muted)'}
            title="Logout">
            <LogOut size={14} />
          </button>
        </div>
      </div>
    </aside>
  );
}
