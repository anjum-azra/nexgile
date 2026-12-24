import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ArrowRight, Loader2, ShieldCheck, UserCheck, Compass } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractError } from '../services/api';
import { EditorialImage } from '../components/UI';
import { LOCAL_IMAGES } from '../lib/images';

const DEMO_ACCOUNTS = [
  { role: 'Director', label: 'Administrator', email: 'admin@nexgile-travai.com', pass: 'Admin@123', icon: ShieldCheck },
  { role: 'Staff', label: 'Hotel Staff', email: 'staff@nexgile-travai.com', pass: 'Staff@123', icon: UserCheck },
  { role: 'Guest', label: 'Traveler', email: 'guest@nexgile-travai.com', pass: 'Guest@123', icon: Compass },
];

export default function LoginPage() {
  const { login, register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login');
  const [showPass, setShowPass] = useState(false);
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
        showToast(`Welcome to TravAI, ${user.full_name}`);
      }
      navigate('/');
    } catch (err) {
      showToast(extractError(err, 'Unable to sign in'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const quickAccess = async (acc) => {
    setMode('login');
    setForm((f) => ({ ...f, email: acc.email, password: acc.pass }));
    setSubmitting(true);
    try {
      const user = await login(acc.email, acc.pass);
      showToast(`Signed in as ${user.full_name} (${acc.label})`);
      navigate('/');
    } catch (err) {
      showToast(extractError(err, 'Demo sign-in failed'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-[#F8F5EE]">
      {/* Left Cinematic Resort Photograph */}
      <div className="hidden lg:flex lg:w-[54%] relative overflow-hidden bg-[#142D26]">
        <EditorialImage
          src={LOCAL_IMAGES.loginCourtyard}
          alt="Luxury heritage courtyard at twilight"
          className="absolute inset-0 w-full h-full"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#151917]/90 via-[#142D26]/35 to-[#151917]/30" />

        <div className="relative z-10 flex flex-col justify-between p-14 w-full text-[#F8F5EE]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full border border-[#C5A46D]/80 bg-[#142D26]/70 backdrop-blur-sm flex items-center justify-center">
              <span className="font-serif text-lg text-[#C5A46D]">T</span>
            </div>
            <div>
              <p className="font-serif text-2xl tracking-[0.06em] leading-none">
                Trav<span className="text-[#C5A46D]">AI</span>
              </p>
              <p className="text-[9px] uppercase tracking-[0.26em] text-[#DAE2DA]/80 mt-1">by Nexgile</p>
            </div>
          </div>

          <div className="max-w-lg">
            <div className="w-10 h-[1px] bg-[#C5A46D] mb-6" />
            <h1 className="font-serif text-5xl font-normal leading-[1.12] tracking-tight text-[#F8F5EE]">
              Quiet precision for extraordinary stays.
            </h1>
            <p className="mt-5 text-sm text-[#DAE2DA]/90 leading-relaxed max-w-md">
              A unified hospitality sanctuary uniting multi-property operations, revenue intelligence,
              curated reservations, and a live Gemini-powered travel concierge.
            </p>
            <div className="mt-10 flex items-center gap-8 text-[11px] uppercase tracking-[0.18em] text-[#C5A46D]">
              <span>5 Sanctuaries</span>
              <span className="w-1 h-1 rounded-full bg-[#C5A46D]/60" />
              <span>Live Revenue Engine</span>
              <span className="w-1 h-1 rounded-full bg-[#C5A46D]/60" />
              <span>Gemini Concierge</span>
            </div>
          </div>
        </div>
      </div>

      {/* Right Minimal Editorial Authentication */}
      <div className="flex-1 flex flex-col justify-center px-7 sm:px-14 lg:px-20 py-12 bg-[#F8F5EE]">
        <div className="w-full max-w-[390px] mx-auto">
          {/* Mobile Brand */}
          <div className="lg:hidden flex items-center gap-2.5 mb-10">
            <div className="w-8 h-8 rounded-full border border-[#C5A46D] bg-[#142D26] flex items-center justify-center">
              <span className="font-serif text-sm text-[#C5A46D]">T</span>
            </div>
            <p className="font-serif text-2xl text-[#142D26]">Trav<span className="text-[#C5A46D]">AI</span></p>
          </div>

          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C5A46D]">
            {mode === 'login' ? 'Private Access' : 'Guest Registration'}
          </p>
          <h2 className="font-serif text-3xl sm:text-4xl font-normal text-[#142D26] mt-2 tracking-tight">
            {mode === 'login' ? 'Welcome back' : 'Create your account'}
          </h2>
          <p className="text-sm text-[#747D75] mt-2">
            {mode === 'login'
              ? 'Sign in to manage your properties, reservations, and itineraries.'
              : 'Begin exploring curated stays and bespoke AI travel planning.'}
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            {mode === 'register' && (
              <div className="grid grid-cols-1 gap-4">
                <div>
                  <label className="luxury-label">Full Name</label>
                  <input
                    required
                    className="luxury-input"
                    placeholder="Ananya Sharma"
                    value={form.full_name}
                    onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  />
                </div>
                <div>
                  <label className="luxury-label">Phone</label>
                  <input
                    className="luxury-input"
                    placeholder="+91 98100 00000"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  />
                </div>
              </div>
            )}

            <div>
              <label className="luxury-label">Email Address</label>
              <input
                type="email"
                required
                className="luxury-input"
                placeholder="name@nexgile-travai.com"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>

            <div>
              <label className="luxury-label">Password</label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  minLength={6}
                  className="luxury-input pr-11"
                  placeholder="Enter your password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                />
                <button
                  type="button"
                  onClick={() => setShowPass((s) => !s)}
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#747D75] hover:text-[#142D26] transition-colors"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={submitting} className="group luxury-btn-primary w-full py-3 mt-2">
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <span>{mode === 'login' ? 'Enter TravAI' : 'Create Guest Account'}</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </>
              )}
            </button>
          </form>

          <div className="mt-5 text-center">
            <button
              type="button"
              onClick={() => setMode(mode === 'login' ? 'register' : 'login')}
              className="text-xs text-[#747D75] hover:text-[#142D26] transition-colors underline underline-offset-4 decoration-[#D6D0C4]"
            >
              {mode === 'login' ? 'New traveler? Create a guest account' : 'Already registered? Sign in instead'}
            </button>
          </div>

          {/* Refined Demo Access */}
          <div className="mt-10 pt-6 border-t border-[#E7E3DA]">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#747D75] mb-3">
              Instant Demo Environments
            </p>
            <div className="grid grid-cols-3 gap-2">
              {DEMO_ACCOUNTS.map((acc) => {
                const Icon = acc.icon;
                return (
                  <button
                    key={acc.email}
                    type="button"
                    disabled={submitting}
                    onClick={() => quickAccess(acc)}
                    className="flex flex-col items-center gap-1.5 py-3 px-2 rounded-lg border border-[#E7E3DA] bg-[#FCFBF8] hover:border-[#C5A46D] hover:bg-[#F5EFE2]/60 transition-all duration-150 text-[#202822]"
                  >
                    <Icon className="w-4 h-4 text-[#142D26]" />
                    <span className="text-[11px] font-semibold">{acc.role}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-3 text-[11px] text-[#747D75] text-center">
              Seeded SQLite workspace • JWT secured RBAC
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
