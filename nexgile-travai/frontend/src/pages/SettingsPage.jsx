import React, { useEffect, useState } from 'react';
import { Shield, Server, Sparkles, History } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function SettingsPage() {
  const { user } = useAuth();
  const [health, setHealth] = useState(null);
  const [users, setUsers] = useState([]);
  const [logs, setLogs] = useState([]);

  useEffect(() => {
    api.get('/health').then((r) => setHealth(r.data)).catch(() => {});
    if (user?.role === 'admin') {
      api.get('/api/users').then((r) => setUsers(r.data)).catch(() => {});
    }
    if (user?.role === 'admin' || user?.role === 'staff') {
      api.get('/api/audit-logs?limit=25').then((r) => setLogs(r.data)).catch(() => {});
    }
  }, [user]);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C5A46D]">Workspace Configuration</p>
        <h1 className="font-serif text-3xl sm:text-4xl font-normal text-[#142D26] mt-1">Settings &amp; Governance</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="luxury-card p-6 space-y-4">
          <div className="flex items-center gap-2 font-serif text-xl text-[#142D26]">
            <Shield className="w-4 h-4 text-[#C5A46D]" /> Account Profile
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="luxury-surface p-3.5"><span className="text-[#747D75] block text-[10px] uppercase tracking-[0.12em]">Name</span><strong className="text-sm text-[#142D26] mt-0.5 block">{user?.full_name}</strong></div>
            <div className="luxury-surface p-3.5"><span className="text-[#747D75] block text-[10px] uppercase tracking-[0.12em]">Role</span><strong className="text-sm uppercase text-[#7D6133] mt-0.5 block">{user?.role}</strong></div>
            <div className="luxury-surface p-3.5 col-span-2"><span className="text-[#747D75] block text-[10px] uppercase tracking-[0.12em]">Email</span><strong className="text-sm text-[#142D26] mt-0.5 block">{user?.email}</strong></div>
          </div>
        </div>

        <div className="rounded-[12px] bg-[#142D26] text-[#F8F5EE] border border-[#1F4238] p-6 space-y-4">
          <div className="flex items-center gap-2 font-serif text-xl">
            <Server className="w-4 h-4 text-[#C5A46D]" /> Platform Status
          </div>
          <div className="space-y-2.5 text-xs">
            <div className="flex justify-between p-3.5 rounded-lg bg-white/5 border border-white/10">
              <span className="text-[#A4B3A5]">API Health</span>
              <span className="font-semibold text-[#F8F5EE] capitalize">{health?.status || 'checking...'}</span>
            </div>
            <div className="flex justify-between p-3.5 rounded-lg bg-white/5 border border-white/10">
              <span className="text-[#A4B3A5]">AI Concierge Engine</span>
              <span className="font-semibold text-[#C5A46D] flex items-center gap-1"><Sparkles className="w-3.5 h-3.5" /> {health?.ai_mode || '—'}</span>
            </div>
            <p className="text-[11px] text-[#A4B3A5] pt-1 leading-relaxed">
              API credentials reside exclusively inside <code>backend/.env</code> and are never transmitted to the browser.
            </p>
          </div>
        </div>
      </div>

      {user?.role === 'admin' && users.length > 0 && (
        <div className="luxury-card overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E7E3DA] font-serif text-xl text-[#142D26]">Access Directory (RBAC)</div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F2EDE2]/70 text-[10px] uppercase tracking-[0.14em] text-[#747D75]">
                <tr>
                  <th className="px-5 py-3 text-left">Name</th>
                  <th className="px-5 py-3 text-left">Email</th>
                  <th className="px-5 py-3 text-left">Role</th>
                  <th className="px-5 py-3 text-left">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E3DA]">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-[#F2EDE2]/35">
                    <td className="px-5 py-3.5 font-medium text-[#202822]">{u.full_name}</td>
                    <td className="px-5 py-3.5 text-xs text-[#747D75]">{u.email}</td>
                    <td className="px-5 py-3.5"><span className="luxury-badge bg-[#F5EFE2] text-[#7D6133] border border-[#C5A46D]/40 uppercase">{u.role}</span></td>
                    <td className="px-5 py-3.5 text-xs text-[#142D26] font-medium">{u.is_active ? 'Active' : 'Disabled'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {(user?.role === 'admin' || user?.role === 'staff') && logs.length > 0 && (
        <div className="luxury-card overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E7E3DA] font-serif text-xl text-[#142D26] flex items-center gap-2">
            <History className="w-4 h-4 text-[#C5A46D]" /> Audit Trail
          </div>
          <div className="overflow-x-auto max-h-80">
            <table className="w-full text-xs">
              <thead className="bg-[#F2EDE2]/70 text-[10px] uppercase tracking-[0.14em] text-[#747D75] sticky top-0">
                <tr>
                  <th className="px-5 py-3 text-left">Action</th>
                  <th className="px-5 py-3 text-left">Actor</th>
                  <th className="px-5 py-3 text-left">Entity</th>
                  <th className="px-5 py-3 text-left">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E3DA]">
                {logs.map((l) => (
                  <tr key={l.id} className="hover:bg-[#F2EDE2]/35">
                    <td className="px-5 py-2.5 font-mono font-semibold text-[#142D26]">{l.action}</td>
                    <td className="px-5 py-2.5 text-[#747D75]">{l.user_email}</td>
                    <td className="px-5 py-2.5 text-[#747D75]">{l.entity_type} #{l.entity_id}</td>
                    <td className="px-5 py-2.5 text-[#202822]">{l.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
