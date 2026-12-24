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
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card p-6 space-y-4">
          <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm">
            <Shield className="w-4 h-4 text-blue-700" /> Account & Role Profile
          </div>
          <div className="grid grid-cols-2 gap-4 text-xs">
            <div className="p-3 bg-slate-50 rounded-lg"><span className="text-slate-500 block">Full Name</span><strong className="text-sm">{user?.full_name}</strong></div>
            <div className="p-3 bg-slate-50 rounded-lg"><span className="text-slate-500 block">Role</span><strong className="text-sm uppercase text-blue-700">{user?.role}</strong></div>
            <div className="p-3 bg-slate-50 rounded-lg col-span-2"><span className="text-slate-500 block">Email</span><strong className="text-sm">{user?.email}</strong></div>
          </div>
        </div>

        <div className="card p-6 space-y-4">
          <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm">
            <Server className="w-4 h-4 text-teal-600" /> System & AI Configuration
          </div>
          <div className="space-y-2.5 text-xs">
            <div className="flex justify-between p-3 bg-slate-50 rounded-lg">
              <span className="text-slate-500">Backend API Status</span>
              <span className="font-semibold text-teal-700">{health?.status || 'connecting...'}</span>
            </div>
            <div className="flex justify-between p-3 bg-slate-50 rounded-lg">
              <span className="text-slate-500">AI Concierge Mode</span>
              <span className="font-semibold text-blue-700 flex items-center gap-1"><Sparkles className="w-3.5 h-3.5" /> {health?.ai_mode || '—'}</span>
            </div>
            <p className="text-[11px] text-slate-500 pt-1">
              To enable live Gemini responses, add <code>GEMINI_API_KEY</code> and <code>GEMINI_MODEL</code> to <code>backend/.env</code> and restart FastAPI. API keys are never exposed to the browser.
            </p>
          </div>
        </div>
      </div>

      {user?.role === 'admin' && users.length > 0 && (
        <div className="card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 font-semibold text-sm text-slate-900">Registered Users (RBAC)</div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3 text-left">Name</th>
                  <th className="px-5 py-3 text-left">Email</th>
                  <th className="px-5 py-3 text-left">Role</th>
                  <th className="px-5 py-3 text-left">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-5 py-3 font-medium">{u.full_name}</td>
                    <td className="px-5 py-3 text-xs text-slate-600">{u.email}</td>
                    <td className="px-5 py-3"><span className="badge bg-blue-50 text-blue-700 uppercase">{u.role}</span></td>
                    <td className="px-5 py-3 text-xs">{u.is_active ? 'Active' : 'Disabled'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {(user?.role === 'admin' || user?.role === 'staff') && logs.length > 0 && (
        <div className="card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 font-semibold text-sm text-slate-900 flex items-center gap-2">
            <History className="w-4 h-4 text-slate-500" /> Recent Audit Logs
          </div>
          <div className="overflow-x-auto max-h-80">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 uppercase text-slate-500 sticky top-0">
                <tr>
                  <th className="px-4 py-2.5 text-left">Action</th>
                  <th className="px-4 py-2.5 text-left">Actor</th>
                  <th className="px-4 py-2.5 text-left">Entity</th>
                  <th className="px-4 py-2.5 text-left">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="px-4 py-2.5 font-mono font-semibold text-slate-800">{l.action}</td>
                    <td className="px-4 py-2.5 text-slate-600">{l.user_email}</td>
                    <td className="px-4 py-2.5 text-slate-500">{l.entity_type} #{l.entity_id}</td>
                    <td className="px-4 py-2.5 text-slate-600">{l.details}</td>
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
