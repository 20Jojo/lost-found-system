import { Sun, Moon, Monitor } from 'lucide-react';
import { useThemeStore } from '../../store/themeStore';

const options = [
  { value: 'light', icon: Sun, label: 'Light' },
  { value: 'system', icon: Monitor, label: 'System' },
  { value: 'dark', icon: Moon, label: 'Dark' },
];

export default function ThemeToggle() {
  const { theme, setTheme } = useThemeStore();

  return (
    <div className="flex items-center gap-0.5 p-1 rounded-xl" style={{ background: 'var(--bg-card-hover)', border: '1px solid var(--border)' }}>
      {options.map(({ value, icon: Icon, label }) => (
        <button
          key={value}
          onClick={() => setTheme(value)}
          title={label}
          className={`p-1 rounded-md transition-all duration-150 ${
            theme === value
              ? 'text-white shadow-sm'
              : 'hover:opacity-70'
          }`}
          style={{
            background: theme === value ? 'var(--brand)' : 'transparent',
            color: theme === value ? 'white' : 'var(--text-muted)',
          }}
        >
          <Icon size={11} />
        </button>
      ))}
    </div>
  );
}
