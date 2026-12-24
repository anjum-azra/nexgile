import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  BedDouble,
  CheckCircle2,
  DoorClosed,
  CalendarCheck2,
  DollarSign,
  Percent,
  TrendingUp,
  BarChart2,
  Wrench,
  Compass,
  Bot,
  ArrowRight,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import api, { extractError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { KpiCard, LoadingSpinner, StatusBadge, formatCurrency } from '../components/UI';

const DONUT_COLORS = ['#0d9488', '#1d4ed8', '#6366f1', '#f59e0b', '#e11d48'];

export default function OverviewPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [guestBookings, setGuestBookings] = useState([]);
  const [guestItineraries, setGuestItineraries] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        if (user?.role === 'guest') {
          const [bRes, iRes] = await Promise.all([
            api.get('/api/bookings'),
            api.get('/api/itineraries'),
          ]);
          setGuestBookings(bRes.data);
          setGuestItineraries(iRes.data);
        } else {
          const { data: dash } = await api.get('/api/dashboard');
          setData(dash);
        }
      } catch (err) {
        showToast(extractError(err, 'Failed to load dashboard metrics'), 'error');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [user, showToast]);

  if (loading) return <LoadingSpinner label="Calculating live SQLite metrics..." />;

  // Guest-specific Overview
  if (user?.role === 'guest') {
    const activeCount = guestBookings.filter((b) => ['Confirmed', 'Checked-in', 'Pending'].includes(b.status)).length;
    return (
      <div className="space-y-6">
        <div className="card p-6 bg-navy-900 text-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-wider text-teal-400 font-semibold">Traveler Portal</p>
            <h2 className="text-2xl font-bold mt-1">Welcome, {user.full_name}</h2>
            <p className="text-sm text-slate-300 mt-1">
              Manage your reservations, browse available hotels, or plan trips with AI Concierge.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/marketplace" className="btn-teal">
              <Compass className="w-4 h-4" /> Explore Marketplace
            </Link>
            <Link to="/concierge" className="btn-primary">
              <Bot className="w-4 h-4" /> Ask AI Concierge
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <KpiCard title="Total Bookings" value={guestBookings.length} icon={CalendarCheck2} accent="blue" />
          <KpiCard title="Upcoming / Active Stays" value={activeCount} icon={CheckCircle2} accent="teal" />
          <KpiCard title="Saved Itineraries" value={guestItineraries.length} icon={Compass} accent="indigo" />
        </div>

        <div className="card overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Your Recent Reservations</h3>
            <Link to="/reservations" className="text-xs font-medium text-blue-700 hover:underline flex items-center gap-1">
              Manage all <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-6 py-3 text-left">Ref</th>
                  <th className="px-6 py-3 text-left">Property</th>
                  <th className="px-6 py-3 text-left">Dates</th>
                  <th className="px-6 py-3 text-right">Total</th>
                  <th className="px-6 py-3 text-left">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {guestBookings.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-8 text-center text-slate-500 text-xs">
                      No reservations yet. Visit Travel Marketplace to book your stay!
                    </td>
                  </tr>
                ) : (
                  guestBookings.slice(0, 6).map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50">
                      <td className="px-6 py-3 font-mono text-xs font-semibold text-slate-800">{b.booking_ref}</td>
                      <td className="px-6 py-3">{b.property_name} — #{b.room_number}</td>
                      <td className="px-6 py-3 text-xs text-slate-600">{b.check_in} → {b.check_out}</td>
                      <td className="px-6 py-3 text-right font-medium">{formatCurrency(b.total_amount)}</td>
                      <td className="px-6 py-3"><StatusBadge status={b.status} /></td>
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
  const { kpis, monthly_trends, room_status_distribution, booking_status_distribution, property_performance, recent_bookings } = data;

  return (
    <div className="space-y-6">
      {/* Row 1: Core KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <KpiCard title="Total Properties" value={kpis.total_properties} icon={Building2} accent="blue" />
        <KpiCard title="Total Rooms" value={kpis.total_rooms} subtitle={`${kpis.available_rooms} ready`} icon={BedDouble} accent="slate" />
        <KpiCard title="Available Rooms" value={kpis.available_rooms} icon={CheckCircle2} accent="teal" />
        <KpiCard title="Occupied Rooms" value={kpis.occupied_rooms} subtitle={`${kpis.reserved_rooms} reserved`} icon={DoorClosed} accent="indigo" />
        <KpiCard title="Pending Requests" value={kpis.pending_service_requests} icon={Wrench} accent="amber" />
      </div>

      {/* Row 2: Revenue & Performance KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <KpiCard title="Total Bookings" value={kpis.total_bookings} icon={CalendarCheck2} accent="blue" />
        <KpiCard title="Total Revenue" value={formatCurrency(kpis.total_revenue)} subtitle="Active stays & history" icon={DollarSign} accent="teal" />
        <KpiCard title="Occupancy Rate" value={`${kpis.occupancy_rate}%`} icon={Percent} accent="indigo" />
        <KpiCard title="Avg Daily Rate (ADR)" value={formatCurrency(kpis.adr)} icon={TrendingUp} accent="blue" />
        <KpiCard title="RevPAR" value={formatCurrency(kpis.revpar)} icon={BarChart2} accent="teal" />
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card p-5 lg:col-span-2">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900">Monthly Revenue Trend</h3>
            <p className="text-xs text-slate-500">Aggregated from non-cancelled bookings in SQLite</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthly_trends}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} stroke="#64748b" />
                <YAxis tick={{ fontSize: 12 }} stroke="#64748b" tickFormatter={(v) => `$${v}`} />
                <Tooltip formatter={(val) => formatCurrency(val)} />
                <Line type="monotone" dataKey="revenue" stroke="#1d4ed8" strokeWidth={2.5} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900">Room Occupancy Breakdown</h3>
            <p className="text-xs text-slate-500">Live status across {kpis.total_rooms} rooms</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={room_status_distribution.filter((d) => d.value > 0)}
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={82}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {room_status_distribution.map((_, idx) => (
                    <Cell key={idx} fill={DONUT_COLORS[idx % DONUT_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900">Booking Trends</h3>
            <p className="text-xs text-slate-500">Monthly reservation volume</p>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthly_trends}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} stroke="#64748b" />
                <YAxis tick={{ fontSize: 11 }} stroke="#64748b" allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="bookings" fill="#0d9488" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5 lg:col-span-2">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900">Property Performance Comparison</h3>
            <p className="text-xs text-slate-500">Revenue and occupancy rate per property</p>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={property_performance}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="#64748b" />
                <YAxis yAxisId="left" tick={{ fontSize: 11 }} stroke="#64748b" tickFormatter={(v) => `$${v}`} />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} stroke="#0d9488" unit="%" />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar yAxisId="left" dataKey="revenue" name="Revenue ($)" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
                <Bar yAxisId="right" dataKey="occupancy_rate" name="Occupancy (%)" fill="#0d9488" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Booking Status Distribution + Recent Bookings */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">Booking Status Distribution</h3>
          <div className="space-y-3 mt-4">
            {booking_status_distribution.map((item) => {
              const pct = kpis.total_bookings ? Math.round((item.value / kpis.total_bookings) * 100) : 0;
              return (
                <div key={item.name}>
                  <div className="flex justify-between text-xs mb-1">
                    <StatusBadge status={item.name} />
                    <span className="font-semibold text-slate-700">{item.value} ({pct}%)</span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-blue-600 rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="card overflow-hidden lg:col-span-2">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Recent Bookings</h3>
            <Link to="/reservations" className="text-xs font-medium text-blue-700 hover:underline flex items-center gap-1">
              View all <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3 text-left">Ref</th>
                  <th className="px-5 py-3 text-left">Guest</th>
                  <th className="px-5 py-3 text-left">Property / Room</th>
                  <th className="px-5 py-3 text-left">Check-In</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                  <th className="px-5 py-3 text-left">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recent_bookings.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3 font-mono text-xs font-semibold text-slate-800">{b.booking_ref}</td>
                    <td className="px-5 py-3 font-medium text-slate-800">{b.guest_name}</td>
                    <td className="px-5 py-3 text-xs text-slate-600">{b.property_name} • #{b.room_number}</td>
                    <td className="px-5 py-3 text-xs text-slate-600">{b.check_in}</td>
                    <td className="px-5 py-3 text-right font-medium">{formatCurrency(b.total_amount)}</td>
                    <td className="px-5 py-3"><StatusBadge status={b.status} /></td>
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
