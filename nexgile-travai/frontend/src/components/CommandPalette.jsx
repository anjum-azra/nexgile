import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  LayoutDashboard,
  Building2,
  BedDouble,
  CalendarCheck2,
  TrendingUp,
  Compass,
  Sparkles,
  Users,
  BarChart3,
  Settings,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const COMMANDS = [
  { label: 'Overview Command Center', group: 'Navigate', to: '/', icon: LayoutDashboard, roles: ['admin', 'staff', 'guest'] },
  { label: 'Property Collection', group: 'Navigate', to: '/properties', icon: Building2, roles: ['admin', 'staff'] },
  { label: 'Room Management & Housekeeping', group: 'Navigate', to: '/rooms', icon: BedDouble, roles: ['admin', 'staff'] },
  { label: 'Reservations & Booking Engine', group: 'Navigate', to: '/reservations', icon: CalendarCheck2, roles: ['admin', 'staff', 'guest'] },
  { label: 'Revenue Intelligence & Pricing Simulator', group: 'Navigate', to: '/revenue', icon: TrendingUp, roles: ['admin', 'staff'] },
  { label: 'Travel Marketplace', group: 'Discovery', to: '/marketplace', icon: Compass, roles: ['admin', 'staff', 'guest'] },
  { label: 'AI Concierge & Itinerary Atelier', group: 'Discovery', to: '/concierge', icon: Sparkles, roles: ['admin', 'staff', 'guest'] },
  { label: 'Guest Profiles & Service Requests', group: 'Operations', to: '/guests', icon: Users, roles: ['admin', 'staff'] },
  { label: 'Analytics & Reports', group: 'Intelligence', to: '/analytics', icon: BarChart3, roles: ['admin', 'staff'] },
  { label: 'Settings & Audit Logs', group: 'System', to: '/settings', icon: Settings, roles: ['admin', 'staff', 'guest'] },
];

export default function CommandPalette({ open, onClose }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (open) setQuery('');
  }, [open]);

  const filtered = useMemo(() => {
    const role = user?.role || 'guest';
    const q = query.trim().toLowerCase();
    return COMMANDS.filter(
      (c) => c.roles.includes(role) && (!q || c.label.toLowerCase().includes(q) || c.group.toLowerCase().includes(q))
    );
  }, [query, user]);

  if (!open) return null;

  const go = (to) => {
    onClose();
    navigate(to);
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center pt-[12vh] px-4 bg-[#151917]/55 backdrop-blur-[2px]" onClick={onClose}>
      <div
        className="w-full max-w-lg bg-[#FCFBF8] border border-[#E7E3DA] rounded-[12px] shadow-elevated overflow-hidden page-enter"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[#E7E3DA]">
          <Search className="w-4 h-4 text-[#747D75]" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              if (e.key === 'Enter' && filtered[0]) go(filtered[0].to);
            }}
            placeholder="Search pages, workflows, or AI concierge..."
            className="flex-1 bg-transparent text-sm text-[#202822] placeholder:text-[#747D75] focus:outline-none"
          />
          <kbd className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#EFEBE2] text-[#747D75] border border-[#D6D0C4]">ESC</kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#747D75]">No matching destinations.</p>
          ) : (
            filtered.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.to}
                  onClick={() => go(item.to)}
                  className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-left text-sm text-[#202822] hover:bg-[#F2EDE2] transition-colors group"
                >
                  <span className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-md bg-[#F2EDE2] group-hover:bg-[#142D26] group-hover:text-[#F8F5EE] text-[#142D26] flex items-center justify-center transition-colors">
                      <Icon className="w-3.5 h-3.5" />
                    </span>
                    <span>
                      <span className="block font-medium text-xs sm:text-sm">{item.label}</span>
                      <span className="block text-[10px] uppercase tracking-[0.1em] text-[#747D75]">{item.group}</span>
                    </span>
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#A4B3A5] group-hover:text-[#142D26] transition-transform group-hover:translate-x-0.5" />
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
