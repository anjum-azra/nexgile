import React, { useEffect, useState } from 'react';
import {
  CalendarCheck2,
  Plus,
  Search,
  LogIn,
  LogOut,
  XCircle,
  FileText,
  Download,
  CheckCircle2,
  Pencil,
  Check,
  Users,
  ArrowRight,
  Clock,
} from 'lucide-react';
import api, { extractError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  ConfirmDialog,
  EditorialImage,
  EmptyState,
  LoadingSpinner,
  Modal,
  PremiumButton,
  SlideDrawer,
  StatusBadge,
  formatCurrency,
} from '../components/UI';
import { getRoomImage, LOCAL_IMAGES } from '../lib/images';

const todayStr = () => new Date().toISOString().split('T')[0];
const plusDays = (days) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
};

const STEPS = ['Dates', 'Suite', 'Guest', 'Review', 'Confirmed'];

export default function ReservationsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isStaff = user?.role === 'admin' || user?.role === 'staff';

  const [bookings, setBookings] = useState([]);
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // 5-Step Wizard State
  const [wizardOpen, setWizardOpen] = useState(false);
  const [step, setStep] = useState(1);
  const [searchParams, setSearchParams] = useState({
    property_id: '',
    check_in: plusDays(2),
    check_out: plusDays(5),
    num_guests: 2,
  });
  const [availRooms, setAvailRooms] = useState([]);
  const [availLoading, setAvailLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [guestInfo, setGuestInfo] = useState({
    guest_name: '',
    guest_email: '',
    guest_phone: '',
    special_requests: '',
    payment_method: 'Card',
    channel: 'Direct',
  });
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  // Detail drawer, invoice, edit, cancel
  const [detailBooking, setDetailBooking] = useState(null);
  const [invoice, setInvoice] = useState(null);
  const [editBooking, setEditBooking] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);

  const loadBookings = async () => {
    try {
      const [bRes, pRes] = await Promise.all([
        api.get('/api/bookings', {
          params: {
            ...(statusFilter ? { status: statusFilter } : {}),
            ...(search ? { search } : {}),
          },
        }),
        api.get('/api/properties'),
      ]);
      setBookings(bRes.data);
      setProperties(pRes.data);
    } catch (err) {
      showToast(extractError(err, 'Failed to load reservations'), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBookings();
  }, [statusFilter, search]);

  const calcNights = () => {
    const a = new Date(searchParams.check_in);
    const b = new Date(searchParams.check_out);
    return Math.max(0, Math.round((b - a) / (1000 * 60 * 60 * 24)));
  };

  const openWizard = () => {
    setStep(1);
    setAvailRooms([]);
    setSelectedRoom(null);
    setConfirmedBooking(null);
    setGuestInfo({
      guest_name: user?.role === 'guest' ? user.full_name : '',
      guest_email: user?.role === 'guest' ? user.email : '',
      guest_phone: user?.phone || '',
      special_requests: '',
      payment_method: 'Card',
      channel: user?.role === 'guest' ? 'Website' : 'Direct',
    });
    setWizardOpen(true);
  };

  const runAvailabilitySearch = async () => {
    setAvailLoading(true);
    try {
      const { data } = await api.get('/api/availability', {
        params: {
          check_in: searchParams.check_in,
          check_out: searchParams.check_out,
          num_guests: searchParams.num_guests,
          ...(searchParams.property_id ? { property_id: searchParams.property_id } : {}),
        },
      });
      setAvailRooms(data.rooms || []);
      setStep(2);
    } catch (err) {
      showToast(extractError(err, 'Please verify your dates'), 'error');
    } finally {
      setAvailLoading(false);
    }
  };

  const confirmReservation = async () => {
    if (!selectedRoom) return;
    setSubmitting(true);
    try {
      const { data } = await api.post('/api/bookings', {
        property_id: selectedRoom.property_id,
        room_id: selectedRoom.id,
        check_in: searchParams.check_in,
        check_out: searchParams.check_out,
        num_guests: Number(searchParams.num_guests),
        guest_name: guestInfo.guest_name,
        guest_email: guestInfo.guest_email,
        guest_phone: guestInfo.guest_phone,
        special_requests: guestInfo.special_requests,
        payment_method: guestInfo.payment_method,
        channel: guestInfo.channel,
        pay_now: true,
      });
      setConfirmedBooking(data);
      setStep(5);
      showToast(`Reservation ${data.booking_ref} confirmed`);
      loadBookings();
    } catch (err) {
      showToast(extractError(err, 'Could not complete reservation'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const downloadConfirmation = (b) => {
    const text = [
      'TRAVAI BY NEXGILE — RESERVATION CONFIRMATION',
      '==============================================',
      `Booking Reference : ${b.booking_ref}`,
      `Status            : ${b.status}`,
      `Guest             : ${b.guest_name} (${b.guest_email})`,
      `Sanctuary         : ${b.property_name} (${b.property_location})`,
      `Accommodation     : Suite #${b.room_number} — ${b.room_type}`,
      `Check-In          : ${b.check_in}`,
      `Check-Out         : ${b.check_out} (${b.nights} nights)`,
      `Guests            : ${b.num_guests}`,
      `Rate per Night    : $${b.price_per_night.toFixed(2)}`,
      `Total Amount      : $${b.total_amount.toFixed(2)}`,
      `Payment Status    : ${b.payment_status} (Simulated — no real gateway)`,
      `Special Requests  : ${b.special_requests || 'None'}`,
    ].join('\n');
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${b.booking_ref}-confirmation.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const doAction = async (bookingId, action) => {
    try {
      const { data } = await api.post(`/api/bookings/${bookingId}/${action}`);
      showToast(`Reservation ${action.replace('-', ' ')} complete`);
      if (detailBooking?.id === bookingId) setDetailBooking(data);
      loadBookings();
    } catch (err) {
      showToast(extractError(err), 'error');
    }
  };

  const openInvoice = async (bookingId) => {
    try {
      const { data } = await api.get(`/api/bookings/${bookingId}/invoice`);
      setInvoice(data);
    } catch (err) {
      showToast(extractError(err), 'error');
    }
  };

  const saveEditBooking = async (e) => {
    e.preventDefault();
    try {
      await api.put(`/api/bookings/${editBooking.id}`, {
        check_in: editBooking.check_in,
        check_out: editBooking.check_out,
        num_guests: Number(editBooking.num_guests),
        special_requests: editBooking.special_requests,
      });
      showToast('Reservation updated');
      setEditBooking(null);
      loadBookings();
    } catch (err) {
      showToast(extractError(err), 'error');
    }
  };

  const nights = calcNights();
  const estSubtotal = selectedRoom ? selectedRoom.estimated_total : 0;
  const estTax = Math.round(estSubtotal * 0.12);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C5A46D]">Guest Stays</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-normal text-[#142D26] mt-1">Reservations</h1>
          <p className="text-sm text-[#747D75] mt-1">Date-validated availability with seamless check-in, invoicing, and simulated billing.</p>
        </div>
        <button onClick={openWizard} className="luxury-btn-primary text-xs py-2.5 px-5">
          <Plus className="w-4 h-4" /> Reserve a Stay
        </button>
      </div>

      {/* Filters */}
      <div className="luxury-card p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#747D75] absolute left-3.5 top-3" />
          <input
            className="luxury-input pl-10"
            placeholder="Search reference, guest, or sanctuary..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {['', 'Confirmed', 'Checked-in', 'Pending', 'Checked-out', 'Cancelled'].map((s) => (
            <button
              key={s || 'all'}
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                statusFilter === s
                  ? 'bg-[#142D26] text-[#F8F5EE] border-[#142D26]'
                  : 'bg-[#FCFBF8] text-[#747D75] border-[#E7E3DA] hover:border-[#C5A46D]'
              }`}
            >
              {s || 'All'}
            </button>
          ))}
        </div>
      </div>

      {/* Bookings Table */}
      <div className="luxury-card overflow-hidden">
        {loading ? (
          <LoadingSpinner label="Retrieving reservations..." />
        ) : bookings.length === 0 ? (
          <EmptyState
            icon={CalendarCheck2}
            title="No reservations found"
            description="Create a new reservation to verify live date-based availability."
            action={<button onClick={openWizard} className="luxury-btn-primary">Reserve a Stay</button>}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F2EDE2]/70 text-[10px] uppercase tracking-[0.14em] text-[#747D75]">
                <tr>
                  <th className="px-5 py-3.5 text-left">Reference</th>
                  <th className="px-5 py-3.5 text-left">Guest</th>
                  <th className="px-5 py-3.5 text-left">Sanctuary & Suite</th>
                  <th className="px-5 py-3.5 text-left">Dates</th>
                  <th className="px-5 py-3.5 text-right">Amount</th>
                  <th className="px-5 py-3.5 text-left">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E3DA]">
                {bookings.map((b) => (
                  <tr key={b.id} className="hover:bg-[#F2EDE2]/35 transition-colors cursor-pointer" onClick={() => setDetailBooking(b)}>
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#142D26]">{b.booking_ref}</td>
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-[#202822]">{b.guest_name}</p>
                      <p className="text-[11px] text-[#747D75]">{b.channel}</p>
                    </td>
                    <td className="px-5 py-3.5 text-xs">
                      <p className="font-medium text-[#202822]">{b.property_name}</p>
                      <p className="text-[#747D75]">Suite #{b.room_number} • {b.room_type}</p>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[#747D75] tabular-nums">
                      {b.check_in} → {b.check_out}
                      <span className="block text-[10px]">{b.nights} nights • {b.num_guests} guests</span>
                    </td>
                    <td className="px-5 py-3.5 text-right font-semibold tabular-nums text-[#142D26]">{formatCurrency(b.total_amount)}</td>
                    <td className="px-5 py-3.5"><StatusBadge status={b.status} /></td>
                    <td className="px-5 py-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex items-center gap-1">
                        {isStaff && ['Confirmed', 'Pending'].includes(b.status) && (
                          <button onClick={() => doAction(b.id, 'check-in')} className="luxury-icon-btn w-8 h-8" title="Check In">
                            <LogIn className="w-3.5 h-3.5 text-[#142D26]" />
                          </button>
                        )}
                        {isStaff && b.status === 'Checked-in' && (
                          <button onClick={() => doAction(b.id, 'check-out')} className="luxury-icon-btn w-8 h-8" title="Check Out">
                            <LogOut className="w-3.5 h-3.5 text-[#7D6133]" />
                          </button>
                        )}
                        <button onClick={() => openInvoice(b.id)} className="luxury-icon-btn w-8 h-8" title="Invoice">
                          <FileText className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => downloadConfirmation(b)} className="luxury-icon-btn w-8 h-8" title="Receipt">
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        {!['Checked-out', 'Cancelled'].includes(b.status) && (
                          <button onClick={() => setCancelTarget(b)} className="luxury-icon-btn w-8 h-8 hover:border-[#9E4D3E] hover:text-[#9E4D3E]" title="Cancel">
                            <XCircle className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Premium 5-Step Reservation Modal with Sticky Summary Sidebar */}
      <Modal
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        title="Reserve a Sanctuary"
        subtitle="Seamless five-step booking protected by backend overlap validation"
        size="xl"
      >
        {/* Stepper */}
        <div className="flex items-center justify-between gap-2 mb-6 pb-5 border-b border-[#E7E3DA] overflow-x-auto">
          {STEPS.map((label, idx) => {
            const num = idx + 1;
            const done = step > num;
            const current = step === num;
            return (
              <div key={label} className="flex items-center gap-2 shrink-0">
                <span
                  className={`w-7 h-7 rounded-full text-xs font-semibold flex items-center justify-center transition-colors ${
                    done
                      ? 'bg-[#142D26] text-[#C5A46D]'
                      : current
                      ? 'bg-[#C5A46D] text-[#151917]'
                      : 'bg-[#EFEBE2] text-[#747D75]'
                  }`}
                >
                  {done ? <Check className="w-3.5 h-3.5" /> : num}
                </span>
                <span className={`text-xs font-medium ${current ? 'text-[#142D26]' : 'text-[#747D75]'}`}>{label}</span>
                {idx < STEPS.length - 1 && <span className="hidden sm:block w-8 h-[1px] bg-[#E7E3DA] ml-1" />}
              </div>
            );
          })}
        </div>

        <div className={`grid gap-6 ${step < 5 ? 'grid-cols-1 lg:grid-cols-12' : 'grid-cols-1'}`}>
          {/* Left Main Step Content */}
          <div className={step < 5 ? 'lg:col-span-8 space-y-5' : ''}>
            {step === 1 && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="luxury-label">Preferred Sanctuary</label>
                    <select className="luxury-input" value={searchParams.property_id} onChange={(e) => setSearchParams({ ...searchParams, property_id: e.target.value })}>
                      <option value="">All TravAI Sanctuaries</option>
                      {properties.map((p) => <option key={p.id} value={p.id}>{p.name} — {p.location}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="luxury-label">Arrival Date</label>
                    <input type="date" min={todayStr()} className="luxury-input" value={searchParams.check_in} onChange={(e) => setSearchParams({ ...searchParams, check_in: e.target.value })} />
                  </div>
                  <div>
                    <label className="luxury-label">Departure Date</label>
                    <input type="date" min={searchParams.check_in} className="luxury-input" value={searchParams.check_out} onChange={(e) => setSearchParams({ ...searchParams, check_out: e.target.value })} />
                  </div>
                  <div>
                    <label className="luxury-label">Guests</label>
                    <input type="number" min="1" max="10" className="luxury-input" value={searchParams.num_guests} onChange={(e) => setSearchParams({ ...searchParams, num_guests: e.target.value })} />
                  </div>
                </div>
                <div className="flex justify-end pt-3">
                  <PremiumButton onClick={runAvailabilitySearch} loading={availLoading} arrow>
                    Check Suite Availability
                  </PremiumButton>
                </div>
              </>
            )}

            {step === 2 && (
              <>
                <p className="text-xs text-[#747D75]">
                  {availRooms.length} residence(s) free between <strong className="text-[#202822]">{searchParams.check_in}</strong> and <strong className="text-[#202822]">{searchParams.check_out}</strong>.
                </p>
                <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                  {availRooms.length === 0 ? (
                    <p className="text-xs text-center py-10 text-[#747D75]">No suites available for those dates. Please try another window.</p>
                  ) : (
                    availRooms.map((r, i) => {
                      const active = selectedRoom?.id === r.id;
                      return (
                        <div
                          key={r.id}
                          onClick={() => setSelectedRoom(r)}
                          className={`p-3 rounded-[10px] border cursor-pointer transition-all flex flex-col sm:flex-row gap-4 ${
                            active ? 'border-[#142D26] bg-[#F5EFE2]/60 ring-1 ring-[#142D26]' : 'border-[#E7E3DA] bg-[#FCFBF8] hover:border-[#C5A46D]'
                          }`}
                        >
                          <EditorialImage src={getRoomImage(r.room_type, i)} fallback={LOCAL_IMAGES.suiteLuxury} alt={r.room_type} className="w-full sm:w-32 h-24 rounded-lg shrink-0" />
                          <div className="flex-1 min-w-0 flex flex-col justify-between">
                            <div>
                              <p className="text-[10px] uppercase tracking-[0.14em] text-[#7D6133]">{r.property_name}</p>
                              <h4 className="font-serif text-lg text-[#142D26]">Suite #{r.room_number} — {r.room_type}</h4>
                              <p className="text-xs text-[#747D75] flex items-center gap-2 mt-0.5">
                                <span className="flex items-center gap-1"><Users className="w-3 h-3" /> {r.max_occupancy} guests</span>
                                <span>• {(r.amenities || []).slice(0, 2).join(', ')}</span>
                              </p>
                            </div>
                            <div className="flex items-center justify-between mt-2">
                              <span className="text-[11px] text-[#747D75] tabular-nums">{formatCurrency(r.current_price)}/night × {r.nights}n</span>
                              <span className="font-serif text-xl font-medium text-[#142D26] tabular-nums">{formatCurrency(r.estimated_total)}</span>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
                <div className="flex justify-between pt-2">
                  <button className="luxury-btn-secondary" onClick={() => setStep(1)}>Back</button>
                  <button className="luxury-btn-primary" disabled={!selectedRoom} onClick={() => setStep(3)}>
                    Continue to Guest Details <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </>
            )}

            {step === 3 && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="luxury-label">Primary Guest Name</label>
                    <input className="luxury-input" required value={guestInfo.guest_name} onChange={(e) => setGuestInfo({ ...guestInfo, guest_name: e.target.value })} />
                  </div>
                  <div>
                    <label className="luxury-label">Email Address</label>
                    <input type="email" className="luxury-input" required value={guestInfo.guest_email} onChange={(e) => setGuestInfo({ ...guestInfo, guest_email: e.target.value })} />
                  </div>
                  <div>
                    <label className="luxury-label">Phone Number</label>
                    <input className="luxury-input" value={guestInfo.guest_phone} onChange={(e) => setGuestInfo({ ...guestInfo, guest_phone: e.target.value })} />
                  </div>
                  <div>
                    <label className="luxury-label">Billing Method (Simulated)</label>
                    <select className="luxury-input" value={guestInfo.payment_method} onChange={(e) => setGuestInfo({ ...guestInfo, payment_method: e.target.value })}>
                      <option value="Card">Card (Simulated)</option>
                      <option value="UPI">UPI (Simulated)</option>
                      <option value="Bank Transfer">Bank Transfer (Simulated)</option>
                      <option value="Pay at Property">Pay at Sanctuary</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="luxury-label">Bespoke Requests</label>
                  <textarea rows={3} className="luxury-input" placeholder="Private airport transfer, pillow menu, dietary preferences..." value={guestInfo.special_requests} onChange={(e) => setGuestInfo({ ...guestInfo, special_requests: e.target.value })} />
                </div>
                <div className="flex justify-between pt-2">
                  <button className="luxury-btn-secondary" onClick={() => setStep(2)}>Back</button>
                  <button
                    className="luxury-btn-primary"
                    disabled={!guestInfo.guest_name || !guestInfo.guest_email}
                    onClick={() => setStep(4)}
                  >
                    Review Reservation <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </>
            )}

            {step === 4 && selectedRoom && (
              <div className="space-y-4">
                <div className="luxury-surface p-5 space-y-3 text-sm">
                  <div className="flex justify-between border-b border-[#E7E3DA] pb-3">
                    <div>
                      <p className="text-[10px] uppercase tracking-[0.14em] text-[#7D6133]">Accommodation</p>
                      <p className="font-serif text-xl text-[#142D26]">{selectedRoom.property_name}</p>
                      <p className="text-xs text-[#747D75]">Suite #{selectedRoom.room_number} ({selectedRoom.room_type})</p>
                    </div>
                    <div className="text-right text-xs text-[#747D75] tabular-nums">
                      <p>{searchParams.check_in}</p>
                      <p>to {searchParams.check_out}</p>
                      <p className="font-semibold text-[#142D26] mt-1">{selectedRoom.nights} nights</p>
                    </div>
                  </div>
                  <div className="text-xs space-y-1 text-[#747D75]">
                    <p><strong className="text-[#202822]">Guest:</strong> {guestInfo.guest_name} ({guestInfo.guest_email})</p>
                    <p><strong className="text-[#202822]">Method:</strong> {guestInfo.payment_method} (Simulated — no real charge)</p>
                    <p><strong className="text-[#202822]">Requests:</strong> {guestInfo.special_requests || 'None noted'}</p>
                  </div>
                </div>
                <div className="flex justify-between pt-2">
                  <button className="luxury-btn-secondary" onClick={() => setStep(3)}>Back</button>
                  <PremiumButton onClick={confirmReservation} loading={submitting} arrow>
                    Confirm Reservation
                  </PremiumButton>
                </div>
              </div>
            )}

            {step === 5 && confirmedBooking && (
              <div className="text-center py-8 max-w-md mx-auto space-y-5">
                <div className="w-14 h-14 rounded-full bg-[#142D26] text-[#C5A46D] flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-[0.2em] text-[#C5A46D]">Confirmation Issued</p>
                  <h4 className="font-serif text-3xl text-[#142D26] mt-1">We await your arrival</h4>
                  <p className="text-xs text-[#747D75] mt-2">
                    Reference: <span className="font-mono font-semibold text-[#142D26]">{confirmedBooking.booking_ref}</span>
                  </p>
                </div>
                <div className="luxury-surface p-4 text-left text-xs space-y-1.5">
                  <p><strong>Sanctuary:</strong> {confirmedBooking.property_name}</p>
                  <p><strong>Suite:</strong> #{confirmedBooking.room_number} ({confirmedBooking.room_type})</p>
                  <p><strong>Dates:</strong> {confirmedBooking.check_in} → {confirmedBooking.check_out} ({confirmedBooking.nights} nights)</p>
                  <p><strong>Total (Simulated):</strong> <span className="tabular-nums font-semibold">{formatCurrency(confirmedBooking.total_amount)}</span></p>
                </div>
                <div className="flex justify-center gap-3">
                  <button className="luxury-btn-secondary" onClick={() => downloadConfirmation(confirmedBooking)}>
                    <Download className="w-4 h-4" /> Download Receipt
                  </button>
                  <button className="luxury-btn-primary" onClick={() => setWizardOpen(false)}>Done</button>
                </div>
              </div>
            )}
          </div>

          {/* Sticky Booking Summary Sidebar */}
          {step < 5 && (
            <aside className="lg:col-span-4 rounded-[10px] bg-[#142D26] text-[#F8F5EE] p-5 flex flex-col justify-between h-fit">
              <div>
                <p className="text-[10px] uppercase tracking-[0.2em] text-[#C5A46D]">Reservation Summary</p>
                <div className="mt-4 space-y-2 text-xs text-[#DAE2DA] border-b border-white/10 pb-4">
                  <div className="flex justify-between"><span>Arrival</span><span className="tabular-nums text-[#F8F5EE]">{searchParams.check_in}</span></div>
                  <div className="flex justify-between"><span>Departure</span><span className="tabular-nums text-[#F8F5EE]">{searchParams.check_out}</span></div>
                  <div className="flex justify-between"><span>Duration</span><span className="tabular-nums text-[#F8F5EE]">{nights} night(s)</span></div>
                  <div className="flex justify-between"><span>Guests</span><span className="tabular-nums text-[#F8F5EE]">{searchParams.num_guests}</span></div>
                </div>
                {selectedRoom ? (
                  <div className="mt-4 space-y-2 text-xs">
                    <p className="font-serif text-base text-[#F8F5EE]">{selectedRoom.property_name}</p>
                    <p className="text-[#A4B3A5]">Suite #{selectedRoom.room_number} • {selectedRoom.room_type}</p>
                    <div className="pt-3 mt-3 border-t border-white/10 space-y-1.5">
                      <div className="flex justify-between text-[#DAE2DA]"><span>Room subtotal</span><span className="tabular-nums">{formatCurrency(estSubtotal)}</span></div>
                      <div className="flex justify-between text-[#DAE2DA]"><span>Est. taxes (12%)</span><span className="tabular-nums">{formatCurrency(estTax)}</span></div>
                      <div className="flex justify-between text-base font-semibold text-[#C5A46D] pt-2 border-t border-white/10">
                        <span>Estimated Total</span><span className="tabular-nums">{formatCurrency(estSubtotal + estTax)}</span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-[#A4B3A5] mt-4">Select a suite to preview your stay breakdown.</p>
                )}
              </div>
              <p className="text-[10px] text-[#A4B3A5] mt-6 leading-relaxed">
                Simulated payment environment — no real card is charged.
              </p>
            </aside>
          )}
        </div>
      </Modal>

      {/* Booking Detail Slide-Over Drawer */}
      <SlideDrawer
        open={!!detailBooking}
        onClose={() => setDetailBooking(null)}
        title={detailBooking?.booking_ref || 'Reservation'}
        subtitle={detailBooking ? `${detailBooking.property_name} • Suite #${detailBooking.room_number}` : ''}
      >
        {detailBooking && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <StatusBadge status={detailBooking.status} />
              <StatusBadge status={detailBooking.payment_status} />
            </div>

            <div className="luxury-surface p-4 space-y-2 text-xs">
              <div className="flex justify-between"><span className="text-[#747D75]">Guest</span><strong>{detailBooking.guest_name}</strong></div>
              <div className="flex justify-between"><span className="text-[#747D75]">Email</span><span>{detailBooking.guest_email}</span></div>
              <div className="flex justify-between"><span className="text-[#747D75]">Dates</span><span className="tabular-nums">{detailBooking.check_in} → {detailBooking.check_out} ({detailBooking.nights}n)</span></div>
              <div className="flex justify-between"><span className="text-[#747D75]">Total Value</span><strong className="tabular-nums text-[#142D26]">{formatCurrency(detailBooking.total_amount)}</strong></div>
            </div>

            {/* Reservation Timeline */}
            <div>
              <p className="luxury-label flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" /> Stay Timeline</p>
              <div className="space-y-3 pl-3 border-l border-[#D6D0C4] ml-1.5 mt-3 text-xs">
                <div><p className="font-semibold text-[#142D26]">Reservation Created</p><p className="text-[#747D75]">Channel: {detailBooking.channel}</p></div>
                <div><p className="font-semibold text-[#142D26]">Check-In Scheduled</p><p className="text-[#747D75] tabular-nums">{detailBooking.check_in} • 3:00 PM</p></div>
                <div><p className="font-semibold text-[#142D26]">Check-Out Scheduled</p><p className="text-[#747D75] tabular-nums">{detailBooking.check_out} • 11:00 AM</p></div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-4 border-t border-[#E7E3DA]">
              {isStaff && ['Confirmed', 'Pending'].includes(detailBooking.status) && (
                <button onClick={() => doAction(detailBooking.id, 'check-in')} className="luxury-btn-primary text-xs">Check In</button>
              )}
              {isStaff && detailBooking.status === 'Checked-in' && (
                <button onClick={() => doAction(detailBooking.id, 'check-out')} className="luxury-btn-premium text-xs">Check Out</button>
              )}
              {isStaff && !['Checked-out', 'Cancelled'].includes(detailBooking.status) && (
                <button onClick={() => setEditBooking({ ...detailBooking })} className="luxury-btn-secondary text-xs"><Pencil className="w-3.5 h-3.5" /> Modify</button>
              )}
              <button onClick={() => openInvoice(detailBooking.id)} className="luxury-btn-secondary text-xs"><FileText className="w-3.5 h-3.5" /> Invoice</button>
              <button onClick={() => downloadConfirmation(detailBooking)} className="luxury-btn-secondary text-xs"><Download className="w-3.5 h-3.5" /> Receipt</button>
            </div>
          </div>
        )}
      </SlideDrawer>

      {/* Modify Modal */}
      <Modal open={!!editBooking} onClose={() => setEditBooking(null)} title={`Modify ${editBooking?.booking_ref || ''}`} size="md">
        {editBooking && (
          <form onSubmit={saveEditBooking} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div><label className="luxury-label">Check-In</label><input type="date" className="luxury-input" value={editBooking.check_in} onChange={(e) => setEditBooking({ ...editBooking, check_in: e.target.value })} /></div>
              <div><label className="luxury-label">Check-Out</label><input type="date" className="luxury-input" value={editBooking.check_out} onChange={(e) => setEditBooking({ ...editBooking, check_out: e.target.value })} /></div>
            </div>
            <div><label className="luxury-label">Guests</label><input type="number" min="1" className="luxury-input" value={editBooking.num_guests} onChange={(e) => setEditBooking({ ...editBooking, num_guests: e.target.value })} /></div>
            <div><label className="luxury-label">Special Requests</label><textarea rows={2} className="luxury-input" value={editBooking.special_requests || ''} onChange={(e) => setEditBooking({ ...editBooking, special_requests: e.target.value })} /></div>
            <div className="flex justify-end gap-2">
              <button type="button" className="luxury-btn-secondary" onClick={() => setEditBooking(null)}>Cancel</button>
              <button type="submit" className="luxury-btn-primary">Save Changes</button>
            </div>
          </form>
        )}
      </Modal>

      {/* Invoice Modal */}
      <Modal open={!!invoice} onClose={() => setInvoice(null)} title={`Folio — ${invoice?.invoice_number || ''}`} size="md">
        {invoice && (
          <div className="space-y-4 text-sm">
            <div className="flex justify-between text-xs text-[#747D75] border-b border-[#E7E3DA] pb-3">
              <div><p className="font-serif text-base text-[#142D26]">{invoice.property}</p><p>{invoice.location}</p></div>
              <div className="text-right"><p className="font-mono font-semibold text-[#142D26]">{invoice.booking_ref}</p><StatusBadge status={invoice.payment_status} /></div>
            </div>
            <div className="text-xs space-y-1">
              <p><strong>Guest:</strong> {invoice.guest_name} ({invoice.guest_email})</p>
              <p><strong>Suite:</strong> {invoice.room}</p>
              <p><strong>Stay:</strong> {invoice.check_in} → {invoice.check_out} ({invoice.nights} nights)</p>
            </div>
            <div className="border-t border-[#E7E3DA] pt-3 space-y-1.5 text-xs">
              <div className="flex justify-between"><span>Accommodation ({invoice.nights} × {formatCurrency(invoice.rate_per_night)})</span><span className="tabular-nums">{formatCurrency(invoice.subtotal)}</span></div>
              <div className="flex justify-between"><span>Taxes ({invoice.tax_rate_pct}%)</span><span className="tabular-nums">{formatCurrency(invoice.taxes)}</span></div>
              <div className="flex justify-between font-serif text-xl text-[#142D26] border-t border-[#D6D0C4] pt-2"><span>Total</span><span className="tabular-nums">{formatCurrency(invoice.grand_total)}</span></div>
            </div>
            <p className="text-[11px] text-[#7D6133] bg-[#F5EFE2] border border-[#C5A46D]/40 rounded-lg px-3 py-2">{invoice.payment_note}</p>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={!!cancelTarget}
        title="Cancel Reservation"
        message={`Cancel reservation ${cancelTarget?.booking_ref} for ${cancelTarget?.guest_name}? Simulated charges will be marked Refunded.`}
        confirmLabel="Cancel Stay"
        danger
        onConfirm={async () => {
          await doAction(cancelTarget.id, 'cancel');
          setCancelTarget(null);
        }}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}
