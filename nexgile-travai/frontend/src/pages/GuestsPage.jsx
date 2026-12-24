import React, { useEffect, useState } from 'react';
import { Users, Search, Plus, Star, Wrench, MessageSquare } from 'lucide-react';
import api, { extractError } from '../services/api';
import { useToast } from '../context/ToastContext';
import {
  LoadingSpinner,
  Modal,
  SegmentedControl,
  SlideDrawer,
  StatusBadge,
  formatCurrency,
} from '../components/UI';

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
  const [srForm, setSrForm] = useState({ property_id: '', category: 'Housekeeping', priority: 'Medium', description: '', assigned_to: 'Concierge Desk' });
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
      showToast('Service request logged');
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
      showToast(`Feedback recorded — ${data.sentiment} (${data.sentiment_source})`);
      setRevModal(false);
      loadAll();
    } catch (err) {
      showToast(extractError(err), 'error');
    }
  };

  if (loading) return <LoadingSpinner label="Loading guest relations..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C5A46D]">Hospitality CRM</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-normal text-[#142D26] mt-1">Guest Relations</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <SegmentedControl
            value={tab}
            onChange={setTab}
            options={[
              { value: 'guests', label: `Guests (${guests.length})`, icon: Users },
              { value: 'requests', label: `Requests (${requests.length})`, icon: Wrench },
              { value: 'reviews', label: `Reviews (${reviews.length})`, icon: MessageSquare },
            ]}
          />
          <button onClick={() => { setSrForm({ ...srForm, property_id: properties[0]?.id || '' }); setSrModal(true); }} className="luxury-btn-secondary text-xs py-2.5">
            <Plus className="w-3.5 h-3.5" /> Request
          </button>
          <button onClick={() => { setRevForm({ property_id: properties[0]?.id || '', guest_id: guests[0]?.id || '', rating: 5, comment: '' }); setRevModal(true); }} className="luxury-btn-primary text-xs py-2.5">
            <Plus className="w-3.5 h-3.5" /> Log Review
          </button>
        </div>
      </div>

      {tab === 'guests' && (
        <>
          <div className="luxury-card p-4">
            <div className="relative max-w-md">
              <Search className="w-4 h-4 text-[#747D75] absolute left-3.5 top-3" />
              <input className="luxury-input pl-10" placeholder="Search guests by name, email, or phone..." value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
          </div>

          <div className="luxury-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#F2EDE2]/70 text-[10px] uppercase tracking-[0.14em] text-[#747D75]">
                  <tr>
                    <th className="px-5 py-3.5 text-left">Guest</th>
                    <th className="px-5 py-3.5 text-left">Contact</th>
                    <th className="px-5 py-3.5 text-left">Segment</th>
                    <th className="px-5 py-3.5 text-left">Loyalty</th>
                    <th className="px-5 py-3.5 text-center">Stays</th>
                    <th className="px-5 py-3.5 text-right">Lifetime Value</th>
                    <th className="px-5 py-3.5 text-right">Profile</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E3DA]">
                  {guests.map((g) => (
                    <tr key={g.id} className="hover:bg-[#F2EDE2]/35 transition-colors cursor-pointer" onClick={() => viewGuest(g.id)}>
                      <td className="px-5 py-3.5 font-semibold text-[#142D26]">{g.full_name}</td>
                      <td className="px-5 py-3.5 text-xs text-[#747D75]">{g.email}<span className="block">{g.phone}</span></td>
                      <td className="px-5 py-3.5"><span className="luxury-badge bg-[#EFEBE2] text-[#202822]">{g.segment}</span></td>
                      <td className="px-5 py-3.5 text-xs"><strong className="text-[#7D6133]">{g.loyalty_tier}</strong> <span className="text-[#747D75] tabular-nums">• {g.loyalty_points} pts</span></td>
                      <td className="px-5 py-3.5 text-center tabular-nums">{g.booking_count}</td>
                      <td className="px-5 py-3.5 text-right font-semibold tabular-nums text-[#142D26]">{formatCurrency(g.total_spent)}</td>
                      <td className="px-5 py-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                        <button onClick={() => viewGuest(g.id)} className="luxury-btn-secondary text-xs py-1 px-3">Inspect</button>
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
        <div className="luxury-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F2EDE2]/70 text-[10px] uppercase tracking-[0.14em] text-[#747D75]">
                <tr>
                  <th className="px-5 py-3.5 text-left">Category</th>
                  <th className="px-5 py-3.5 text-left">Request</th>
                  <th className="px-5 py-3.5 text-left">Guest &amp; Sanctuary</th>
                  <th className="px-5 py-3.5 text-left">Priority</th>
                  <th className="px-5 py-3.5 text-left">Status</th>
                  <th className="px-5 py-3.5 text-right">Update</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E3DA]">
                {requests.map((s) => (
                  <tr key={s.id} className="hover:bg-[#F2EDE2]/35 transition-colors">
                    <td className="px-5 py-3.5 font-semibold text-[#142D26]">{s.category}</td>
                    <td className="px-5 py-3.5 text-xs text-[#747D75] max-w-sm">{s.description}</td>
                    <td className="px-5 py-3.5 text-xs">{s.guest_name}<span className="block text-[#747D75]">{s.property_name}</span></td>
                    <td className="px-5 py-3.5"><StatusBadge status={s.priority} /></td>
                    <td className="px-5 py-3.5"><StatusBadge status={s.status} /></td>
                    <td className="px-5 py-3.5 text-right">
                      <select
                        value={s.status}
                        onChange={(e) => updateSrStatus(s.id, e.target.value)}
                        className="text-xs rounded-md border border-[#D6D0C4] px-2.5 py-1 bg-[#FCFBF8]"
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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {reviews.map((r) => (
            <div key={r.id} className="luxury-card p-6 space-y-3">
              <div className="flex justify-between items-start">
                <div>
                  <p className="font-serif text-lg text-[#142D26]">{r.guest_name}</p>
                  <p className="text-xs text-[#747D75]">{r.property_name}</p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={r.sentiment} />
                  <span className="flex items-center text-xs font-semibold tabular-nums gap-0.5 text-[#142D26]">
                    <Star className="w-3.5 h-3.5 fill-[#C5A46D] text-[#C5A46D]" /> {r.rating}
                  </span>
                </div>
              </div>
              <p className="text-sm text-[#202822] leading-relaxed font-display text-lg italic">“{r.comment}”</p>
              <p className="text-[10px] text-[#747D75] uppercase tracking-[0.14em]">Sentiment: {r.sentiment_source}</p>
            </div>
          ))}
        </div>
      )}

      {/* Guest Profile Slide-Over Drawer */}
      <SlideDrawer
        open={!!detail}
        onClose={() => setDetail(null)}
        title={detail?.guest?.full_name || 'Guest Profile'}
        subtitle={detail?.guest ? `${detail.guest.email} • ${detail.guest.nationality || 'Preferred Traveler'}` : ''}
      >
        {detail && (
          <div className="space-y-6">
            <div className="rounded-[12px] bg-[#142D26] text-[#F8F5EE] p-5 flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase tracking-[0.2em] text-[#C5A46D]">Loyalty Membership</p>
                <p className="font-serif text-3xl mt-1">{detail.guest.loyalty_tier}</p>
                <p className="text-xs text-[#A4B3A5] mt-0.5 tabular-nums">{detail.guest.loyalty_points} points earned</p>
              </div>
              <div className="text-right">
                <p className="text-[10px] uppercase tracking-[0.14em] text-[#A4B3A5]">Lifetime Value</p>
                <p className="font-serif text-2xl text-[#C5A46D] mt-1 tabular-nums">{formatCurrency(detail.guest.total_spent)}</p>
              </div>
            </div>

            <div>
              <p className="luxury-label">Preferences</p>
              <div className="flex flex-wrap gap-1.5">
                {(detail.guest.preferences || []).length > 0
                  ? detail.guest.preferences.map((p) => (
                      <span key={p} className="px-3 py-1 rounded-full bg-[#F5EFE2] border border-[#C5A46D]/40 text-xs text-[#7D6133]">{p}</span>
                    ))
                  : <span className="text-xs text-[#747D75]">No preferences noted</span>}
              </div>
            </div>

            <div>
              <p className="luxury-label">Stay History ({detail.bookings.length})</p>
              <div className="space-y-2.5">
                {detail.bookings.map((b) => (
                  <div key={b.id} className="luxury-surface p-3.5 flex justify-between items-center text-xs">
                    <div>
                      <p className="font-semibold text-[#142D26] font-mono">{b.booking_ref}</p>
                      <p className="text-[#747D75]">{b.property_name} • #{b.room_number} ({b.check_in})</p>
                    </div>
                    <div className="text-right space-y-1">
                      <p className="font-semibold tabular-nums">{formatCurrency(b.total_amount)}</p>
                      <StatusBadge status={b.status} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </SlideDrawer>

      {/* New Service Request Modal */}
      <Modal open={srModal} onClose={() => setSrModal(false)} title="Log Service Request" size="md">
        <form onSubmit={createSr} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div><label className="luxury-label">Sanctuary</label><select className="luxury-input" value={srForm.property_id} onChange={(e) => setSrForm({ ...srForm, property_id: e.target.value })}>{properties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
            <div><label className="luxury-label">Category</label><select className="luxury-input" value={srForm.category} onChange={(e) => setSrForm({ ...srForm, category: e.target.value })}><option value="Housekeeping">Housekeeping</option><option value="Room Service">Room Service</option><option value="Maintenance">Maintenance</option><option value="Concierge">Concierge</option><option value="Billing">Billing</option></select></div>
            <div><label className="luxury-label">Priority</label><select className="luxury-input" value={srForm.priority} onChange={(e) => setSrForm({ ...srForm, priority: e.target.value })}><option value="Low">Low</option><option value="Medium">Medium</option><option value="High">High</option><option value="Urgent">Urgent</option></select></div>
            <div><label className="luxury-label">Assigned To</label><input className="luxury-input" value={srForm.assigned_to} onChange={(e) => setSrForm({ ...srForm, assigned_to: e.target.value })} /></div>
          </div>
          <div><label className="luxury-label">Description</label><textarea rows={3} required className="luxury-input" value={srForm.description} onChange={(e) => setSrForm({ ...srForm, description: e.target.value })} /></div>
          <div className="flex justify-end gap-2">
            <button type="button" className="luxury-btn-secondary" onClick={() => setSrModal(false)}>Cancel</button>
            <button type="submit" className="luxury-btn-primary">Submit Request</button>
          </div>
        </form>
      </Modal>

      {/* Log Feedback Modal */}
      <Modal open={revModal} onClose={() => setRevModal(false)} title="Record Guest Review" size="md">
        <form onSubmit={submitReview} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div><label className="luxury-label">Sanctuary</label><select className="luxury-input" value={revForm.property_id} onChange={(e) => setRevForm({ ...revForm, property_id: e.target.value })}>{properties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
            <div><label className="luxury-label">Rating (1–5)</label><input type="number" min="1" max="5" className="luxury-input" value={revForm.rating} onChange={(e) => setRevForm({ ...revForm, rating: e.target.value })} /></div>
          </div>
          <div><label className="luxury-label">Comment (Auto Sentiment Analysis)</label><textarea rows={3} required className="luxury-input" value={revForm.comment} onChange={(e) => setRevForm({ ...revForm, comment: e.target.value })} /></div>
          <div className="flex justify-end gap-2">
            <button type="button" className="luxury-btn-secondary" onClick={() => setRevModal(false)}>Cancel</button>
            <button type="submit" className="luxury-btn-premium">Analyze &amp; Save</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
