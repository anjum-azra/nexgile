import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plane, ShieldCheck, UserCheck, Compass, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractError } from '../services/api';

const DEMO_ACCOUNTS = [
  { role: 'Administrator', email: 'admin@nexgile-travai.com', pass: 'Admin@123', icon: ShieldCheck, color: 'text-blue-700 bg-blue-50 border-blue-200' },
  { role: 'Hotel Staff', email: 'staff@nexgile-travai.com', pass: 'Staff@123', icon: UserCheck, color: 'text-teal-700 bg-teal-50 border-teal-200' },
  { role: 'Guest / Traveler', email: 'guest@nexgile-travai.com', pass: 'Guest@123', icon: Compass, color: 'text-indigo-700 bg-indigo-50 border-indigo-200' },
];

export default function LoginPage() {
  const { login, register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login');
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ email: '', password: '', full_name: '', phone: '' });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (mode === 'login') {
        const user = await login(form.email, form.password);
        showToast(`Welcome back, ${user.full_name}`);
      } else {
        const user = await register({
          email: form.email,
          password: form.password,
          full_name: form.full_name,
          phone: form.phone,
          role: 'guest',
        });
        showToast(`Account created for ${user.full_name}`);
      }
      navigate('/');
    } catch (err) {
      showToast(extractError(err, 'Authentication failed'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const quickFill = async (acc) => {
    setMode('login');
    setForm((f) => ({ ...f, email: acc.email, password: acc.pass }));
    setSubmitting(true);
    try {
      const user = await login(acc.email, acc.pass);
      showToast(`Signed in as ${user.full_name} (${acc.role})`);
      navigate('/');
    } catch (err) {
      showToast(extractError(err, 'Demo login failed'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Left Enterprise Brand Panel */}
      <div className="hidden lg:flex lg:w-5/12 bg-navy-900 text-white p-12 flex-col justify-between">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-600 flex items-center justify-center">
              <Plane className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">Nexgile-TravAI</h1>
              <p className="text-xs text-teal-400 uppercase tracking-wider font-medium">Enterprise Hospitality Platform</p>
            </div>
          </div>

          <h2 className="mt-14 text-3xl font-bold leading-tight">
            Unified Property, Reservation & AI Travel Operations.
          </h2>
          <p className="mt-4 text-slate-300 text-sm leading-relaxed max-w-md">
            Operate multi-property hospitality portfolios with real-time SQLite occupancy metrics,
            date-validated reservations, rule-based dynamic pricing, and a Gemini-powered AI concierge.
          </p>

          <div className="mt-10 grid grid-cols-2 gap-4 text-xs">
            <div className="rounded-lg border border-white/10 bg-white/5 p-4">
              <p className="text-teal-400 font-semibold">Live Inventory</p>
              <p className="text-slate-300 mt-1">5 Properties & 30 Rooms pre-seeded with real availability checks.</p>
            </div>
            <div className="rounded-lg border border-white/10 bg-white/5 p-4">
              <p className="text-blue-400 font-semibold">Revenue Engine</p>
              <p className="text-slate-300 mt-1">Rule-based pricing recommendations & moving-average forecasting.</p>
            </div>
            <div className="rounded-lg border border-white/10 bg-white/5 p-4">
              <p className="text-teal-400 font-semibold">AI Concierge</p>
              <p className="text-slate-300 mt-1">Gemini API integration with safe rule-based demo fallback.</p>
            </div>
            <div className="rounded-lg border border-white/10 bg-white/5 p-4">
              <p className="text-blue-400 font-semibold">RBAC Security</p>
              <p className="text-slate-300 mt-1">JWT auth with backend-enforced Admin, Staff & Guest permissions.</p>
            </div>
          </div>
        </div>
        <p className="text-xs text-slate-500">Nexgile-TravAI Enterprise MVP • Local SQLite Demo Environment</p>
      </div>

      {/* Right Auth Form Panel */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-2.5 mb-8">
            <div className="w-9 h-9 rounded-lg bg-teal-600 flex items-center justify-center">
              <Plane className="w-4 h-4 text-white" />
            </div>
            <span className="text-lg font-bold text-slate-900">Nexgile-TravAI</span>
          </div>

          <div className="card p-7">
            <div className="flex rounded-lg bg-slate-100 p-1 mb-6">
              <button
                type="button"
                onClick={() => setMode('login')}
                className={`flex-1 py-1.5 text-sm font-medium rounded-md transition ${
                  mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => setMode('register')}
                className={`flex-1 py-1.5 text-sm font-medium rounded-md transition ${
                  mode === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                }`}
              >
                Create Account
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <>
                  <div>
                    <label className="label-text">Full Name</label>
                    <input
                      type="text"
                      required
                      className="input-field"
                      placeholder="Alex Johnson"
                      value={form.full_name}
                      onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="label-text">Phone Number</label>
                    <input
                      type="text"
                      className="input-field"
                      placeholder="+1-555-0199"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    />
                  </div>
                </>
              )}

              <div>
                <label className="label-text">Email Address</label>
                <input
                  type="email"
                  required
                  className="input-field"
                  placeholder="name@company.com"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>

              <div>
                <label className="label-text">Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  className="input-field"
                  placeholder="••••••••"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                />
              </div>

              <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                {mode === 'login' ? 'Sign In to Portal' : 'Register as Traveler'}
              </button>
            </form>

            {/* Quick Demo Sign-in */}
            <div className="mt-6 pt-5 border-t border-slate-100">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-3">
                One-Click Seeded Demo Accounts
              </p>
              <div className="space-y-2">
                {DEMO_ACCOUNTS.map((acc) => {
                  const Icon = acc.icon;
                  return (
                    <button
                      key={acc.email}
                      type="button"
                      disabled={submitting}
                      onClick={() => quickFill(acc)}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-lg border text-left text-xs transition hover:shadow-sm ${acc.color}`}
                    >
                      <span className="flex items-center gap-2 font-semibold">
                        <Icon className="w-4 h-4" />
                        {acc.role}
                      </span>
                      <span className="font-mono text-[11px] opacity-80">{acc.email}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
