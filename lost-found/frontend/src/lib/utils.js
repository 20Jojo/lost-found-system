import { format, formatDistanceToNow } from 'date-fns';

export const formatDate = (d) => d ? format(new Date(d), 'dd MMM yyyy, HH:mm') : '—';
export const fromNow = (d) => d ? formatDistanceToNow(new Date(d), { addSuffix: true }) : '—';

export const scoreColor = (s) => {
  if (s >= 0.75) return 'text-emerald-400';
  if (s >= 0.55) return 'text-amber-400';
  return 'text-red-400';
};

export const scoreBarColor = (s) => {
  if (s >= 0.75) return 'bg-emerald-500';
  if (s >= 0.55) return 'bg-amber-500';
  return 'bg-red-500';
};

export const scoreLabel = (s) => {
  if (s >= 0.80) return 'Very Strong Match';
  if (s >= 0.65) return 'Likely Match';
  if (s >= 0.50) return 'Possible Match';
  return 'Weak Match';
};

export const categoryLabel = (c) => ({
  mobile_phone: 'Mobile Phone',
  laptop: 'Laptop',
  tablet: 'Tablet',
  smartwatch: 'Smartwatch',
  headphones: 'Headphones',
  charger: 'Charger',
  external_storage: 'External Storage',
  other: 'Other',
}[c] || c);

export const categoryIcon = (c) => ({
  mobile_phone: '📱',
  laptop: '💻',
  tablet: '📟',
  smartwatch: '⌚',
  headphones: '🎧',
  charger: '🔌',
  external_storage: '💾',
  other: '📦',
}[c] || '📦');

export const statusBadgeClass = (status) => ({
  active: 'badge-blue',
  matched: 'badge-yellow',
  resolved: 'badge-green',
  closed: 'badge-slate',
  pending: 'badge-yellow',
  approved: 'badge-green',
  rejected: 'badge-red',
  returned: 'badge-green',
}[status] || 'badge-slate');

export const DEVICE_CATEGORIES = [
  { value: 'mobile_phone', label: 'Mobile Phone' },
  { value: 'laptop', label: 'Laptop' },
  { value: 'tablet', label: 'Tablet' },
  { value: 'smartwatch', label: 'Smartwatch' },
  { value: 'headphones', label: 'Headphones' },
  { value: 'charger', label: 'Charger' },
  { value: 'external_storage', label: 'External Storage' },
  { value: 'other', label: 'Other' },
];
