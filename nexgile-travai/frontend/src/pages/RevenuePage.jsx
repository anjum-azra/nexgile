import React, { useEffect, useState } from 'react';
import { RefreshCw, Check, X, SlidersHorizontal, Info, TrendingUp } from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import api, { extractError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { LoadingSpinner, Modal, StatusBadge, formatCurrency } from '../components/UI';

export default function RevenuePage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isAdmin = user?.role === 'admin';

  const [rules, setRules] = useState([]);
  const [recs, setRecs] = useState([]);
  const [forecast, setForecast] = useState(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [statusFilter, setStatusFilter] = useState('Pending');
  const [overrideTarget, setOverrideTarget] = useState(null);
  const [overridePrice, setOverridePrice] = useState('');

  const load = async () => {
    try {
      const [rRes, recRes, fRes] = await Promise.all([
        api.get('/api/pricing/rules'),
        api.get('/api/pricing/recommendations', { params: statusFilter ? { status: statusFilter } : {} }),
        api.get('/api/pricing/forecast'),
      ]);
      setRules(rRes.data);
      setRecs(recRes.data);
      setForecast(fRes.data);
    } catch (err) {
      showToast(extractError(err, 'Failed to load pricing engine'), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [statusFilter]);

  const regenerate = async () => {
    setRunning(true);
    try {
      const { data } = await api.post('/api/pricing/generate');
      showToast(`Generated ${data.generated} rule-based recommendations`);
      setStatusFilter('Pending');
      load();
    } catch (err) {
      showToast(extractError(err), 'error');
    } finally {
      setRunning(false);
    }
  };

  const toggleRule = async (rule) => {
    try {
      await api.put(`/api/pricing/rules/${rule.id}`, { is_active: !rule.is_active });
      showToast(`${rule.name} ${rule.is_active ? 'disabled' : 'enabled'}`);
      load();
    } catch (err) {
      showToast(extractError(err), 'error');
    }
  };

  const decide = async (recId, action, customPrice = null) => {
    try {
      await api.post(`/api/pricing/recommendations/${recId}/decide`, {
        action,
        ...(customPrice !== null ? { override_price: Number(customPrice) } : {}),
      });
      showToast(`Recommendation ${action}d`);
      setOverrideTarget(null);
      load();
    } catch (err) {
      showToast(extractError(err), 'error');
    }
  };

  const totalImpact = recs.reduce((acc, r) => acc + (r.estimated_impact || 0), 0);

  if (loading) return <LoadingSpinner label="Loading revenue engine..." />;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-l-4 border-l-blue-700">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold text-slate-900">Dynamic Pricing & Demand Forecasting</h2>
            <span className="badge bg-blue-50 text-blue-700 border border-blue-200">Rule-Based & Statistical</span>
          </div>
          <p className="text-xs text-slate-500 mt-1 flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 shrink-0 text-blue-600" />
            Uses configurable business rules (occupancy, weekend, season, lead time) and 3-month moving averages — not a trained ML model.
          </p>
        </div>
        {isAdmin && (
          <button onClick={regenerate} disabled={running} className="btn-primary shrink-0">
            <RefreshCw className={`w-4 h-4 ${running ? 'animate-spin' : ''}`} />
            {running ? 'Calculating...' : 'Run Pricing Engine'}
          </button>
        )}
      </div>

      {/* Pricing Rules Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
        {rules.map((rule) => (
          <div key={rule.id} className={`card p-4 flex flex-col justify-between ${!rule.is_active ? 'opacity-60' : ''}`}>
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className={`text-sm font-bold ${rule.adjustment_pct >= 0 ? 'text-teal-700' : 'text-rose-600'}`}>
                  {rule.adjustment_pct >= 0 ? '+' : ''}{rule.adjustment_pct}%
                </span>
                {isAdmin && (
                  <button
                    onClick={() => toggleRule(rule)}
                    className={`w-9 h-5 rounded-full transition relative ${rule.is_active ? 'bg-teal-600' : 'bg-slate-300'}`}
                    title={rule.is_active ? 'Disable rule' : 'Enable rule'}
                  >
                    <span className={`absolute top-0.5 w-4 h-4 bg-white rounded-full transition ${rule.is_active ? 'left-4' : 'left-0.5'}`} />
                  </button>
                )}
              </div>
              <h4 className="text-xs font-semibold text-slate-900 mt-2">{rule.name}</h4>
              <p className="text-[11px] text-slate-500 mt-1 leading-snug">{rule.description}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Moving Average Forecast Chart */}
      {forecast && (
        <div className="card p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                <TrendingUp className="w-4 h-4 text-teal-600" /> Statistical Demand Forecast (Actual + 3-Month Moving Average)
              </h3>
              <p className="text-xs text-slate-500">{forecast.method}</p>
            </div>
            <div className="text-right text-xs">
              <span className="text-slate-500">Est. Revenue Impact ({statusFilter || 'All'}): </span>
              <span className={`font-bold ${totalImpact >= 0 ? 'text-teal-700' : 'text-rose-600'}`}>
                {totalImpact >= 0 ? '+' : ''}{formatCurrency(totalImpact)}/mo
              </span>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={forecast.series}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} stroke="#64748b" />
                <YAxis yAxisId="left" tick={{ fontSize: 11 }} stroke="#64748b" tickFormatter={(v) => `$${v}`} />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} stroke="#0d9488" allowDecimals={false} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar yAxisId="left" dataKey="revenue" name="Revenue ($)" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
                <Line yAxisId="right" type="monotone" dataKey="bookings" name="Bookings" stroke="#0d9488" strokeWidth={2.5} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Recommendations Table */}
      <div className="card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-slate-900">Room Pricing Recommendations</h3>
          <div className="flex gap-1.5 flex-wrap">
            {['Pending', 'Approved', 'Overridden', 'Rejected', ''].map((st) => (
              <button
                key={st || 'all'}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1 rounded-md text-xs font-medium border transition ${
                  statusFilter === st ? 'bg-blue-700 text-white border-blue-700' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {st || 'All'}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3 text-left">Room</th>
                <th className="px-4 py-3 text-right">Current</th>
                <th className="px-4 py-3 text-right">Recommended</th>
                <th className="px-4 py-3 text-right">Change</th>
                <th className="px-4 py-3 text-right">Est. Impact</th>
                <th className="px-4 py-3 text-left">Rule Explanation</th>
                <th className="px-4 py-3 text-left">Status</th>
                {isAdmin && <th className="px-4 py-3 text-right">Decision</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-xs text-slate-500">
                    No recommendations in this status. Click "Run Pricing Engine" to calculate fresh rates.
                  </td>
                </tr>
              ) : (
                recs.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">#{r.room_number} ({r.room_type})</p>
                      <p className="text-[11px] text-slate-500">{r.property_name} • Limits {formatCurrency(r.min_price)}–{formatCurrency(r.max_price)}</p>
                    </td>
                    <td className="px-4 py-3 text-right text-slate-600">{formatCurrency(r.current_price)}</td>
                    <td className="px-4 py-3 text-right font-bold text-blue-700">
                      {formatCurrency(r.override_price || r.recommended_price)}
                    </td>
                    <td className={`px-4 py-3 text-right text-xs font-semibold ${r.change_pct >= 0 ? 'text-teal-700' : 'text-rose-600'}`}>
                      {r.change_pct >= 0 ? '+' : ''}{r.change_pct}%
                    </td>
                    <td className="px-4 py-3 text-right text-xs font-medium text-slate-700">
                      {r.estimated_impact >= 0 ? '+' : ''}{formatCurrency(r.estimated_impact)}/mo
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 max-w-xs">{r.reason}</td>
                    <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                    {isAdmin && (
                      <td className="px-4 py-3 text-right">
                        {r.status === 'Pending' ? (
                          <div className="inline-flex gap-1">
                            <button onClick={() => decide(r.id, 'approve')} className="p-1.5 rounded bg-teal-50 text-teal-700 hover:bg-teal-100" title="Approve">
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => {
                                setOverrideTarget(r);
                                setOverridePrice(String(r.recommended_price));
                              }}
                              className="p-1.5 rounded bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                              title="Manual Override"
                            >
                              <SlidersHorizontal className="w-3.5 h-3.5" />
                            </button>
                            <button onClick={() => decide(r.id, 'reject')} className="p-1.5 rounded bg-rose-50 text-rose-600 hover:bg-rose-100" title="Reject">
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400">Logged</span>
                        )}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Override Modal */}
      <Modal open={!!overrideTarget} onClose={() => setOverrideTarget(null)} title="Manual Price Override" size="sm">
        {overrideTarget && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              decide(overrideTarget.id, 'override', overridePrice);
            }}
            className="space-y-4"
          >
            <p className="text-xs text-slate-600">
              Override rate for <strong>{overrideTarget.property_name} Room #{overrideTarget.room_number}</strong>.
              Allowed range: <strong>{formatCurrency(overrideTarget.min_price)} – {formatCurrency(overrideTarget.max_price)}</strong>.
            </p>
            <div>
              <label className="label-text">New Room Rate ($/night)</label>
              <input
                type="number"
                required
                min={overrideTarget.min_price}
                max={overrideTarget.max_price}
                className="input-field"
                value={overridePrice}
                onChange={(e) => setOverridePrice(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-secondary" onClick={() => setOverrideTarget(null)}>Cancel</button>
              <button type="submit" className="btn-primary">Apply Override</button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
