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
} from 'lucide-react';
import api, { extractError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ConfirmDialog, EmptyState, LoadingSpinner, Modal, StatusBadge, formatCurrency } from '../components/UI';

const todayStr = () => new Date().toISOString().split('T')[0];
const plusDays = (days) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
};

export default function ReservationsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isStaff = user?.role === 'admin' || user?.role === 'staff';

  const [bookings, setBookings] = useState([]);
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Wizard Modal State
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
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [guestInfo, setGuestInfo] = useState({
    guest_name: user?.full_name || '',
    guest_email: user?.email || '',
    guest_phone: user?.phone || '',
    special_requests: '',
    payment_method: 'Card',
    channel: 'Direct',
  });
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  // Invoice & Edit & Cancel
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
      showToast(extractError(err, 'Failed to load bookings'), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBookings();
  }, [statusFilter, search]);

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
      showToast(extractError(err, 'Invalid dates'), 'error');
    } finally {
      setAvailLoading(false);
    }
  };

  const confirmReservation = async (e) => {
    e.preventDefault();
    if (!selectedRoom) return;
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
      setStep(4);
      showToast(`Booking ${data.booking_ref} confirmed!`);
      loadBookings();
    } catch (err) {
      showToast(extractError(err, 'Could not complete booking'), 'error');
    }
  };

  const downloadConfirmation = (b) => {
    const text = [
      'NEXGILE-TRAVAI RESERVATION CONFIRMATION',
      '=======================================',
      `Booking Reference : ${b.booking_ref}`,
      `Status            : ${b.status}`,
      `Guest             : ${b.guest_name} (${b.guest_email})`,
      `Property          : ${b.property_name} (${b.property_location})`,
      `Room              : #${b.room_number} — ${b.room_type}`,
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
      await api.post(`/api/bookings/${bookingId}/${action}`);
      showToast(`Booking ${action.replace('-', ' ')} successful`);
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
      showToast('Booking updated');
      setEditBooking(null);
      loadBookings();
    } catch (err) {
      showToast(extractError(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Reservations & Booking Engine</h2>
          <p className="text-xs text-slate-500">Backend-validated date overlap prevention with simulated payments.</p>
        </div>
        <button onClick={openWizard} className="btn-primary">
          <Plus className="w-4 h-4" /> New Reservation
        </button>
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input className="input-field pl-9" placeholder="Search booking ref, guest, property or room..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className="input-field sm:w-48" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All Statuses</option>
          {['Pending', 'Confirmed', 'Checked-in', 'Checked-out', 'Cancelled'].map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        {loading ? (
          <LoadingSpinner />
        ) : bookings.length === 0 ? (
          <EmptyState icon={CalendarCheck2} title="No bookings found" action={<button onClick={openWizard} className="btn-primary">Create First Booking</button>} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 text-left">Ref</th>
                  <th className="px-4 py-3 text-left">Guest</th>
                  <th className="px-4 py-3 text-left">Property / Room</th>
                  <th className="px-4 py-3 text-left">Stay Dates</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-left">Payment</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bookings.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900">{b.booking_ref}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-800">{b.guest_name}</p>
                      <p className="text-[11px] text-slate-500">{b.channel}</p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <p className="font-medium text-slate-700">{b.property_name}</p>
                      <p className="text-slate-500">#{b.room_number} • {b.room_type}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {b.check_in} → {b.check_out}
                      <span className="block text-[11px] text-slate-400">{b.nights} night(s) • {b.num_guests} guest(s)</span>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold">{formatCurrency(b.total_amount)}</td>
                    <td className="px-4 py-3"><StatusBadge status={b.payment_status} /></td>
                    <td className="px-4 py-3"><StatusBadge status={b.status} /></td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        {isStaff && ['Confirmed', 'Pending'].includes(b.status) && (
                          <button onClick={() => doAction(b.id, 'check-in')} className="p-1.5 rounded hover:bg-teal-50 text-teal-700" title="Check In">
                            <LogIn className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {isStaff && b.status === 'Checked-in' && (
                          <button onClick={() => doAction(b.id, 'check-out')} className="p-1.5 rounded hover:bg-blue-50 text-blue-700" title="Check Out">
                            <LogOut className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {isStaff && !['Checked-out', 'Cancelled'].includes(b.status) && (
                          <button onClick={() => setEditBooking({ ...b })} className="p-1.5 rounded hover:bg-slate-100 text-slate-600" title="Modify">
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button onClick={() => openInvoice(b.id)} className="p-1.5 rounded hover:bg-slate-100 text-slate-600" title="Invoice">
                          <FileText className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => downloadConfirmation(b)} className="p-1.5 rounded hover:bg-slate-100 text-slate-600" title="Download Confirmation">
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        {!['Checked-out', 'Cancelled'].includes(b.status) && (
                          <button onClick={() => setCancelTarget(b)} className="p-1.5 rounded hover:bg-rose-50 text-rose-600" title="Cancel Booking">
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

      {/* Multi-Step Booking Wizard Modal */}
      <Modal
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        title="New Reservation"
        subtitle={`Step ${step} of 4 — ${['Select Dates & Property', 'Choose Available Room', 'Guest & Payment Details', 'Confirmed'][step - 1]}`}
        size="lg"
      >
        {step === 1 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="label-text">Property (Optional — leave blank for all)</label>
                <select className="input-field" value={searchParams.property_id} onChange={(e) => setSearchParams({ ...searchParams, property_id: e.target.value })}>
                  <option value="">All Nexgile-TravAI Properties</option>
                  {properties.map((p) => <option key={p.id} value={p.id}>{p.name} — {p.location}</option>)}
                </select>
              </div>
              <div>
                <label className="label-text">Check-In Date</label>
                <input type="date" min={todayStr()} className="input-field" value={searchParams.check_in} onChange={(e) => setSearchParams({ ...searchParams, check_in: e.target.value })} />
              </div>
              <div>
                <label className="label-text">Check-Out Date</label>
                <input type="date" min={searchParams.check_in} className="input-field" value={searchParams.check_out} onChange={(e) => setSearchParams({ ...searchParams, check_out: e.target.value })} />
              </div>
              <div>
                <label className="label-text">Number of Guests</label>
                <input type="number" min="1" max="10" className="input-field" value={searchParams.num_guests} onChange={(e) => setSearchParams({ ...searchParams, num_guests: e.target.value })} />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button className="btn-secondary" onClick={() => setWizardOpen(false)}>Cancel</button>
              <button className="btn-primary" disabled={availLoading} onClick={runAvailabilitySearch}>
                {availLoading ? 'Checking availability...' : 'Search Available Rooms'}
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <p className="text-xs text-slate-500">
              Showing {availRooms.length} room(s) free from <strong>{searchParams.check_in}</strong> to <strong>{searchParams.check_out}</strong> (no overlapping bookings).
            </p>
            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {availRooms.length === 0 ? (
                <p className="text-sm text-center py-8 text-slate-500">No rooms available for these dates. Try different dates or fewer guests.</p>
              ) : (
                availRooms.map((r) => (
                  <div
                    key={r.id}
                    onClick={() => setSelectedRoom(r)}
                    className={`p-4 rounded-lg border cursor-pointer transition flex items-center justify-between gap-4 ${
                      selectedRoom?.id === r.id ? 'border-blue-600 bg-blue-50/50 ring-1 ring-blue-600' : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div>
                      <p className="font-semibold text-sm text-slate-900">
                        {r.property_name} — Room #{r.room_number} ({r.room_type})
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {r.property_location} • Up to {r.max_occupancy} guests • {(r.amenities || []).slice(0, 3).join(', ')}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-bold text-blue-700">{formatCurrency(r.estimated_total)}</p>
                      <p className="text-[11px] text-slate-500">{formatCurrency(r.current_price)}/night × {r.nights}n</p>
                    </div>
                  </div>
                ))
              )}
            </div>
            <div className="flex justify-between pt-2">
              <button className="btn-secondary" onClick={() => setStep(1)}>Back</button>
              <button className="btn-primary" disabled={!selectedRoom} onClick={() => setStep(3)}>Continue to Guest Details</button>
            </div>
          </div>
        )}

        {step === 3 && selectedRoom && (
          <form onSubmit={confirmReservation} className="space-y-4">
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-4 flex justify-between items-center text-sm">
              <div>
                <p className="font-semibold text-slate-900">{selectedRoom.property_name} • Room #{selectedRoom.room_number}</p>
                <p className="text-xs text-slate-500">{searchParams.check_in} → {searchParams.check_out} ({selectedRoom.nights} nights, {searchParams.num_guests} guests)</p>
              </div>
              <p className="text-lg font-bold text-teal-700">{formatCurrency(selectedRoom.estimated_total)}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label-text">Guest Full Name</label>
                <input className="input-field" required value={guestInfo.guest_name} onChange={(e) => setGuestInfo({ ...guestInfo, guest_name: e.target.value })} />
              </div>
              <div>
                <label className="label-text">Guest Email</label>
                <input type="email" className="input-field" required value={guestInfo.guest_email} onChange={(e) => setGuestInfo({ ...guestInfo, guest_email: e.target.value })} />
              </div>
              <div>
                <label className="label-text">Phone Number</label>
                <input className="input-field" value={guestInfo.guest_phone} onChange={(e) => setGuestInfo({ ...guestInfo, guest_phone: e.target.value })} />
              </div>
              <div>
                <label className="label-text">Simulated Payment Method</label>
                <select className="input-field" value={guestInfo.payment_method} onChange={(e) => setGuestInfo({ ...guestInfo, payment_method: e.target.value })}>
                  <option value="Card">Credit / Debit Card (Simulated)</option>
                  <option value="UPI">UPI Instant (Simulated)</option>
                  <option value="Bank Transfer">Corporate Transfer (Simulated)</option>
                  <option value="Pay at Property">Pay at Property</option>
                </select>
              </div>
            </div>
            <div>
              <label className="label-text">Special Requests</label>
              <textarea rows={2} className="input-field" placeholder="Late check-in, extra pillows, airport pickup..." value={guestInfo.special_requests} onChange={(e) => setGuestInfo({ ...guestInfo, special_requests: e.target.value })} />
            </div>

            <div className="flex justify-between pt-2">
              <button type="button" className="btn-secondary" onClick={() => setStep(2)}>Back</button>
              <button type="submit" className="btn-teal">Confirm Booking ({formatCurrency(selectedRoom.estimated_total)})</button>
            </div>
          </form>
        )}

        {step === 4 && confirmedBooking && (
          <div className="text-center space-y-4 py-4">
            <div className="w-12 h-12 rounded-full bg-teal-100 text-teal-700 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <div>
              <h4 className="text-lg font-bold text-slate-900">Reservation Confirmed!</h4>
              <p className="text-sm text-slate-500 mt-1">Reference: <span className="font-mono font-semibold text-blue-700">{confirmedBooking.booking_ref}</span></p>
            </div>
            <div className="text-left rounded-lg bg-slate-50 border border-slate-200 p-4 text-xs space-y-1.5 max-w-md mx-auto">
              <p><strong>Property:</strong> {confirmedBooking.property_name}</p>
              <p><strong>Room:</strong> #{confirmedBooking.room_number} ({confirmedBooking.room_type})</p>
              <p><strong>Dates:</strong> {confirmedBooking.check_in} → {confirmedBooking.check_out} ({confirmedBooking.nights} nights)</p>
              <p><strong>Total Paid (Simulated):</strong> {formatCurrency(confirmedBooking.total_amount)}</p>
            </div>
            <div className="flex justify-center gap-2 pt-2">
              <button className="btn-secondary" onClick={() => downloadConfirmation(confirmedBooking)}>
                <Download className="w-4 h-4" /> Download Confirmation
              </button>
              <button className="btn-primary" onClick={() => setWizardOpen(false)}>Done</button>
            </div>
          </div>
        )}
      </Modal>

      {/* Modify Booking Modal */}
      <Modal open={!!editBooking} onClose={() => setEditBooking(null)} title={`Modify Booking ${editBooking?.booking_ref || ''}`} size="md">
        {editBooking && (
          <form onSubmit={saveEditBooking} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label-text">Check-In</label>
                <input type="date" className="input-field" value={editBooking.check_in} onChange={(e) => setEditBooking({ ...editBooking, check_in: e.target.value })} />
              </div>
              <div>
                <label className="label-text">Check-Out</label>
                <input type="date" className="input-field" value={editBooking.check_out} onChange={(e) => setEditBooking({ ...editBooking, check_out: e.target.value })} />
              </div>
            </div>
            <div>
              <label className="label-text">Guests</label>
              <input type="number" min="1" className="input-field" value={editBooking.num_guests} onChange={(e) => setEditBooking({ ...editBooking, num_guests: e.target.value })} />
            </div>
            <div>
              <label className="label-text">Special Requests</label>
              <textarea rows={2} className="input-field" value={editBooking.special_requests || ''} onChange={(e) => setEditBooking({ ...editBooking, special_requests: e.target.value })} />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-secondary" onClick={() => setEditBooking(null)}>Cancel</button>
              <button type="submit" className="btn-primary">Save Changes</button>
            </div>
          </form>
        )}
      </Modal>

      {/* Invoice Modal */}
      <Modal open={!!invoice} onClose={() => setInvoice(null)} title={`Invoice Summary — ${invoice?.invoice_number || ''}`} size="md">
        {invoice && (
          <div className="space-y-4 text-sm">
            <div className="flex justify-between text-xs text-slate-500 border-b border-slate-100 pb-3">
              <div>
                <p className="font-semibold text-slate-800">{invoice.property}</p>
                <p>{invoice.location}</p>
              </div>
              <div className="text-right">
                <p className="font-mono font-semibold text-slate-800">{invoice.booking_ref}</p>
                <StatusBadge status={invoice.payment_status} />
              </div>
            </div>
            <div className="space-y-1 text-xs text-slate-700">
              <p><strong>Guest:</strong> {invoice.guest_name} ({invoice.guest_email})</p>
              <p><strong>Room:</strong> {invoice.room}</p>
              <p><strong>Stay:</strong> {invoice.check_in} → {invoice.check_out} ({invoice.nights} night(s))</p>
            </div>
            <div className="border-t border-slate-100 pt-3 space-y-1.5 text-xs">
              <div className="flex justify-between"><span>Room Charges ({invoice.nights} × {formatCurrency(invoice.rate_per_night)})</span><span>{formatCurrency(invoice.subtotal)}</span></div>
              <div className="flex justify-between"><span>Estimated Taxes ({invoice.tax_rate_pct}%)</span><span>{formatCurrency(invoice.taxes)}</span></div>
              <div className="flex justify-between text-sm font-bold text-slate-900 border-t border-slate-200 pt-2">
                <span>Grand Total</span><span>{formatCurrency(invoice.grand_total)}</span>
              </div>
            </div>
            <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">{invoice.payment_note}</p>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={!!cancelTarget}
        title="Cancel Reservation"
        message={`Cancel booking ${cancelTarget?.booking_ref} for ${cancelTarget?.guest_name}? Simulated paid charges will be marked Refunded.`}
        confirmLabel="Cancel Booking"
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
