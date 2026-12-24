import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Sparkles,
  CalendarCheck2,
  Compass,
  Plus,
  Building2,
  TrendingUp,
  Clock,
  CheckCircle2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import api, { extractError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  EditorialImage,
  LoadingSpinner,
  LuxuryChartTooltip,
  PremiumButton,
  StatusBadge,
  formatCurrency,
} from '../components/UI';
import { LOCAL_IMAGES } from '../lib/images';

const DONUT_COLORS = ['#142D26', '#C5A46D', '#A4B3A5', '#D6D0C4', '#9E4D3E'];

export default function OverviewPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [data, setData] = useState(null);
  const [properties, setProperties] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [itineraries, setItineraries] = useState([]);
  const [aiStatus, setAiStatus] = useState(null);
  const [selectedPropId, setSelectedPropId] = useState('');
  const [loading, setLoading] = useState(true);

  const formattedDate = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date());

  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  })();

  useEffect(() => {
    const load = async () => {
      try {
        if (user?.role === 'guest') {
          const [bRes, iRes, sRes] = await Promise.all([
            api.get('/api/bookings'),
            api.get('/api/itineraries'),
            api.get('/api/concierge/status'),
          ]);
          setBookings(bRes.data);
          setItineraries(iRes.data);
          setAiStatus(sRes.data);
        } else {
          const [dRes, pRes, bRes, sRes] = await Promise.all([
            api.get('/api/dashboard'),
            api.get('/api/properties'),
            api.get('/api/bookings'),
            api.get('/api/concierge/status'),
          ]);
          setData(dRes.data);
          setProperties(pRes.data);
          setBookings(bRes.data);
          setAiStatus(sRes.data);
        }
      } catch (err) {
        showToast(extractError(err, 'Unable to load command center'), 'error');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [user, showToast]);

  const filteredBookings = useMemo(() => {
    if (!selectedPropId) return bookings;
    return bookings.filter((b) => String(b.property_id) === String(selectedPropId));
  }, [bookings, selectedPropId]);

  const upcomingStays = useMemo(() => {
    return filteredBookings
      .filter((b) => ['Confirmed', 'Pending', 'Checked-in'].includes(b.status))
      .sort((a, b) => a.check_in.localeCompare(b.check_in))
      .slice(0, 5);
  }, [filteredBookings]);

  if (loading) return <LoadingSpinner label="Composing your hospitality overview..." />;

  // ---- Guest Editorial Sanctuary Overview ----
  if (user?.role === 'guest') {
    const upcoming = bookings.filter((b) => ['Confirmed', 'Checked-in', 'Pending'].includes(b.status));
    return (
      <div className="space-y-8">
        <section className="relative rounded-[14px] overflow-hidden min-h-[300px] flex items-end bg-[#142D26] shadow-elevated">
          <EditorialImage
            src={LOCAL_IMAGES.heroResort}
            alt="Serene coastal sanctuary"
            className="absolute inset-0 w-full h-full"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#151917]/90 via-[#142D26]/55 to-transparent" />
          <div className="relative z-10 p-8 sm:p-11 max-w-2xl text-[#F8F5EE]">
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#C5A46D]">{formattedDate}</p>
            <h1 className="font-serif text-3xl sm:text-5xl font-normal mt-2 leading-tight">
              {greeting}, {user.full_name.split(' ')[0]}
            </h1>
            <p className="text-sm text-[#DAE2DA] mt-3 leading-relaxed">
              Your private travel desk is ready. Discover hand-picked residences or let our Gemini-powered concierge compose your next itinerary.
            </p>
            <div className="flex flex-wrap gap-3 mt-6">
              <Link to="/marketplace">
                <PremiumButton arrow>Explore Collection</PremiumButton>
              </Link>
              <Link to="/concierge" className="inline-flex items-center gap-2 rounded-lg border border-[#F8F5EE]/35 px-4 py-2.5 text-sm font-medium text-[#F8F5EE] hover:bg-white/10 transition-colors">
                <Sparkles className="w-4 h-4 text-[#C5A46D]" /> Speak with Concierge
              </Link>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="luxury-card p-6">
            <p className="text-[11px] uppercase tracking-[0.14em] text-[#747D75]">Upcoming Stays</p>
            <p className="font-serif text-4xl text-[#142D26] mt-2 tabular-nums">{upcoming.length}</p>
            <Link to="/reservations" className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[#142D26] hover:text-[#C5A46D]">
              View reservations <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="luxury-card p-6">
            <p className="text-[11px] uppercase tracking-[0.14em] text-[#747D75]">Saved Itineraries</p>
            <p className="font-serif text-4xl text-[#142D26] mt-2 tabular-nums">{itineraries.length}</p>
            <Link to="/concierge" className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[#142D26] hover:text-[#C5A46D]">
              Open itinerary atelier <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="rounded-[10px] p-6 bg-[#142D26] text-[#F8F5EE] border border-[#1F4238]">
            <p className="text-[11px] uppercase tracking-[0.14em] text-[#C5A46D]">Concierge Engine</p>
            <p className="font-serif text-2xl mt-2">{aiStatus?.mode || 'Ready'}</p>
            <p className="text-xs text-[#A4B3A5] mt-2">Real-time room grounding enabled for all queries.</p>
          </div>
        </div>

        <div className="luxury-card overflow-hidden">
          <div className="px-6 py-5 border-b border-[#E7E3DA] flex items-center justify-between">
            <h3 className="font-serif text-xl text-[#202822]">Your Reservations</h3>
            <Link to="/reservations" className="text-xs font-medium text-[#142D26] hover:text-[#C5A46D] flex items-center gap-1">
              Manage all <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F2EDE2]/60 text-[10px] uppercase tracking-[0.14em] text-[#747D75]">
                <tr>
                  <th className="px-6 py-3 text-left">Reference</th>
                  <th className="px-6 py-3 text-left">Sanctuary</th>
                  <th className="px-6 py-3 text-left">Dates</th>
                  <th className="px-6 py-3 text-right">Total</th>
                  <th className="px-6 py-3 text-left">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E3DA]">
                {bookings.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-10 text-center text-xs text-[#747D75]">
                      No stays reserved yet. Explore our collection to plan your escape.
                    </td>
                  </tr>
                ) : (
                  bookings.slice(0, 6).map((b) => (
                    <tr key={b.id} className="hover:bg-[#F2EDE2]/35 transition-colors">
                      <td className="px-6 py-3.5 font-mono text-xs font-semibold text-[#142D26]">{b.booking_ref}</td>
                      <td className="px-6 py-3.5 text-sm">{b.property_name} <span className="text-[#747D75]">• #{b.room_number}</span></td>
                      <td className="px-6 py-3.5 text-xs text-[#747D75] tabular-nums">{b.check_in} → {b.check_out}</td>
                      <td className="px-6 py-3.5 text-right font-semibold tabular-nums">{formatCurrency(b.total_amount)}</td>
                      <td className="px-6 py-3.5"><StatusBadge status={b.status} /></td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (!data) return null;
  const { kpis, monthly_trends, room_status_distribution, property_performance, recent_bookings } = data;
  const topProperty = [...property_performance].sort((a, b) => b.revenue - a.revenue)[0];
  const availabilityPct = kpis.total_rooms ? Math.round((kpis.available_rooms / kpis.total_rooms) * 100) : 0;

  return (
    <div className="space-y-7">
      {/* Editorial Greeting Bar */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C5A46D]">{formattedDate}</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-normal text-[#142D26] mt-1 tracking-tight">
            {greeting}, {user?.full_name?.split(' ')[0]}
          </h1>
          <p className="text-sm text-[#747D75] mt-1">
            Hospitality command center across {kpis.total_properties} sanctuaries and {kpis.total_rooms} residences.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedPropId}
            onChange={(e) => setSelectedPropId(e.target.value)}
            className="luxury-input w-auto py-2 pr-8 text-xs font-medium"
            aria-label="Filter arrivals by property"
          >
            <option value="">Entire Portfolio</option>
            {properties.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <Link to="/reservations" className="luxury-btn-primary text-xs py-2.5 px-4">
            <Plus className="w-3.5 h-3.5" /> New Reservation
          </Link>
        </div>
      </div>

      {/* Asymmetric Bento Row 1: Editorial Hero + Deep Forest Revenue Pulse */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 relative rounded-[12px] overflow-hidden min-h-[260px] flex items-end bg-[#142D26] shadow-soft">
          <EditorialImage
            src={LOCAL_IMAGES.heroResort}
            alt="Portfolio flagship sanctuary"
            className="absolute inset-0 w-full h-full"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#151917]/90 via-[#142D26]/40 to-transparent" />
          <div className="relative z-10 p-6 sm:p-8 w-full flex flex-col sm:flex-row sm:items-end justify-between gap-4 text-[#F8F5EE]">
            <div>
              <p className="text-[10px] uppercase tracking-[0.22em] text-[#C5A46D]">Flagship Insight</p>
              <h2 className="font-serif text-2xl sm:text-3xl font-normal mt-1">
                {topProperty ? `Nexgile ${topProperty.name}` : 'Portfolio Overview'}
              </h2>
              <p className="text-xs text-[#DAE2DA]/90 mt-1.5 max-w-md">
                Leading revenue performance at <span className="tabular-nums font-semibold text-[#F8F5EE]">{formatCurrency(topProperty?.revenue || 0)}</span> with{' '}
                <span className="tabular-nums">{topProperty?.occupancy_rate || 0}%</span> occupancy and a ★ {topProperty?.rating || 4.8} guest score.
              </p>
            </div>
            <Link to="/revenue" className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C5A46D] text-[#151917] text-xs font-semibold hover:bg-[#D9BF91] transition-colors">
              Revenue Studio <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-[12px] bg-[#142D26] text-[#F8F5EE] border border-[#1F4238] p-6 sm:p-7 flex flex-col justify-between shadow-soft">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em] text-[#C5A46D]">Portfolio Revenue</p>
              <p className="font-serif text-4xl sm:text-[42px] font-normal mt-2 tabular-nums leading-none">
                {formatCurrency(kpis.total_revenue)}
              </p>
              <p className="text-xs text-[#A4B3A5] mt-2">
                Computed from {kpis.total_bookings} SQLite reservations
              </p>
            </div>
            <span className="w-9 h-9 rounded-full border border-[#C5A46D]/40 flex items-center justify-center text-[#C5A46D]">
              <TrendingUp className="w-4 h-4" />
            </span>
          </div>

          <div className="grid grid-cols-3 gap-4 pt-6 mt-6 border-t border-white/10">
            <div>
              <p className="text-[10px] uppercase tracking-[0.14em] text-[#A4B3A5]">Occupancy</p>
              <p className="text-xl font-semibold mt-1 tabular-nums">{kpis.occupancy_rate}%</p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-[0.14em] text-[#A4B3A5]">ADR</p>
              <p className="text-xl font-semibold mt-1 tabular-nums">{formatCurrency(kpis.adr)}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-[0.14em] text-[#A4B3A5]">RevPAR</p>
              <p className="text-xl font-semibold mt-1 tabular-nums text-[#C5A46D]">{formatCurrency(kpis.revpar)}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Asymmetric Bento Row 2: Smooth Area Chart + Occupancy Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="luxury-card p-6 lg:col-span-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
            <div>
              <h3 className="font-serif text-xl text-[#202822]">Revenue Trajectory</h3>
              <p className="text-xs text-[#747D75]">Monthly gross room revenue (non-cancelled bookings)</p>
            </div>
            <span className="luxury-badge bg-[#F5EFE2] text-[#7D6133] border border-[#C5A46D]/40">
              Live SQLite Data
            </span>
          </div>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthly_trends} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="forestArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#142D26" stopOpacity={0.22} />
                    <stop offset="100%" stopColor="#142D26" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E7E3DA" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#747D75' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#747D75' }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                <Tooltip content={<LuxuryChartTooltip currency />} />
                <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#142D26" strokeWidth={2} fill="url(#forestArea)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="luxury-card p-6 lg:col-span-4 flex flex-col justify-between">
          <div>
            <h3 className="font-serif text-xl text-[#202822]">Room Allocation</h3>
            <p className="text-xs text-[#747D75]">{kpis.available_rooms} of {kpis.total_rooms} suites ready ({availabilityPct}%)</p>
          </div>
          <div className="h-[190px] my-2">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={room_status_distribution.filter((d) => d.value > 0)}
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={78}
                  paddingAngle={2}
                  dataKey="value"
                  stroke="none"
                >
                  {room_status_distribution.map((_, idx) => (
                    <Cell key={idx} fill={DONUT_COLORS[idx % DONUT_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip content={<LuxuryChartTooltip />} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
            {room_status_distribution.map((item, idx) => (
              <div key={item.name} className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[#747D75]">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length] }} />
                  {item.name}
                </span>
                <span className="font-semibold text-[#202822] tabular-nums">{item.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Asymmetric Bento Row 3: Upcoming Arrivals + Property Comparison + AI Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Upcoming Arrivals & Departures */}
        <div className="luxury-card p-6 lg:col-span-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-serif text-xl text-[#202822]">Upcoming & In-House</h3>
              <p className="text-xs text-[#747D75]">Active guest movements</p>
            </div>
            <Link to="/reservations" className="text-xs text-[#142D26] hover:text-[#C5A46D] font-medium">View all</Link>
          </div>
          <div className="space-y-3">
            {upcomingStays.length === 0 ? (
              <p className="text-xs text-[#747D75] py-6 text-center">No active stays matching this filter.</p>
            ) : (
              upcomingStays.map((b) => (
                <div key={b.id} className="flex items-center justify-between gap-3 py-2.5 border-b border-[#E7E3DA] last:border-0">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-8 h-8 rounded-full bg-[#F2EDE2] text-[#142D26] text-[11px] font-semibold flex items-center justify-center shrink-0">
                      {b.guest_name.split(' ').map((x) => x[0]).join('').slice(0, 2)}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#202822] truncate">{b.guest_name}</p>
                      <p className="text-[11px] text-[#747D75] truncate">{b.property_name} • #{b.room_number}</p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <StatusBadge status={b.status} />
                    <p className="text-[10px] text-[#747D75] mt-1 tabular-nums">{b.check_in}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Property Performance Chart + Quick Actions */}
        <div className="luxury-card p-6 lg:col-span-7 flex flex-col justify-between gap-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-serif text-xl text-[#202822]">Sanctuary Comparison</h3>
              <p className="text-xs text-[#747D75]">Revenue & guest rating by property</p>
            </div>
            <Link to="/properties" className="text-xs text-[#142D26] hover:text-[#C5A46D] font-medium flex items-center gap-1">
              Collection <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="h-[195px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={property_performance} barCategoryGap="24%">
                <CartesianGrid strokeDasharray="3 3" stroke="#E7E3DA" vertical={false} />
                <XAxis dataKey="name" interval={0} tick={{ fontSize: 10, fill: '#747D75' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#747D75' }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                <Tooltip content={<LuxuryChartTooltip currency />} />
                <Bar dataKey="revenue" name="Revenue" fill="#142D26" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-4 border-t border-[#E7E3DA]">
            {[
              { label: 'Properties', to: '/properties', icon: Building2 },
              { label: 'Room Care', to: '/rooms', icon: CheckCircle2 },
              { label: 'Pricing Engine', to: '/revenue', icon: TrendingUp },
              { label: 'Marketplace', to: '/marketplace', icon: Compass },
            ].map((qa) => {
              const Icon = qa.icon;
              return (
                <Link
                  key={qa.to}
                  to={qa.to}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg border border-[#E7E3DA] bg-[#F8F5EE] hover:border-[#C5A46D] hover:bg-[#F5EFE2] text-xs font-medium text-[#202822] transition-colors"
                >
                  <Icon className="w-3.5 h-3.5 text-[#142D26]" />
                  <span>{qa.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Row: AI Business Insight + Recent Activity Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 rounded-[12px] p-6 bg-[#F5EFE2] border border-[#C5A46D]/45 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#7D6133]">
                <Sparkles className="w-3.5 h-3.5 text-[#C5A46D]" /> Concierge Intelligence
              </span>
              <span className="text-[10px] text-[#7D6133] font-medium">{aiStatus?.mode || 'Active'}</span>
            </div>
            <h3 className="font-serif text-xl text-[#142D26] mt-3">Actionable Brief</h3>
            <p className="text-xs text-[#545D55] mt-2 leading-relaxed">
              Occupancy currently stands at <strong>{kpis.occupancy_rate}%</strong> with{' '}
              <strong>{kpis.pending_service_requests}</strong> open service tickets. Run the rule-based pricing studio to capture weekend and seasonal yield across high-demand suites.
            </p>
          </div>
          <Link to="/concierge" className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#142D26] hover:text-[#7D6133]">
            Ask AI Concierge for portfolio ideas <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="luxury-card p-6 lg:col-span-8">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-serif text-xl text-[#202822]">Recent Reservation Activity</h3>
            <span className="flex items-center gap-1 text-[11px] text-[#747D75]"><Clock className="w-3.5 h-3.5" /> Latest records</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-[10px] uppercase tracking-[0.14em] text-[#747D75] border-b border-[#E7E3DA]">
                <tr>
                  <th className="pb-2.5 text-left font-semibold">Ref</th>
                  <th className="pb-2.5 text-left font-semibold">Guest</th>
                  <th className="pb-2.5 text-left font-semibold">Property</th>
                  <th className="pb-2.5 text-right font-semibold">Value</th>
                  <th className="pb-2.5 text-right font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E3DA]">
                {recent_bookings.slice(0, 5).map((b) => (
                  <tr key={b.id} className="hover:bg-[#F2EDE2]/40 transition-colors">
                    <td className="py-3 font-mono text-xs text-[#142D26] font-semibold">{b.booking_ref}</td>
                    <td className="py-3 text-sm font-medium text-[#202822]">{b.guest_name}</td>
                    <td className="py-3 text-xs text-[#747D75]">{b.property_name} • #{b.room_number}</td>
                    <td className="py-3 text-right text-sm font-semibold tabular-nums">{formatCurrency(b.total_amount)}</td>
                    <td className="py-3 text-right"><StatusBadge status={b.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
