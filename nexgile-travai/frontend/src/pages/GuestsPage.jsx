import React, { useEffect, useState } from 'react';
import { Users, Search, Plus, Star, Wrench, MessageSquare } from 'lucide-react';
import api, { extractError } from '../services/api';
import { useToast } from '../context/ToastContext';
import { LoadingSpinner, Modal, StatusBadge, formatCurrency } from '../components/UI';

export default function GuestsPage() {
  const { showToast } = useToast();
  const [tab, setTab] = useState('guests');
  const [guests, setGuests] = useState([]);
  const [requests, setRequests] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [properties, setProperties] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [detail, setDetail] = useState(null);
  const [srModal, setSrModal] = useState(false);
  const [srForm, setSrForm] = useState({ property_id: '', category: 'Housekeeping', priority: 'Medium', description: '', assigned_to: 'Front Desk' });
  const [revModal, setRevModal] = useState(false);
  const [revForm, setRevForm] = useState({ property_id: '', guest_id: '', rating: 5, comment: '' });

  const loadAll = async () => {
    try {
      const [gRes, srRes, revRes, pRes] = await Promise.all([
        api.get('/api/guests', { params: search ? { search } : {} }),
        api.get('/api/service-requests'),
        api.get('/api/reviews'),
        api.get('/api/properties'),
      ]);
      setGuests(gRes.data);
      setRequests(srRes.data);
      setReviews(revRes.data);
      setProperties(pRes.data);
    } catch (err) {
      showToast(extractError(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [search]);

  const viewGuest = async (id) => {
    try {
      const { data } = await api.get(`/api/guests/${id}`);
      setDetail(data);
    } catch (err) {
      showToast(extractError(err), 'error');
    }
  };

  const updateSrStatus = async (id, status) => {
    try {
      await api.patch(`/api/service-requests/${id}`, { status });
      showToast(`Service request marked ${status}`);
      loadAll();
    } catch (err) {
      showToast(extractError(err), 'error');
    }
  };

  const createSr = async (e) => {
    e.preventDefault();
    try {
      await api.post('/api/service-requests', {
        ...srForm,
        property_id: Number(srForm.property_id || properties[0]?.id),
      });
      showToast('Service request created');
      setSrModal(false);
      loadAll();
    } catch (err) {
      showToast(extractError(err), 'error');
    }
  };

  const submitReview = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post('/api/reviews', {
        property_id: Number(revForm.property_id || properties[0]?.id),
        guest_id: revForm.guest_id ? Number(revForm.guest_id) : null,
        rating: Number(revForm.rating),
        comment: revForm.comment,
      });
      showToast(`Feedback recorded — Sentiment: ${data.sentiment} (${data.sentiment_source})`);
      setRevModal(false);
      loadAll();
    } catch (err) {
      showToast(extractError(err), 'error');
    }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex rounded-lg bg-slate-200/70 p-1 w-fit">
          {[
            { id: 'guests', label: `Guests (${guests.length})`, icon: Users },
            { id: 'requests', label: `Service Requests (${requests.length})`, icon: Wrench },
            { id: 'reviews', label: `Reviews (${reviews.length})`, icon: MessageSquare },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs sm:text-sm font-medium transition ${
                  tab === t.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                <Icon className="w-4 h-4" /> {t.label}
              </button>
            );
          })}
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => {
              setSrForm({ ...srForm, property_id: properties[0]?.id || '' });
              setSrModal(true);
            }}
            className="btn-secondary"
          >
            <Plus className="w-4 h-4" /> Service Request
          </button>
          <button
            onClick={() => {
              setRevForm({ property_id: properties[0]?.id || '', guest_id: guests[0]?.id || '', rating: 5, comment: '' });
              setRevModal(true);
            }}
            className="btn-primary"
          >
            <Plus className="w-4 h-4" /> Log Feedback
          </button>
        </div>
      </div>

      {tab === 'guests' && (
        <>
          <div className="card p-4">
            <div className="relative max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input className="input-field pl-9" placeholder="Search guests by name, email, or phone..." value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
          </div>

          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3 text-left">Guest</th>
                    <th className="px-5 py-3 text-left">Contact</th>
                    <th className="px-5 py-3 text-left">Segment</th>
                    <th className="px-5 py-3 text-left">Loyalty</th>
                    <th className="px-5 py-3 text-center">Bookings</th>
                    <th className="px-5 py-3 text-right">Lifetime Spend</th>
                    <th className="px-5 py-3 text-right">Profile</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {guests.map((g) => (
                    <tr key={g.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3 font-semibold text-slate-900">{g.full_name}</td>
                      <td className="px-5 py-3 text-xs text-slate-600">{g.email}<span className="block text-slate-400">{g.phone}</span></td>
                      <td className="px-5 py-3"><span className="badge bg-slate-100 text-slate-700">{g.segment}</span></td>
                      <td className="px-5 py-3 text-xs"><span className="font-semibold text-teal-700">{g.loyalty_tier}</span> • {g.loyalty_points} pts</td>
                      <td className="px-5 py-3 text-center">{g.booking_count}</td>
                      <td className="px-5 py-3 text-right font-semibold">{formatCurrency(g.total_spent)}</td>
                      <td className="px-5 py-3 text-right">
                        <button onClick={() => viewGuest(g.id)} className="btn-secondary text-xs py-1 px-2.5">View</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {tab === 'requests' && (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3 text-left">Category</th>
                  <th className="px-5 py-3 text-left">Description</th>
                  <th className="px-5 py-3 text-left">Guest / Property</th>
                  <th className="px-5 py-3 text-left">Priority</th>
                  <th className="px-5 py-3 text-left">Status</th>
                  <th className="px-5 py-3 text-right">Update</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {requests.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3 font-semibold text-slate-900">{s.category}</td>
                    <td className="px-5 py-3 text-xs text-slate-600 max-w-sm">{s.description}</td>
                    <td className="px-5 py-3 text-xs">{s.guest_name}<span className="block text-slate-400">{s.property_name}</span></td>
                    <td className="px-5 py-3"><StatusBadge status={s.priority} /></td>
                    <td className="px-5 py-3"><StatusBadge status={s.status} /></td>
                    <td className="px-5 py-3 text-right">
                      <select
                        value={s.status}
                        onChange={(e) => updateSrStatus(s.id, e.target.value)}
                        className="text-xs rounded-md border border-slate-200 px-2 py-1 bg-white"
                      >
                        <option value="Open">Open</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Resolved">Resolved</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'reviews' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {reviews.map((r) => (
            <div key={r.id} className="card p-5 space-y-2">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-sm font-semibold text-slate-900">{r.guest_name}</p>
                  <p className="text-xs text-slate-500">{r.property_name}</p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={r.sentiment} />
                  <span className="flex items-center text-xs font-bold text-slate-800 gap-0.5">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" /> {r.rating}
                  </span>
                </div>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">{r.comment}</p>
              <p className="text-[10px] text-slate-400 uppercase tracking-wide">Sentiment analysis: {r.sentiment_source}</p>
            </div>
          ))}
        </div>
      )}

      {/* Guest Detail Modal */}
      <Modal open={!!detail} onClose={() => setDetail(null)} title={detail?.guest?.full_name || 'Guest Profile'} size="lg">
        {detail && (
          <div className="space-y-5 text-sm">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-100"><span className="text-slate-500 block">Tier</span><strong>{detail.guest.loyalty_tier}</strong></div>
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-100"><span className="text-slate-500 block">Points</span><strong>{detail.guest.loyalty_points}</strong></div>
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-100"><span className="text-slate-500 block">Segment</span><strong>{detail.guest.segment}</strong></div>
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-100"><span className="text-slate-500 block">Total Spent</span><strong>{formatCurrency(detail.guest.total_spent)}</strong></div>
            </div>
            <div>
              <p className="label-text">Preferences</p>
              <div className="flex flex-wrap gap-1.5">
                {(detail.guest.preferences || []).length > 0
                  ? detail.guest.preferences.map((p) => <span key={p} className="badge bg-blue-50 text-blue-700">{p}</span>)
                  : <span className="text-xs text-slate-500">None recorded</span>}
              </div>
            </div>
            <div>
              <p className="label-text">Booking History ({detail.bookings.length})</p>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {detail.bookings.map((b) => (
                  <div key={b.id} className="p-3 rounded-lg border border-slate-200 flex justify-between items-center text-xs">
                    <span><strong>{b.booking_ref}</strong> — {b.property_name} #{b.room_number} ({b.check_in})</span>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">{formatCurrency(b.total_amount)}</span>
                      <StatusBadge status={b.status} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* New Service Request Modal */}
      <Modal open={srModal} onClose={() => setSrModal(false)} title="Create Service Request" size="md">
        <form onSubmit={createSr} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label-text">Property</label>
              <select className="input-field" value={srForm.property_id} onChange={(e) => setSrForm({ ...srForm, property_id: e.target.value })}>
                {properties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label-text">Category</label>
              <select className="input-field" value={srForm.category} onChange={(e) => setSrForm({ ...srForm, category: e.target.value })}>
                <option value="Housekeeping">Housekeeping</option>
                <option value="Room Service">Room Service</option>
                <option value="Maintenance">Maintenance</option>
                <option value="Concierge">Concierge</option>
                <option value="Billing">Billing</option>
              </select>
            </div>
            <div>
              <label className="label-text">Priority</label>
              <select className="input-field" value={srForm.priority} onChange={(e) => setSrForm({ ...srForm, priority: e.target.value })}>
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Urgent">Urgent</option>
              </select>
            </div>
            <div>
              <label className="label-text">Assigned To</label>
              <input className="input-field" value={srForm.assigned_to} onChange={(e) => setSrForm({ ...srForm, assigned_to: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="label-text">Description</label>
            <textarea rows={3} required className="input-field" value={srForm.description} onChange={(e) => setSrForm({ ...srForm, description: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setSrModal(false)}>Cancel</button>
            <button type="submit" className="btn-primary">Submit Request</button>
          </div>
        </form>
      </Modal>

      {/* Log Feedback Modal */}
      <Modal open={revModal} onClose={() => setRevModal(false)} title="Record Guest Feedback" size="md">
        <form onSubmit={submitReview} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label-text">Property</label>
              <select className="input-field" value={revForm.property_id} onChange={(e) => setRevForm({ ...revForm, property_id: e.target.value })}>
                {properties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label-text">Rating (1–5)</label>
              <input type="number" min="1" max="5" className="input-field" value={revForm.rating} onChange={(e) => setRevForm({ ...revForm, rating: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="label-text">Guest Comment (Auto sentiment analyzed)</label>
            <textarea rows={3} required className="input-field" placeholder="Describe stay experience..." value={revForm.comment} onChange={(e) => setRevForm({ ...revForm, comment: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setRevModal(false)}>Cancel</button>
            <button type="submit" className="btn-teal">Analyze & Save</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
