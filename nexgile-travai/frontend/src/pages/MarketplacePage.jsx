import React, { useEffect, useState } from 'react';
import { MapPin, Star, Search, Compass, Car, Package, Info, CheckCircle2 } from 'lucide-react';
import api, { extractError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { LoadingSpinner, Modal, formatCurrency } from '../components/UI';

const plusDays = (days) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
};

export default function MarketplacePage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState('hotels');
  const [hotels, setHotels] = useState([]);
  const [packages, setPackages] = useState([]);
  const [attractions, setAttractions] = useState([]);
  const [transport, setTransport] = useState([]);
  const [loading, setLoading] = useState(true);

  const [filters, setFilters] = useState({ location: '', max_price: '', min_rating: '', amenity: '' });
  const [selectedHotel, setSelectedHotel] = useState(null);
  const [bookingRoom, setBookingRoom] = useState(null);
  const [bookForm, setBookForm] = useState({
    check_in: plusDays(3),
    check_out: plusDays(5),
    num_guests: 2,
    guest_name: user?.full_name || '',
    guest_email: user?.email || '',
    special_requests: '',
  });
  const [bookedRef, setBookedRef] = useState(null);

  const loadHotels = async () => {
    try {
      const params = {};
      if (filters.location) params.location = filters.location;
      if (filters.max_price) params.max_price = filters.max_price;
      if (filters.min_rating) params.min_rating = filters.min_rating;
      if (filters.amenity) params.amenity = filters.amenity;
      const { data } = await api.get('/api/marketplace/hotels', { params });
      setHotels(data.hotels || []);
    } catch (err) {
      showToast(extractError(err), 'error');
    }
  };

  useEffect(() => {
    const init = async () => {
      try {
        await loadHotels();
        const [pRes, aRes, tRes] = await Promise.all([
          api.get('/api/marketplace/packages'),
          api.get('/api/marketplace/attractions'),
          api.get('/api/marketplace/transportation'),
        ]);
        setPackages(pRes.data.packages || []);
        setAttractions(aRes.data.attractions || []);
        setTransport(tRes.data.options || []);
      } catch (err) {
        showToast(extractError(err), 'error');
      } finally {
        setLoading(false);
      }
    };
    init();
  }, []);

  const handleBook = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post('/api/bookings', {
        property_id: selectedHotel.id,
        room_id: bookingRoom.id,
        check_in: bookForm.check_in,
        check_out: bookForm.check_out,
        num_guests: Number(bookForm.num_guests),
        guest_name: bookForm.guest_name,
        guest_email: bookForm.guest_email,
        special_requests: bookForm.special_requests,
        channel: 'Marketplace',
        payment_method: 'Card',
        pay_now: true,
      });
      setBookedRef(data.booking_ref);
      showToast(`Booked ${data.booking_ref}!`);
      loadHotels();
    } catch (err) {
      showToast(extractError(err, 'Booking failed'), 'error');
    }
  };

  if (loading) return <LoadingSpinner label="Loading travel marketplace..." />;

  return (
    <div className="space-y-6">
      {/* Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap rounded-lg bg-slate-200/70 p-1 w-fit gap-1">
          {[
            { id: 'hotels', label: 'Hotels & Stays', icon: Compass },
            { id: 'packages', label: 'Travel Packages', icon: Package },
            { id: 'attractions', label: 'Local Attractions', icon: MapPin },
            { id: 'transport', label: 'Transportation', icon: Car },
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

        {tab !== 'hotels' && (
          <span className="inline-flex items-center gap-1.5 text-xs text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-lg">
            <Info className="w-3.5 h-3.5" /> Simulated external demo inventory (no live OTA/GDS API)
          </span>
        )}
      </div>

      {tab === 'hotels' && (
        <>
          <div className="card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="relative lg:col-span-2">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                className="input-field pl-9"
                placeholder="Search city or hotel name..."
                value={filters.location}
                onChange={(e) => setFilters({ ...filters, location: e.target.value })}
              />
            </div>
            <input
              type="number"
              className="input-field"
              placeholder="Max start price ($)"
              value={filters.max_price}
              onChange={(e) => setFilters({ ...filters, max_price: e.target.value })}
            />
            <select className="input-field" value={filters.min_rating} onChange={(e) => setFilters({ ...filters, min_rating: e.target.value })}>
              <option value="">Any Rating</option>
              <option value="4.5">4.5+ Stars</option>
              <option value="4.7">4.7+ Stars</option>
              <option value="4.8">4.8+ Stars</option>
            </select>
            <button onClick={loadHotels} className="btn-primary">Search Hotels</button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {hotels.map((h) => (
              <div key={h.id} className="card overflow-hidden flex flex-col">
                <div className="h-44 relative bg-slate-200">
                  <img src={h.image_url} alt={h.name} className="w-full h-full object-cover" />
                  <span className="absolute top-3 right-3 badge bg-white/95 text-slate-900 gap-1">
                    <Star className="w-3 h-3 fill-amber-400 text-amber-400" /> {h.rating}
                  </span>
                </div>
                <div className="p-5 flex-1 flex flex-col">
                  <p className="text-[11px] font-semibold uppercase text-teal-600">{h.property_type}</p>
                  <h3 className="text-base font-semibold text-slate-900 mt-0.5">{h.name}</h3>
                  <p className="text-xs text-slate-500 flex items-center gap-1 mt-1"><MapPin className="w-3.5 h-3.5" /> {h.location}</p>
                  <p className="text-xs text-slate-600 mt-2 line-clamp-2 flex-1">{h.description}</p>
                  <div className="flex flex-wrap gap-1 mt-3">
                    {(h.amenities || []).slice(0, 3).map((a) => (
                      <span key={a} className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded text-[11px]">{a}</span>
                    ))}
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                    <div>
                      <p className="text-[11px] text-slate-500">From</p>
                      <p className="text-lg font-bold text-blue-700">{formatCurrency(h.starting_price)}<span className="text-xs font-normal text-slate-500">/night</span></p>
                    </div>
                    <button
                      onClick={() => {
                        setSelectedHotel(h);
                        setBookingRoom(null);
                        setBookedRef(null);
                      }}
                      className="btn-teal"
                    >
                      View Rooms ({h.available_rooms})
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {tab === 'packages' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {packages.map((pkg) => (
            <div key={pkg.id} className="card p-5 flex flex-col justify-between">
              <div>
                <div className="flex justify-between items-start gap-2">
                  <span className="badge bg-teal-50 text-teal-700 border border-teal-200">{pkg.category}</span>
                  <span className="text-[11px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded font-medium">Simulated</span>
                </div>
                <h3 className="text-base font-semibold text-slate-900 mt-3">{pkg.name}</h3>
                <p className="text-xs text-slate-500 mt-0.5">{pkg.destination} • {pkg.duration_days} Days</p>
                <p className="text-xs text-slate-600 mt-2">{pkg.description}</p>
                <ul className="mt-3 space-y-1 text-xs text-slate-600">
                  {pkg.inclusions.map((inc) => (
                    <li key={inc} className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-teal-600" /> {inc}</li>
                  ))}
                </ul>
              </div>
              <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between">
                <span className="text-lg font-bold text-blue-700">{formatCurrency(pkg.price)}</span>
                <button
                  onClick={() => showToast(`Package inquiry logged for "${pkg.name}" (simulated demo inventory)`, 'info')}
                  className="btn-primary text-xs py-1.5 px-3"
                >
                  Request Package
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'attractions' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {attractions.map((a) => (
            <div key={a.id} className="card p-5 flex flex-col justify-between">
              <div>
                <div className="flex justify-between items-center text-xs">
                  <span className="badge bg-blue-50 text-blue-700">{a.category}</span>
                  <span className="flex items-center gap-1 font-semibold text-slate-700"><Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" /> {a.rating}</span>
                </div>
                <h4 className="font-semibold text-slate-900 mt-3 text-sm">{a.name}</h4>
                <p className="text-xs text-teal-700 mt-0.5">{a.location}</p>
                <p className="text-xs text-slate-600 mt-2">{a.description}</p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100 flex justify-between text-xs text-slate-500">
                <span>{a.entry_fee === 0 ? 'Free Entry' : formatCurrency(a.entry_fee)}</span>
                <span>~{a.duration_hours}h • {a.best_time}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'transport' && (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3 text-left">Service Mode</th>
                <th className="px-5 py-3 text-left">Provider</th>
                <th className="px-5 py-3 text-left">Duration / Coverage</th>
                <th className="px-5 py-3 text-center">Capacity</th>
                <th className="px-5 py-3 text-right">Est. Fare</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {transport.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50">
                  <td className="px-5 py-3 font-semibold text-slate-900">{t.mode}</td>
                  <td className="px-5 py-3 text-xs text-slate-600">{t.provider}</td>
                  <td className="px-5 py-3 text-xs text-slate-600">{t.duration} • {t.availability}</td>
                  <td className="px-5 py-3 text-center text-xs">{t.capacity} pax</td>
                  <td className="px-5 py-3 text-right font-bold text-blue-700">{formatCurrency(t.price)}</td>
                  <td className="px-5 py-3 text-right">
                    <button onClick={() => showToast(`Reserved demo transfer: ${t.mode}`, 'info')} className="btn-secondary text-xs py-1 px-2.5">
                      Request Transfer
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Hotel Rooms & Quick Book Modal */}
      <Modal
        open={!!selectedHotel}
        onClose={() => setSelectedHotel(null)}
        title={selectedHotel?.name || ''}
        subtitle={selectedHotel?.location}
        size="lg"
      >
        {bookedRef ? (
          <div className="text-center py-6 space-y-3">
            <CheckCircle2 className="w-12 h-12 text-teal-600 mx-auto" />
            <h4 className="text-lg font-bold text-slate-900">Booking Confirmed!</h4>
            <p className="text-sm text-slate-600">Reference: <span className="font-mono font-bold text-blue-700">{bookedRef}</span></p>
            <button onClick={() => setSelectedHotel(null)} className="btn-primary">Close</button>
          </div>
        ) : bookingRoom ? (
          <form onSubmit={handleBook} className="space-y-4">
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 flex justify-between items-center text-sm">
              <span><strong>Room #{bookingRoom.room_number}</strong> ({bookingRoom.room_type})</span>
              <span className="font-bold text-blue-700">{formatCurrency(bookingRoom.current_price)}/night</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label-text">Check-In</label>
                <input type="date" required className="input-field" value={bookForm.check_in} onChange={(e) => setBookForm({ ...bookForm, check_in: e.target.value })} />
              </div>
              <div>
                <label className="label-text">Check-Out</label>
                <input type="date" required className="input-field" value={bookForm.check_out} onChange={(e) => setBookForm({ ...bookForm, check_out: e.target.value })} />
              </div>
              <div>
                <label className="label-text">Guest Name</label>
                <input required className="input-field" value={bookForm.guest_name} onChange={(e) => setBookForm({ ...bookForm, guest_name: e.target.value })} />
              </div>
              <div>
                <label className="label-text">Guest Email</label>
                <input type="email" required className="input-field" value={bookForm.guest_email} onChange={(e) => setBookForm({ ...bookForm, guest_email: e.target.value })} />
              </div>
            </div>
            <div className="flex justify-between pt-2">
              <button type="button" className="btn-secondary" onClick={() => setBookingRoom(null)}>Back to Rooms</button>
              <button type="submit" className="btn-teal">Confirm Instant Booking</button>
            </div>
          </form>
        ) : (
          <div className="space-y-3">
            {(selectedHotel?.rooms || []).map((r) => (
              <div key={r.id} className="p-4 rounded-lg border border-slate-200 flex items-center justify-between gap-4">
                <div>
                  <p className="font-semibold text-sm text-slate-900">Room #{r.room_number} — {r.room_type}</p>
                  <p className="text-xs text-slate-500 mt-0.5">Max {r.max_occupancy} guests • {(r.amenities || []).join(', ')}</p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-bold text-blue-700">{formatCurrency(r.current_price)}/n</span>
                  <button
                    disabled={r.status === 'Maintenance'}
                    onClick={() => setBookingRoom(r)}
                    className="btn-primary text-xs py-1.5 px-3"
                  >
                    Book Now
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
