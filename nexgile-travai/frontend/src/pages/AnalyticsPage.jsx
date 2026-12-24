import React, { useEffect, useState } from 'react';
import { Download, DollarSign, Percent, TrendingUp, Star, XCircle } from 'lucide-react';
import {
  ResponsiveContainer,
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
  LineChart,
  Line,
} from 'recharts';
import api, { downloadCsv, extractError } from '../services/api';
import { useToast } from '../context/ToastContext';
import { KpiCard, LoadingSpinner, formatCurrency } from '../components/UI';

const COLORS = ['#1d4ed8', '#0d9488', '#6366f1', '#f59e0b', '#e11d48'];

export default function AnalyticsPage() {
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [properties, setProperties] = useState([]);
  const [filters, setFilters] = useState({ property_id: '', start_date: '', end_date: '' });
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      const params = {};
      if (filters.property_id) params.property_id = filters.property_id;
      if (filters.start_date) params.start_date = filters.start_date;
      if (filters.end_date) params.end_date = filters.end_date;
      const [aRes, pRes] = await Promise.all([
        api.get('/api/analytics', { params }),
        api.get('/api/properties'),
      ]);
      setData(aRes.data);
      setProperties(pRes.data);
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

  if (loading || !data) return <LoadingSpinner label="Aggregating analytics..." />;
  const { summary } = data;

  return (
    <div className="space-y-6">
      {/* Header + CSV Exports */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Analytics & Operational Reports</h2>
          <p className="text-xs text-slate-500">Calculated directly from SQLite booking, room, guest & review tables.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => handleExport('/api/reports/bookings.csv', 'nexgile_travai_bookings.csv')} className="btn-secondary">
            <Download className="w-4 h-4" /> Bookings CSV
          </button>
          <button onClick={() => handleExport('/api/reports/revenue.csv', 'nexgile_travai_revenue.csv')} className="btn-primary">
            <Download className="w-4 h-4" /> Revenue CSV
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="card p-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <select className="input-field" value={filters.property_id} onChange={(e) => setFilters({ ...filters, property_id: e.target.value })}>
          <option value="">All Properties</option>
          {properties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <input type="date" className="input-field" value={filters.start_date} onChange={(e) => setFilters({ ...filters, start_date: e.target.value })} />
        <input type="date" className="input-field" value={filters.end_date} onChange={(e) => setFilters({ ...filters, end_date: e.target.value })} />
        <button onClick={() => setFilters({ property_id: '', start_date: '', end_date: '' })} className="btn-secondary">Reset Filters</button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <KpiCard title="Revenue" value={formatCurrency(summary.total_revenue)} icon={DollarSign} accent="teal" />
        <KpiCard title="ADR" value={formatCurrency(summary.adr)} icon={TrendingUp} accent="blue" />
        <KpiCard title="RevPAR" value={formatCurrency(summary.revpar)} icon={Percent} accent="indigo" />
        <KpiCard title="Cancellation Rate" value={`${summary.cancellation_rate}%`} icon={XCircle} accent="rose" />
        <KpiCard title="Avg Satisfaction" value={`${summary.avg_rating} / 5`} subtitle={`${summary.review_count} reviews`} icon={Star} accent="amber" />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">Revenue by Property</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.revenue_by_property}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `$${v}`} />
                <Tooltip formatter={(v) => formatCurrency(v)} />
                <Bar dataKey="revenue" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">Revenue by Room Type</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.revenue_by_room_type}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `$${v}`} />
                <Tooltip formatter={(v) => formatCurrency(v)} />
                <Bar dataKey="revenue" fill="#0d9488" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5 lg:col-span-2">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">Monthly Bookings & Cancellations</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.monthly_trends}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Line type="monotone" dataKey="bookings" name="Total Bookings" stroke="#1d4ed8" strokeWidth={2.5} />
                <Line type="monotone" dataKey="cancelled" name="Cancelled" stroke="#e11d48" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">Booking Channel Distribution</h3>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data.channel_distribution} dataKey="value" nameKey="name" innerRadius={48} outerRadius={78} paddingAngle={2}>
                  {data.channel_distribution.map((_, idx) => <Cell key={idx} fill={COLORS[idx % COLORS.length]} />)}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">Guest Feedback Sentiment & Segmentation</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 h-60">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data.sentiment_breakdown} dataKey="value" nameKey="name" outerRadius={62}>
                  <Cell fill="#0d9488" />
                  <Cell fill="#64748b" />
                  <Cell fill="#e11d48" />
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
              </PieChart>
            </ResponsiveContainer>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data.customer_segmentation} dataKey="value" nameKey="name" outerRadius={62}>
                  {data.customer_segmentation.map((_, idx) => <Cell key={idx} fill={COLORS[idx % COLORS.length]} />)}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
