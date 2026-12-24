import React, { useEffect, useMemo, useState } from 'react';
import { RefreshCw, Check, X, SlidersHorizontal, Info, TrendingUp, Sparkles } from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import api, { extractError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  LoadingSpinner,
  LuxuryChartTooltip,
  SegmentedControl,
  SlideDrawer,
  StatusBadge,
  formatCurrency,
} from '../components/UI';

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

  // Interactive Rule-Based Pricing Simulator
  const [sim, setSim] = useState({
    baseRate: 240,
    occupancy: 78,
    leadDays: 3,
    weekend: true,
    peakSeason: false,
  });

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
      showToast(extractError(err, 'Failed to load revenue studio'), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [statusFilter]);

  const simResult = useMemo(() => {
    let mult = 1.0;
    const factors = [];
    if (sim.occupancy >= 80) {
      mult += 0.2;
      factors.push({ label: 'High Occupancy (≥80%)', pct: '+20%' });
    } else if (sim.occupancy <= 30) {
      mult -= 0.1;
      factors.push({ label: 'Low Occupancy (≤30%)', pct: '−10%' });
    }
    if (sim.weekend) {
      mult += 0.15;
      factors.push({ label: 'Weekend Demand', pct: '+15%' });
    }
    if (sim.peakSeason) {
      mult += 0.25;
      factors.push({ label: 'Peak Season', pct: '+25%' });
    }
    if (sim.leadDays <= 3) {
      mult += 0.08;
      factors.push({ label: 'Short Lead Time (≤3d)', pct: '+8%' });
    }
    const minLimit = Math.round(sim.baseRate * 0.75);
    const maxLimit = Math.round(sim.baseRate * 1.55);
    const raw = Math.round(sim.baseRate * mult);
    const finalRate = Math.max(minLimit, Math.min(maxLimit, raw));
    const deltaPct = Math.round(((finalRate - sim.baseRate) / sim.baseRate) * 100);
    const estMonthlyNights = Math.max(8, Math.round((sim.occupancy / 100) * 30));
    const estMonthlyDelta = (finalRate - sim.baseRate) * estMonthlyNights;
    return { finalRate, minLimit, maxLimit, deltaPct, estMonthlyDelta, estMonthlyNights, factors };
  }, [sim]);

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
      showToast(`${rule.name} ${rule.is_active ? 'paused' : 'activated'}`);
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

  if (loading) return <LoadingSpinner label="Loading revenue intelligence..." />;

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C5A46D]">Revenue Intelligence</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-normal text-[#142D26] mt-1">Dynamic Pricing Studio</h1>
          <p className="text-xs text-[#747D75] mt-1.5 flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 text-[#C5A46D] shrink-0" />
            Rule-based yield engine &amp; 3-month moving average forecast (statistical estimates, not a trained ML model).
          </p>
        </div>
        {isAdmin && (
          <button onClick={regenerate} disabled={running} className="luxury-btn-primary text-xs py-2.5 px-5 shrink-0">
            <RefreshCw className={`w-3.5 h-3.5 ${running ? 'animate-spin' : ''}`} />
            {running ? 'Recalculating...' : 'Run Pricing Engine'}
          </button>
        )}
      </div>

      {/* Signature Interactive Pricing Simulator */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="luxury-card p-6 lg:col-span-7 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-serif text-xl text-[#202822]">Interactive Rate Simulator</h3>
              <p className="text-xs text-[#747D75]">Explore how demand, season &amp; booking window shift optimal pricing</p>
            </div>
            <span className="luxury-badge bg-[#F5EFE2] text-[#7D6133] border border-[#C5A46D]/40">Estimated</span>
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-xs mb-2">
                <span className="font-medium text-[#202822]">Base Nightly Rate</span>
                <span className="font-semibold tabular-nums text-[#142D26]">{formatCurrency(sim.baseRate)}</span>
              </div>
              <input type="range" min="100" max="600" step="10" value={sim.baseRate} onChange={(e) => setSim({ ...sim, baseRate: Number(e.target.value) })} className="luxury-slider" />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-2">
                <span className="font-medium text-[#202822]">Projected Property Occupancy</span>
                <span className="font-semibold tabular-nums text-[#142D26]">{sim.occupancy}%</span>
              </div>
              <input type="range" min="10" max="100" step="1" value={sim.occupancy} onChange={(e) => setSim({ ...sim, occupancy: Number(e.target.value) })} className="luxury-slider" />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-2">
                <span className="font-medium text-[#202822]">Booking Lead Time</span>
                <span className="font-semibold tabular-nums text-[#142D26]">{sim.leadDays} day(s) out</span>
              </div>
              <input type="range" min="0" max="30" step="1" value={sim.leadDays} onChange={(e) => setSim({ ...sim, leadDays: Number(e.target.value) })} className="luxury-slider" />
            </div>

            <div className="flex flex-wrap gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setSim({ ...sim, weekend: !sim.weekend })}
                className={`px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors ${
                  sim.weekend ? 'bg-[#142D26] text-[#F8F5EE] border-[#142D26]' : 'bg-[#F8F5EE] text-[#202822] border-[#C9C2B3] hover:border-[#142D26]'
                }`}
              >
                Weekend Demand (+15%)
              </button>
              <button
                type="button"
                onClick={() => setSim({ ...sim, peakSeason: !sim.peakSeason })}
                className={`px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors ${
                  sim.peakSeason ? 'bg-[#142D26] text-[#F8F5EE] border-[#142D26]' : 'bg-[#F8F5EE] text-[#202822] border-[#C9C2B3] hover:border-[#142D26]'
                }`}
              >
                Peak Season (+25%)
              </button>
            </div>
          </div>
        </div>

        {/* Simulator Result Card (Deep Forest Showcase) */}
        <div className="lg:col-span-5 rounded-[12px] bg-[#142D26] text-[#F8F5EE] border border-[#1F4238] p-6 sm:p-7 flex flex-col justify-between shadow-elevated">
          <div>
            <p className="text-[10px] uppercase tracking-[0.2em] text-[#C5A46D] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" /> Simulated Optimal Rate
            </p>
            <div className="mt-4 flex items-baseline gap-3">
              <span className="font-serif text-5xl font-normal tabular-nums">{formatCurrency(simResult.finalRate)}</span>
              <span className={`text-sm font-semibold tabular-nums ${simResult.deltaPct >= 0 ? 'text-[#C5A46D]' : 'text-[#D98272]'}`}>
                {simResult.deltaPct >= 0 ? '+' : ''}{simResult.deltaPct}% vs base
              </span>
            </div>
            <p className="text-xs text-[#A4B3A5] mt-1.5 tabular-nums">
              Guardrail range: {formatCurrency(simResult.minLimit)} – {formatCurrency(simResult.maxLimit)}
            </p>

            <div className="mt-5 pt-4 border-t border-white/10 space-y-2 text-xs">
              {simResult.factors.length === 0 ? (
                <p className="text-[#A4B3A5]">Neutral conditions — holding near base rate.</p>
              ) : (
                simResult.factors.map((f) => (
                  <div key={f.label} className="flex justify-between">
                    <span className="text-[#DAE2DA]">{f.label}</span>
                    <span className="font-semibold text-[#C5A46D] tabular-nums">{f.pct}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-white/10 flex items-end justify-between">
            <div>
              <p className="text-[10px] uppercase tracking-[0.14em] text-[#A4B3A5]">Est. Monthly Delta ({simResult.estMonthlyNights}n)</p>
              <p className={`text-2xl font-semibold tabular-nums mt-0.5 ${simResult.estMonthlyDelta >= 0 ? 'text-[#F8F5EE]' : 'text-[#D98272]'}`}>
                {simResult.estMonthlyDelta >= 0 ? '+' : ''}{formatCurrency(simResult.estMonthlyDelta)}
              </p>
            </div>
            <span className="text-[10px] uppercase tracking-[0.14em] text-[#A4B3A5]">Estimate Only</span>
          </div>
        </div>
      </section>

      {/* Active Business Rules Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        {rules.map((rule) => (
          <div key={rule.id} className={`luxury-card p-4 transition-opacity ${!rule.is_active ? 'opacity-55' : ''}`}>
            <div className="flex items-center justify-between">
              <span className={`font-serif text-xl font-medium tabular-nums ${rule.adjustment_pct >= 0 ? 'text-[#142D26]' : 'text-[#9E4D3E]'}`}>
                {rule.adjustment_pct >= 0 ? '+' : ''}{rule.adjustment_pct}%
              </span>
              {isAdmin && (
                <button
                  onClick={() => toggleRule(rule)}
                  className={`w-9 h-5 rounded-full transition relative ${rule.is_active ? 'bg-[#142D26]' : 'bg-[#D6D0C4]'}`}
                  title={rule.is_active ? 'Pause rule' : 'Activate rule'}
                >
                  <span className={`absolute top-0.5 w-4 h-4 rounded-full transition ${rule.is_active ? 'left-4 bg-[#C5A46D]' : 'left-0.5 bg-[#FCFBF8]'}`} />
                </button>
              )}
            </div>
            <h4 className="text-xs font-semibold text-[#202822] mt-2">{rule.name}</h4>
            <p className="text-[11px] text-[#747D75] mt-1 leading-snug">{rule.description}</p>
          </div>
        ))}
      </div>

      {/* Statistical Forecast Chart */}
      {forecast && (
        <div className="luxury-card p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
            <div>
              <h3 className="font-serif text-xl text-[#202822] flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#C5A46D]" /> Actual Revenue vs. 3-Month Statistical Forecast
              </h3>
              <p className="text-xs text-[#747D75] mt-0.5">{forecast.method}</p>
            </div>
            <div className="text-xs text-right">
              <span className="text-[#747D75]">Pending Est. Impact: </span>
              <span className={`font-semibold tabular-nums ${totalImpact >= 0 ? 'text-[#142D26]' : 'text-[#9E4D3E]'}`}>
                {totalImpact >= 0 ? '+' : ''}{formatCurrency(totalImpact)}/mo
              </span>
            </div>
          </div>
          <div className="h-[270px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={forecast.series}>
                <defs>
                  <linearGradient id="revForecastGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#C5A46D" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#C5A46D" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E7E3DA" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#747D75' }} axisLine={false} tickLine={false} />
                <YAxis yAxisId="left" tick={{ fontSize: 11, fill: '#747D75' }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: '#747D75' }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip content={<LuxuryChartTooltip />} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar yAxisId="left" dataKey="revenue" name="Revenue ($)" fill="#142D26" radius={[4, 4, 0, 0]} />
                <Area yAxisId="right" type="monotone" dataKey="bookings" name="Bookings" stroke="#C5A46D" strokeWidth={2.5} fill="url(#revForecastGrad)" />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Recommendations Table */}
      <div className="luxury-card overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E7E3DA] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="font-serif text-xl text-[#202822]">Rate Recommendations</h3>
          <SegmentedControl
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'Pending', label: 'Pending' },
              { value: 'Approved', label: 'Approved' },
              { value: 'Overridden', label: 'Overridden' },
              { value: 'Rejected', label: 'Rejected' },
              { value: '', label: 'All' },
            ]}
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#F2EDE2]/70 text-[10px] uppercase tracking-[0.14em] text-[#747D75]">
              <tr>
                <th className="px-5 py-3.5 text-left">Suite</th>
                <th className="px-5 py-3.5 text-right">Current</th>
                <th className="px-5 py-3.5 text-right">Recommended</th>
                <th className="px-5 py-3.5 text-right">Delta</th>
                <th className="px-5 py-3.5 text-left">Rationale</th>
                <th className="px-5 py-3.5 text-left">Status</th>
                {isAdmin && <th className="px-5 py-3.5 text-right">Decision</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E3DA]">
              {recs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-xs text-[#747D75]">
                    No recommendations in this status. Run the pricing engine to refresh rates.
                  </td>
                </tr>
              ) : (
                recs.map((r) => (
                  <tr key={r.id} className="hover:bg-[#F2EDE2]/35 transition-colors">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-[#202822]">Suite #{r.room_number} ({r.room_type})</p>
                      <p className="text-[11px] text-[#747D75] tabular-nums">{r.property_name} • Guardrail {formatCurrency(r.min_price)}–{formatCurrency(r.max_price)}</p>
                    </td>
                    <td className="px-5 py-3.5 text-right text-[#747D75] tabular-nums">{formatCurrency(r.current_price)}</td>
                    <td className="px-5 py-3.5 text-right font-semibold text-[#142D26] tabular-nums">
                      {formatCurrency(r.override_price || r.recommended_price)}
                    </td>
                    <td className={`px-5 py-3.5 text-right text-xs font-semibold tabular-nums ${r.change_pct >= 0 ? 'text-[#142D26]' : 'text-[#9E4D3E]'}`}>
                      {r.change_pct >= 0 ? '+' : ''}{r.change_pct}%
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[#747D75] max-w-xs">{r.reason}</td>
                    <td className="px-5 py-3.5"><StatusBadge status={r.status} /></td>
                    {isAdmin && (
                      <td className="px-5 py-3.5 text-right">
                        {r.status === 'Pending' ? (
                          <div className="inline-flex gap-1.5">
                            <button onClick={() => decide(r.id, 'approve')} className="luxury-icon-btn w-8 h-8 hover:border-[#142D26] hover:bg-[#142D26] hover:text-[#F8F5EE]" title="Approve">
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => {
                                setOverrideTarget(r);
                                setOverridePrice(String(r.recommended_price));
                              }}
                              className="luxury-icon-btn w-8 h-8"
                              title="Manual override"
                            >
                              <SlidersHorizontal className="w-3.5 h-3.5" />
                            </button>
                            <button onClick={() => decide(r.id, 'reject')} className="luxury-icon-btn w-8 h-8 hover:border-[#9E4D3E] hover:text-[#9E4D3E]" title="Reject">
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-[#747D75]">Recorded</span>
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

      {/* Manual Override Slide-Over Drawer */}
      <SlideDrawer
        open={!!overrideTarget}
        onClose={() => setOverrideTarget(null)}
        title="Manual Rate Override"
        subtitle={overrideTarget ? `${overrideTarget.property_name} • Suite #${overrideTarget.room_number}` : ''}
        width="max-w-md"
      >
        {overrideTarget && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              decide(overrideTarget.id, 'override', overridePrice);
            }}
            className="space-y-6"
          >
            <div className="luxury-surface p-4 grid grid-cols-2 gap-4 text-xs">
              <div><p className="text-[#747D75]">Current Active</p><p className="font-serif text-xl text-[#202822] mt-0.5 tabular-nums">{formatCurrency(overrideTarget.current_price)}</p></div>
              <div><p className="text-[#747D75]">Engine Suggested</p><p className="font-serif text-xl text-[#7D6133] mt-0.5 tabular-nums">{formatCurrency(overrideTarget.recommended_price)}</p></div>
            </div>
            <div>
              <label className="luxury-label">Override Rate ($/night)</label>
              <input
                type="number"
                required
                min={overrideTarget.min_price}
                max={overrideTarget.max_price}
                className="luxury-input text-lg font-semibold tabular-nums"
                value={overridePrice}
                onChange={(e) => setOverridePrice(e.target.value)}
              />
              <p className="text-[11px] text-[#747D75] mt-1.5 tabular-nums">
                Must stay within guardrail limits: {formatCurrency(overrideTarget.min_price)} – {formatCurrency(overrideTarget.max_price)}.
              </p>
            </div>
            <p className="text-xs text-[#747D75] leading-relaxed">
              <strong>Rule explanation:</strong> {overrideTarget.reason}
            </p>
            <div className="flex gap-2.5 pt-4 border-t border-[#E7E3DA]">
              <button type="button" className="luxury-btn-secondary flex-1" onClick={() => setOverrideTarget(null)}>Cancel</button>
              <button type="submit" className="luxury-btn-premium flex-1">Apply Override</button>
            </div>
          </form>
        )}
      </SlideDrawer>
    </div>
  );
}
