import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { PackageSearch, MapPin, Tag, FileText, Sparkles } from 'lucide-react';
import { foundApi } from '../lib/api';
import { DEVICE_CATEGORIES } from '../lib/utils';
import { PageHeader, ErrorBanner } from '../components/ui';
import toast from 'react-hot-toast';

export default function ReportFoundPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    category: '', brand: '', model: '', color: '',
    description: '', found_location: '', found_datetime: '',
  });

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const mutation = useMutation({
    mutationFn: (data) => foundApi.create(data),
    onSuccess: (res) => {
      qc.invalidateQueries(['found-recent']);
      toast.success('Found report submitted! Scanning for owner matches…');
      navigate(`/found/${res.data.id}`);
    },
    onError: (e) => setError(e.response?.data?.detail || 'Submission failed'),
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    mutation.mutate({
      ...form,
      found_datetime: new Date(form.found_datetime).toISOString(),
    });
  };

  return (
    <div className="max-w-2xl">
      <PageHeader
        title="Report Found Device"
        subtitle="Help return this device to its rightful owner"
      />

      <div className="flex items-start gap-3 bg-emerald-600/10 border border-emerald-600/20 rounded-xl px-4 py-3 mb-6">
        <Sparkles size={16} className="text-emerald-400 mt-0.5 flex-shrink-0" />
        <p className="text-sm text-emerald-300">
          After submission, the AI matching engine will instantly scan all active lost reports
          and flag potential matches for security officer review.
        </p>
      </div>

      {error && <div className="mb-4"><ErrorBanner message={error} /></div>}

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <Tag size={15} className="text-emerald-400" />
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
                <label className="label">Brand (if visible)</label>
                <input className="input-field" placeholder="e.g. Apple, Dell"
                  value={form.brand} onChange={e => set('brand', e.target.value)} />
              </div>
              <div>
                <label className="label">Model (if visible)</label>
                <input className="input-field" placeholder="e.g. iPhone 14"
                  value={form.model} onChange={e => set('model', e.target.value)} />
              </div>
            </div>
            <div>
              <label className="label">Color</label>
              <input className="input-field" placeholder="e.g. Space Grey, Rose Gold"
                value={form.color} onChange={e => set('color', e.target.value)} />
            </div>
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <FileText size={15} className="text-emerald-400" />
            <p className="section-title text-base">Description</p>
          </div>
          <div>
            <label className="label">Describe the device *</label>
            <textarea className="input-field min-h-[100px] resize-none" rows={4}
              placeholder="Describe everything you can see — case, condition, accessories, stickers, screen lock type, any visible identifiers…"
              value={form.description} onChange={e => set('description', e.target.value)}
              required />
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <MapPin size={15} className="text-emerald-400" />
            <p className="section-title text-base">Where &amp; When Found</p>
          </div>
          <div className="space-y-4">
            <div>
              <label className="label">Location Found *</label>
              <input className="input-field" placeholder="e.g. Cafeteria, near the entrance"
                value={form.found_location}
                onChange={e => set('found_location', e.target.value)} required />
            </div>
            <div>
              <label className="label">Date & Time Found *</label>
              <input type="datetime-local" className="input-field"
                value={form.found_datetime}
                onChange={e => set('found_datetime', e.target.value)} required />
            </div>
          </div>
        </div>

        <div className="flex gap-3">
          <button type="button" className="btn-secondary" onClick={() => navigate(-1)}>Cancel</button>
          <button type="submit" className="btn-primary flex-1 flex items-center justify-center gap-2"
            disabled={mutation.isPending}>
            <PackageSearch size={16} />
            {mutation.isPending ? 'Submitting & scanning for owner…' : 'Submit Found Report'}
          </button>
        </div>
      </form>
    </div>
  );
}
