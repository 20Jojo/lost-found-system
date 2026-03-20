import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Search, MapPin, Calendar, Tag, FileText, Sparkles } from 'lucide-react';
import { lostApi } from '../lib/api';
import { DEVICE_CATEGORIES } from '../lib/utils';
import { PageHeader, ErrorBanner } from '../components/ui';
import toast from 'react-hot-toast';

export default function ReportLostPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    category: '', brand: '', model: '', color: '',
    description: '', serial_number: '', distinctive_features: '', hidden_identifier: '',
    last_seen_location: '', last_seen_datetime: '',
  });

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const mutation = useMutation({
    mutationFn: (data) => lostApi.create(data),
    onSuccess: (res) => {
      qc.invalidateQueries(['lost-recent']);
      toast.success('Lost report submitted! The system is scanning for matches…');
      navigate(`/lost/${res.data.id}`);
    },
    onError: (e) => setError(e.response?.data?.detail || 'Submission failed'),
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    const payload = {
      ...form,
      last_seen_datetime: new Date(form.last_seen_datetime).toISOString(),
    };
    mutation.mutate(payload);
  };

  return (
    <div className="max-w-2xl">
      <PageHeader
        title="Report Lost Device"
        subtitle="The more detail you provide, the better the matching engine performs"
      />

      {/* Info banner */}
      <div className="flex items-start gap-3 bg-brand-600/10 border border-brand-600/20 rounded-xl px-4 py-3 mb-6">
        <Sparkles size={16} className="text-brand-400 mt-0.5 flex-shrink-0" />
        <p className="text-sm text-brand-300">
          After submission, our AI matching engine will automatically compare your report
          against all found device reports and notify you of potential matches.
        </p>
      </div>

      {error && <div className="mb-4"><ErrorBanner message={error} /></div>}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Device Info */}
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <Tag size={15} className="text-brand-400" />
            <p className="section-title text-base">Device Information</p>
          </div>
          <div className="space-y-4">
            <div>
              <label className="label">Device Category *</label>
              <select className="input-field" value={form.category}
                onChange={e => set('category', e.target.value)} required>
                <option value="">Select category…</option>
                {DEVICE_CATEGORIES.map(c => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Brand</label>
                <input className="input-field" placeholder="e.g. Samsung, Apple, HP"
                  value={form.brand} onChange={e => set('brand', e.target.value)} />
              </div>
              <div>
                <label className="label">Model</label>
                <input className="input-field" placeholder="e.g. Galaxy S23, MacBook Pro"
                  value={form.model} onChange={e => set('model', e.target.value)} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Color</label>
                <input className="input-field" placeholder="e.g. Midnight Black"
                  value={form.color} onChange={e => set('color', e.target.value)} />
              </div>
              <div>
                <label className="label">Serial Number</label>
                <input className="input-field" placeholder="Optional but very helpful"
                  value={form.serial_number} onChange={e => set('serial_number', e.target.value)} />
              </div>
            </div>
          </div>
        </div>

        {/* Description */}
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <FileText size={15} className="text-brand-400" />
            <p className="section-title text-base">Description</p>
          </div>
          <div className="space-y-4">
            <div>
              <label className="label">Device Description *</label>
              <textarea className="input-field min-h-[90px] resize-none" rows={3}
                placeholder="Describe the device clearly — case, stickers, damage, accessories…"
                value={form.description} onChange={e => set('description', e.target.value)}
                required />
            </div>
            <div>
              <label className="label">Distinctive Features</label>
              <textarea className="input-field resize-none" rows={2}
                placeholder="Anything unique — engraving, broken hinge, custom wallpaper, stickers…"
                value={form.distinctive_features}
                onChange={e => set('distinctive_features', e.target.value)} />
            </div>
            <div>
              <label className="label">
                Secret Ownership Identifier
                <span className="ml-2 text-[10px] text-amber-400 font-normal uppercase tracking-wider">Private — never shown publicly</span>
              </label>
              <input className="input-field border-amber-500/30 focus:border-amber-500"
                placeholder="Something only you know — e.g. 'cat sticker on back', 'dent on right ear cup'"
                value={form.hidden_identifier}
                onChange={e => set('hidden_identifier', e.target.value)} />
              <p className="text-slate-500 text-xs mt-1">
                Used to verify your ownership when you claim a found match. Keep this secret.
              </p>
            </div>
          </div>
        </div>

        {/* Location & Time */}
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <MapPin size={15} className="text-brand-400" />
            <p className="section-title text-base">Where &amp; When</p>
          </div>
          <div className="space-y-4">
            <div>
              <label className="label">Last Known Location *</label>
              <input className="input-field" placeholder="e.g. Main Library, 2nd Floor Study Area, Table 14"
                value={form.last_seen_location}
                onChange={e => set('last_seen_location', e.target.value)} required />
            </div>
            <div>
              <label className="label">When was it last seen? *</label>
              <input type="datetime-local" className="input-field"
                value={form.last_seen_datetime}
                onChange={e => set('last_seen_datetime', e.target.value)} required />
            </div>
          </div>
        </div>

        <div className="flex gap-3">
          <button type="button" className="btn-secondary" onClick={() => navigate(-1)}>
            Cancel
          </button>
          <button type="submit" className="btn-primary flex-1 flex items-center justify-center gap-2"
            disabled={mutation.isPending}>
            <Search size={16} />
            {mutation.isPending ? 'Submitting & running match scan…' : 'Submit Lost Report'}
          </button>
        </div>
      </form>
    </div>
  );
}
