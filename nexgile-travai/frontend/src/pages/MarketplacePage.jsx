import React, { useEffect, useState } from 'react';
import {
  MapPin,
  Star,
  Search,
  Compass,
  Car,
  Package,
  Info,
  CheckCircle2,
  Heart,
  Sparkles,
} from 'lucide-react';
import api, { extractError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  EditorialImage,
  LoadingSpinner,
  PremiumButton,
  SegmentedControl,
  SlideDrawer,
  formatCurrency,
} from '../components/UI';
import { getDestinationImage, getRoomImage, LOCAL_IMAGES } from '../lib/images';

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
  const [favorites, setFavorites] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('travai_favorites') || '[]');
    } catch {
      return [];
    }
  });

  const [filters, setFilters] = useState({ location: '', max_price: '', min_rating: '' });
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

  const toggleFav = (e, id) => {
    e.stopPropagation();
    setFavorites((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      localStorage.setItem('travai_favorites', JSON.stringify(next));
      return next;
    });
  };

  const loadHotels = async () => {
    try {
      const params = {};
      if (filters.location) params.location = filters.location;
      if (filters.max_price) params.max_price = filters.max_price;
      if (filters.min_rating) params.min_rating = filters.min_rating;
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
      showToast(`Confirmed ${data.booking_ref}`);
      loadHotels();
    } catch (err) {
      showToast(extractError(err, 'Booking failed'), 'error');
    }
  };

  if (loading) return <LoadingSpinner label="Curating destinations..." />;

  const destinations = ['Goa', 'Mumbai', 'Jaipur', 'Manali', 'Bengaluru'];

  return (
    <div className="space-y-8">
      {/* Cinematic Destination Hero + Floating Search Bar */}
      <section className="relative rounded-[14px] overflow-hidden min-h-[300px] sm:min-h-[340px] flex flex-col justify-end bg-[#142D26] shadow-elevated">
        <EditorialImage src={LOCAL_IMAGES.heroResort} alt="Curated luxury destination" className="absolute inset-0 w-full h-full" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#151917]/90 via-[#142D26]/45 to-[#151917]/20" />
        <div className="relative z-10 p-6 sm:p-10 space-y-6">
          <div className="max-w-xl text-[#F8F5EE]">
            <p className="text-[11px] uppercase tracking-[0.24em] text-[#C5A46D]">The Collection</p>
            <h1 className="font-serif text-3xl sm:text-5xl font-normal mt-2 leading-[1.1]">
              Sanctuaries shaped by place and stillness.
            </h1>
          </div>

          <div className="bg-[#FCFBF8]/95 backdrop-blur-md border border-[#E7E3DA] rounded-[12px] p-2.5 shadow-elevated grid grid-cols-1 sm:grid-cols-12 gap-2.5 max-w-4xl">
            <div className="relative sm:col-span-5">
              <Search className="w-4 h-4 text-[#747D75] absolute left-3 top-3" />
              <input
                className="luxury-input pl-9 border-0 bg-transparent focus:ring-0"
                placeholder="Destination or sanctuary..."
                value={filters.location}
                onChange={(e) => setFilters({ ...filters, location: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2">
              <input
                type="number"
                className="luxury-input border-0 bg-transparent focus:ring-0 tabular-nums"
                placeholder="Max $/n"
                value={filters.max_price}
                onChange={(e) => setFilters({ ...filters, max_price: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2">
              <select
                className="luxury-input border-0 bg-transparent focus:ring-0"
                value={filters.min_rating}
                onChange={(e) => setFilters({ ...filters, min_rating: e.target.value })}
              >
                <option value="">Any ★</option>
                <option value="4.5">4.5+</option>
                <option value="4.7">4.7+</option>
                <option value="4.8">4.8+</option>
              </select>
            </div>
            <div className="sm:col-span-3 flex items-center">
              <PremiumButton onClick={() => { setTab('hotels'); loadHotels(); }} className="w-full py-2.5">
                Discover
              </PremiumButton>
            </div>
          </div>
        </div>
      </section>

      {/* Navigation Tabs + Simulated Notice */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            { value: 'hotels', label: `Sanctuaries (${hotels.length})`, icon: Compass },
            { value: 'packages', label: `Packages (${packages.length})`, icon: Package },
            { value: 'attractions', label: `Experiences (${attractions.length})`, icon: MapPin },
            { value: 'transport', label: 'Transfers', icon: Car },
          ]}
        />
        {tab !== 'hotels' && (
          <span className="luxury-badge bg-[#F5EFE2] text-[#7D6133] border border-[#C5A46D]/45 py-1.5 px-3">
            <Info className="w-3.5 h-3.5" /> Simulated external demo inventory
          </span>
        )}
      </div>

      {tab === 'hotels' && (
        <>
          {/* Featured Destinations Strip */}
          <div>
            <p className="luxury-label mb-3">Featured Destinations</p>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {destinations.map((city) => (
                <button
                  key={city}
                  onClick={() => {
                    const next = filters.location === city ? '' : city;
                    setFilters({ ...filters, location: next });
                    api.get('/api/marketplace/hotels', { params: next ? { location: next } : {} })
                      .then((r) => setHotels(r.data.hotels || []))
                      .catch(() => {});
                  }}
                  className={`group relative h-24 rounded-[10px] overflow-hidden border transition-all ${
                    filters.location === city ? 'border-[#C5A46D] ring-2 ring-[#C5A46D]/40' : 'border-[#E7E3DA]'
                  }`}
                >
                  <EditorialImage src={getDestinationImage(city)} fallback={LOCAL_IMAGES.heroResort} alt={city} className="w-full h-full" imgClassName="group-hover:scale-105" />
                  <div className="absolute inset-0 bg-[#151917]/45 group-hover:bg-[#142D26]/40 transition-colors flex items-end p-3">
                    <span className="font-serif text-base text-[#F8F5EE]">{city}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Curated Hotel Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {hotels.map((h) => {
              const fav = favorites.includes(h.id);
              return (
                <article
                  key={h.id}
                  onClick={() => {
                    setSelectedHotel(h);
                    setBookingRoom(null);
                    setBookedRef(null);
                  }}
                  className="group luxury-card overflow-hidden flex flex-col cursor-pointer hover:shadow-elevated transition-all duration-200"
                >
                  <div className="relative h-60">
                    <EditorialImage src={h.image_url} fallback={LOCAL_IMAGES.heroResort} alt={h.name} className="w-full h-full" imgClassName="group-hover:scale-[1.04]" />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#151917]/75 via-transparent to-[#151917]/20" />
                    <button
                      onClick={(e) => toggleFav(e, h.id)}
                      aria-label={fav ? 'Remove favorite' : 'Add favorite'}
                      className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-[#FCFBF8]/90 flex items-center justify-center hover:scale-105 transition-transform"
                    >
                      <Heart className={`w-4 h-4 ${fav ? 'fill-[#9E4D3E] text-[#9E4D3E]' : 'text-[#202822]'}`} />
                    </button>
                    <span className="absolute top-3.5 left-3.5 luxury-badge bg-[#151917]/75 text-[#F8F5EE] backdrop-blur-sm">
                      <Star className="w-3 h-3 fill-[#C5A46D] text-[#C5A46D]" /> {h.rating}
                    </span>
                    <div className="absolute bottom-3.5 left-4 right-4 text-[#F8F5EE]">
                      <p className="text-[10px] uppercase tracking-[0.16em] text-[#C5A46D]">{h.location}</p>
                      <h3 className="font-serif text-xl font-medium mt-0.5">{h.name}</h3>
                    </div>
                  </div>
                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div>
                      <p className="text-xs text-[#747D75] line-clamp-2 leading-relaxed">{h.description}</p>
                      <div className="flex flex-wrap gap-1.5 mt-3">
                        {(h.amenities || []).slice(0, 3).map((a) => (
                          <span key={a} className="px-2 py-0.5 rounded bg-[#F2EDE2] text-[11px] text-[#202822]">{a}</span>
                        ))}
                      </div>
                    </div>
                    <div className="pt-3 border-t border-[#E7E3DA] flex items-center justify-between">
                      <div>
                        <p className="text-[10px] uppercase tracking-[0.12em] text-[#747D75]">From</p>
                        <p className="font-serif text-2xl text-[#142D26] tabular-nums">
                          {formatCurrency(h.starting_price)}
                          <span className="font-sans text-xs text-[#747D75]"> / night</span>
                        </p>
                      </div>
                      <span className="luxury-btn-primary text-xs py-2 px-3.5">
                        View {h.available_rooms} Suites
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}

      {tab === 'packages' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {packages.map((pkg) => (
            <div key={pkg.id} className="luxury-card p-6 flex flex-col justify-between hover:shadow-elevated transition-shadow">
              <div>
                <div className="flex justify-between items-center">
                  <span className="luxury-badge bg-[#E5ECE6] text-[#142D26] border border-[#A4B3A5]/60">{pkg.category}</span>
                  <span className="text-[10px] uppercase tracking-[0.12em] text-[#7D6133] font-semibold">Simulated</span>
                </div>
                <h3 className="font-serif text-2xl text-[#142D26] mt-4">{pkg.name}</h3>
                <p className="text-xs text-[#747D75] mt-1">{pkg.destination} • {pkg.duration_days} Days</p>
                <p className="text-xs text-[#747D75] mt-3 leading-relaxed">{pkg.description}</p>
                <ul className="mt-4 space-y-1.5 text-xs text-[#202822]">
                  {pkg.inclusions.map((inc) => (
                    <li key={inc} className="flex items-center gap-2">
                      <Sparkles className="w-3 h-3 text-[#C5A46D] shrink-0" /> {inc}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-6 pt-4 border-t border-[#E7E3DA] flex items-center justify-between">
                <span className="font-serif text-2xl text-[#142D26] tabular-nums">{formatCurrency(pkg.price)}</span>
                <button
                  onClick={() => showToast(`Package inquiry noted for "${pkg.name}" (simulated inventory)`, 'info')}
                  className="luxury-btn-primary text-xs py-2 px-4"
                >
                  Inquire
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'attractions' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
          {attractions.map((a) => (
            <div key={a.id} className="luxury-card p-5 flex flex-col justify-between hover:shadow-elevated transition-shadow">
              <div>
                <div className="flex justify-between items-center text-xs">
                  <span className="luxury-badge bg-[#F5EFE2] text-[#7D6133]">{a.category}</span>
                  <span className="flex items-center gap-1 font-semibold tabular-nums">
                    <Star className="w-3 h-3 fill-[#C5A46D] text-[#C5A46D]" /> {a.rating}
                  </span>
                </div>
                <h4 className="font-serif text-lg text-[#142D26] mt-3">{a.name}</h4>
                <p className="text-[11px] text-[#7D6133] mt-0.5">{a.location}</p>
                <p className="text-xs text-[#747D75] mt-2 leading-relaxed">{a.description}</p>
              </div>
              <div className="mt-4 pt-3 border-t border-[#E7E3DA] flex justify-between text-xs text-[#747D75] tabular-nums">
                <span>{a.entry_fee === 0 ? 'Complimentary' : formatCurrency(a.entry_fee)}</span>
                <span>~{a.duration_hours}h • {a.best_time}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'transport' && (
        <div className="luxury-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F2EDE2]/70 text-[10px] uppercase tracking-[0.14em] text-[#747D75]">
                <tr>
                  <th className="px-5 py-3.5 text-left">Private Transfer</th>
                  <th className="px-5 py-3.5 text-left">Partner</th>
                  <th className="px-5 py-3.5 text-left">Coverage</th>
                  <th className="px-5 py-3.5 text-center">Capacity</th>
                  <th className="px-5 py-3.5 text-right">Est. Fare</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E3DA]">
                {transport.map((t) => (
                  <tr key={t.id} className="hover:bg-[#F2EDE2]/35 transition-colors">
                    <td className="px-5 py-3.5 font-semibold text-[#142D26]">{t.mode}</td>
                    <td className="px-5 py-3.5 text-xs text-[#747D75]">{t.provider}</td>
                    <td className="px-5 py-3.5 text-xs text-[#747D75]">{t.duration} • {t.availability}</td>
                    <td className="px-5 py-3.5 text-center text-xs tabular-nums">{t.capacity} pax</td>
                    <td className="px-5 py-3.5 text-right font-serif text-lg text-[#142D26] tabular-nums">{formatCurrency(t.price)}</td>
                    <td className="px-5 py-3.5 text-right">
                      <button onClick={() => showToast(`Transfer requested: ${t.mode} (simulated)`, 'info')} className="luxury-btn-secondary text-xs py-1.5 px-3">
                        Request
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Hotel Detail & Instant Reserve Slide-Over Drawer */}
      <SlideDrawer
        open={!!selectedHotel}
        onClose={() => setSelectedHotel(null)}
        title={selectedHotel?.name || ''}
        subtitle={selectedHotel ? `${selectedHotel.location} • ${selectedHotel.property_type}` : ''}
        width="max-w-2xl"
      >
        {selectedHotel && (
          <div className="space-y-6">
            <div className="grid grid-cols-3 gap-2">
              <EditorialImage src={selectedHotel.image_url} fallback={LOCAL_IMAGES.heroResort} alt={selectedHotel.name} className="col-span-2 h-48 rounded-[10px]" />
              <EditorialImage src={LOCAL_IMAGES.suiteLuxury} alt="Suite interior" className="h-48 rounded-[10px]" />
            </div>
            <p className="text-sm text-[#747D75] leading-relaxed">{selectedHotel.description}</p>

            {bookedRef ? (
              <div className="luxury-surface p-8 text-center space-y-3">
                <CheckCircle2 className="w-10 h-10 text-[#142D26] mx-auto" />
                <h4 className="font-serif text-2xl text-[#142D26]">Reservation Confirmed</h4>
                <p className="text-xs text-[#747D75]">Reference: <strong className="font-mono text-[#142D26]">{bookedRef}</strong></p>
                <button onClick={() => setSelectedHotel(null)} className="luxury-btn-primary mt-2">Return to Collection</button>
              </div>
            ) : bookingRoom ? (
              <form onSubmit={handleBook} className="luxury-surface p-5 space-y-4">
                <div className="flex justify-between items-center border-b border-[#E7E3DA] pb-3">
                  <div>
                    <p className="font-serif text-lg text-[#142D26]">Suite #{bookingRoom.room_number} — {bookingRoom.room_type}</p>
                    <p className="text-xs text-[#747D75]">Up to {bookingRoom.max_occupancy} guests</p>
                  </div>
                  <p className="font-serif text-xl text-[#7D6133] tabular-nums">{formatCurrency(bookingRoom.current_price)}/n</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div><label className="luxury-label">Arrival</label><input type="date" required className="luxury-input" value={bookForm.check_in} onChange={(e) => setBookForm({ ...bookForm, check_in: e.target.value })} /></div>
                  <div><label className="luxury-label">Departure</label><input type="date" required className="luxury-input" value={bookForm.check_out} onChange={(e) => setBookForm({ ...bookForm, check_out: e.target.value })} /></div>
                  <div><label className="luxury-label">Guest Name</label><input required className="luxury-input" value={bookForm.guest_name} onChange={(e) => setBookForm({ ...bookForm, guest_name: e.target.value })} /></div>
                  <div><label className="luxury-label">Guest Email</label><input type="email" required className="luxury-input" value={bookForm.guest_email} onChange={(e) => setBookForm({ ...bookForm, guest_email: e.target.value })} /></div>
                </div>
                <div className="flex justify-between pt-2">
                  <button type="button" className="luxury-btn-secondary" onClick={() => setBookingRoom(null)}>Back</button>
                  <PremiumButton type="submit" arrow>Confirm Stay</PremiumButton>
                </div>
              </form>
            ) : (
              <div className="space-y-3">
                <p className="luxury-label">Available Suites</p>
                {(selectedHotel.rooms || []).map((r, i) => (
                  <div key={r.id} className="p-3 rounded-[10px] border border-[#E7E3DA] bg-[#FCFBF8] flex items-center gap-3.5">
                    <EditorialImage src={getRoomImage(r.room_type, i)} fallback={LOCAL_IMAGES.suiteLuxury} alt={r.room_type} className="w-20 h-16 rounded-lg shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="font-serif text-base text-[#142D26]">Suite #{r.room_number} — {r.room_type}</p>
                      <p className="text-[11px] text-[#747D75]">Max {r.max_occupancy} guests • {(r.amenities || []).slice(0, 2).join(', ')}</p>
                    </div>
                    <div className="text-right shrink-0 space-y-1.5">
                      <p className="font-semibold text-sm text-[#142D26] tabular-nums">{formatCurrency(r.current_price)}/n</p>
                      <button
                        disabled={r.status === 'Maintenance'}
                        onClick={() => setBookingRoom(r)}
                        className="luxury-btn-primary text-xs py-1 px-3"
                      >
                        Reserve
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </SlideDrawer>
    </div>
  );
}
