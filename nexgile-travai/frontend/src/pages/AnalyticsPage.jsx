import React, { useEffect, useState } from 'react';
import { Download, DollarSign, Percent, TrendingUp, Star, XCircle } from 'lucide-react';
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
  Legend,
} from 'recharts';
import api, { downloadCsv, extractError } from '../services/api';
import { useToast } from '../context/ToastContext';
import { KpiCard, LoadingSpinner, LuxuryChartTooltip, formatCurrency } from '../components/UI';

const LUXURY_COLORS = ['#142D26', '#C5A46D', '#A4B3A5', '#5C6F5F', '#9E4D3E'];

export default function AnalyticsPage() {
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [properties, setProperties] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [filters, setFilters] = useState({ property_id: '', start_date: '', end_date: '' });
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      const params = {};
      if (filters.property_id) params.property_id = filters.property_id;
      if (filters.start_date) params.start_date = filters.start_date;
      if (filters.end_date) params.end_date = filters.end_date;
      const [aRes, pRes, rRes] = await Promise.all([
        api.get('/api/analytics', { params }),
        api.get('/api/properties'),
        api.get('/api/rooms'),
      ]);
      setData(aRes.data);
      setProperties(pRes.data);
      setRooms(rRes.data);
    } catch (err) {
      showToast(extractError(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [filters.property_id, filters.start_date, filters.end_date]);

  const handleExport = async (endpoint, filename) => {
    try {
      await downloadCsv(endpoint, filename);
      showToast(`Exported ${filename}`);
    } catch (err) {
      showToast(extractError(err, 'Export failed'), 'error');
    }
  };

  if (loading || !data) return <LoadingSpinner label="Composing portfolio analytics..." />;
  const { summary } = data;

  // Compute Property × Room Status Occupancy Heatmap Matrix
  const statuses = ['Available', 'Occupied', 'Reserved', 'Cleaning', 'Maintenance'];
  const heatmapRows = properties.map((p) => {
    const pRooms = rooms.filter((r) => r.property_id === p.id);
    const counts = {};
    statuses.forEach((st) => {
      counts[st] = pRooms.filter((r) => r.status === st).length;
    });
    return { name: p.name.replace('Nexgile ', ''), total: pRooms.length, counts };
  });

  const heatColor = (count, total) => {
    if (!total || count === 0) return 'bg-[#F2EDE2]/50 text-[#A4B3A5]';
    const ratio = count / total;
    if (ratio >= 0.5) return 'bg-[#142D26] text-[#F8F5EE]';
    if (ratio >= 0.3) return 'bg-[#2C4C42] text-[#F8F5EE]';
    if (ratio >= 0.16) return 'bg-[#A4B3A5]/65 text-[#142D26]';
    return 'bg-[#F5EFE2] text-[#7D6133]';
  };

  return (
    <div className="space-y-7">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C5A46D]">Portfolio Intelligence</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-normal text-[#142D26] mt-1">Analytics &amp; Reports</h1>
          <p className="text-sm text-[#747D75] mt-1">Live aggregations across reservations, suites, guest sentiment &amp; channels.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => handleExport('/api/reports/bookings.csv', 'nexgile_travai_bookings.csv')} className="luxury-btn-secondary text-xs py-2.5">
            <Download className="w-3.5 h-3.5" /> Bookings CSV
          </button>
          <button onClick={() => handleExport('/api/reports/revenue.csv', 'nexgile_travai_revenue.csv')} className="luxury-btn-primary text-xs py-2.5">
            <Download className="w-3.5 h-3.5" /> Revenue CSV
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="luxury-card p-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <select className="luxury-input" value={filters.property_id} onChange={(e) => setFilters({ ...filters, property_id: e.target.value })}>
          <option value="">Entire Portfolio</option>
          {properties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <input type="date" className="luxury-input" value={filters.start_date} onChange={(e) => setFilters({ ...filters, start_date: e.target.value })} />
        <input type="date" className="luxury-input" value={filters.end_date} onChange={(e) => setFilters({ ...filters, end_date: e.target.value })} />
        <button onClick={() => setFilters({ property_id: '', start_date: '', end_date: '' })} className="luxury-btn-secondary text-xs">Reset Filters</button>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <KpiCard title="Total Revenue" value={formatCurrency(summary.total_revenue)} icon={DollarSign} dark />
        <KpiCard title="Avg Daily Rate" value={formatCurrency(summary.adr)} icon={TrendingUp} />
        <KpiCard title="RevPAR" value={formatCurrency(summary.revpar)} icon={Percent} />
        <KpiCard title="Cancellation" value={`${summary.cancellation_rate}%`} icon={XCircle} />
        <KpiCard title="Guest Score" value={`${summary.avg_rating} / 5`} subtitle={`${summary.review_count} reviews`} icon={Star} />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="luxury-card p-6">
          <h3 className="font-serif text-xl text-[#202822] mb-1">Revenue by Sanctuary</h3>
          <p className="text-xs text-[#747D75] mb-5">Gross confirmed &amp; completed room revenue</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.revenue_by_property}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E7E3DA" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#747D75' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#747D75' }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                <Tooltip content={<LuxuryChartTooltip currency />} />
                <Bar dataKey="revenue" name="Revenue" fill="#142D26" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="luxury-card p-6">
          <h3 className="font-serif text-xl text-[#202822] mb-1">Revenue by Suite Category</h3>
          <p className="text-xs text-[#747D75] mb-5">Contribution across accommodation tiers</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.revenue_by_room_type}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E7E3DA" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#747D75' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#747D75' }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                <Tooltip content={<LuxuryChartTooltip currency />} />
                <Bar dataKey="revenue" name="Revenue" fill="#C5A46D" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="luxury-card p-6 lg:col-span-2">
          <h3 className="font-serif text-xl text-[#202822] mb-1">Monthly Reservation Flow</h3>
          <p className="text-xs text-[#747D75] mb-5">Total bookings versus cancellations over time</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.monthly_trends}>
                <defs>
                  <linearGradient id="bkArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#142D26" stopOpacity={0.22} />
                    <stop offset="100%" stopColor="#142D26" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E7E3DA" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#747D75' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#747D75' }} axisLine={false} tickLine={false} />
                <Tooltip content={<LuxuryChartTooltip />} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Area type="monotone" dataKey="bookings" name="Bookings" stroke="#142D26" strokeWidth={2} fill="url(#bkArea)" />
                <Area type="monotone" dataKey="cancelled" name="Cancelled" stroke="#9E4D3E" strokeWidth={2} fillOpacity={0} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Occupancy Heatmap */}
      <div className="luxury-card p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="font-serif text-xl text-[#202822]">Live Suite Occupancy Heatmap</h3>
            <p className="text-xs text-[#747D75]">Real-time distribution of suite states per sanctuary</p>
          </div>
          <span className="text-[10px] uppercase tracking-[0.14em] text-[#747D75]">Darker = Higher concentration</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-separate border-spacing-1.5">
            <thead>
              <tr className="text-[10px] uppercase tracking-[0.12em] text-[#747D75]">
                <th className="text-left pb-1 pr-2">Sanctuary</th>
                {statuses.map((s) => <th key={s} className="text-center pb-1">{s}</th>)}
              </tr>
            </thead>
            <tbody>
              {heatmapRows.map((row) => (
                <tr key={row.name}>
                  <td className="font-medium text-[#202822] pr-2 whitespace-nowrap">{row.name}</td>
                  {statuses.map((st) => (
                    <td key={st} className={`py-3 px-4 rounded-lg text-center font-semibold tabular-nums ${heatColor(row.counts[st], row.total)}`}>
                      {row.counts[st]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Channels, Sentiment & Segmentation */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="luxury-card p-6">
          <h3 className="font-serif text-lg text-[#202822] mb-4">Booking Channels</h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data.channel_distribution} dataKey="value" nameKey="name" innerRadius={48} outerRadius={74} stroke="none" paddingAngle={2}>
                  {data.channel_distribution.map((_, idx) => <Cell key={idx} fill={LUXURY_COLORS[idx % LUXURY_COLORS.length]} />)}
                </Pie>
                <Tooltip content={<LuxuryChartTooltip />} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="luxury-card p-6">
          <h3 className="font-serif text-lg text-[#202822] mb-4">Feedback Sentiment</h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data.sentiment_breakdown} dataKey="value" nameKey="name" innerRadius={48} outerRadius={74} stroke="none" paddingAngle={2}>
                  <Cell fill="#142D26" />
                  <Cell fill="#C5A46D" />
                  <Cell fill="#9E4D3E" />
                </Pie>
                <Tooltip content={<LuxuryChartTooltip />} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="luxury-card p-6">
          <h3 className="font-serif text-lg text-[#202822] mb-4">Guest Segments</h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data.customer_segmentation} dataKey="value" nameKey="name" innerRadius={48} outerRadius={74} stroke="none" paddingAngle={2}>
                  {data.customer_segmentation.map((_, idx) => <Cell key={idx} fill={LUXURY_COLORS[idx % LUXURY_COLORS.length]} />)}
                </Pie>
                <Tooltip content={<LuxuryChartTooltip />} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
