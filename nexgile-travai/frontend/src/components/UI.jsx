import React from 'react';
import { X, AlertTriangle, Loader2 } from 'lucide-react';

export function StatusBadge({ status }) {
  const styles = {
    Available: 'bg-teal-50 text-teal-700 border border-teal-200',
    Occupied: 'bg-blue-50 text-blue-700 border border-blue-200',
    Reserved: 'bg-indigo-50 text-indigo-700 border border-indigo-200',
    Cleaning: 'bg-amber-50 text-amber-700 border border-amber-200',
    Maintenance: 'bg-rose-50 text-rose-700 border border-rose-200',
    Pending: 'bg-amber-50 text-amber-700 border border-amber-200',
    Confirmed: 'bg-blue-50 text-blue-700 border border-blue-200',
    'Checked-in': 'bg-teal-50 text-teal-700 border border-teal-200',
    'Checked-out': 'bg-slate-100 text-slate-700 border border-slate-200',
    Cancelled: 'bg-rose-50 text-rose-700 border border-rose-200',
    Paid: 'bg-teal-50 text-teal-700 border border-teal-200',
    Refunded: 'bg-slate-100 text-slate-600 border border-slate-200',
    Open: 'bg-rose-50 text-rose-700 border border-rose-200',
    'In Progress': 'bg-amber-50 text-amber-700 border border-amber-200',
    Resolved: 'bg-teal-50 text-teal-700 border border-teal-200',
    Completed: 'bg-teal-50 text-teal-700 border border-teal-200',
    Approved: 'bg-teal-50 text-teal-700 border border-teal-200',
    Rejected: 'bg-rose-50 text-rose-700 border border-rose-200',
    Overridden: 'bg-indigo-50 text-indigo-700 border border-indigo-200',
    Positive: 'bg-teal-50 text-teal-700 border border-teal-200',
    Neutral: 'bg-slate-100 text-slate-700 border border-slate-200',
    Negative: 'bg-rose-50 text-rose-700 border border-rose-200',
    Low: 'bg-slate-100 text-slate-600',
    Medium: 'bg-blue-50 text-blue-700',
    High: 'bg-amber-50 text-amber-700',
    Urgent: 'bg-rose-100 text-rose-800',
  };
  return (
    <span className={`badge ${styles[status] || 'bg-slate-100 text-slate-700 border border-slate-200'}`}>
      {status}
    </span>
  );
}

export function KpiCard({ title, value, subtitle, icon: Icon, accent = 'blue' }) {
  const accentMap = {
    blue: 'bg-blue-50 text-blue-700 border-blue-100',
    teal: 'bg-teal-50 text-teal-700 border-teal-100',
    indigo: 'bg-indigo-50 text-indigo-700 border-indigo-100',
    amber: 'bg-amber-50 text-amber-700 border-amber-100',
    rose: 'bg-rose-50 text-rose-700 border-rose-100',
    slate: 'bg-slate-100 text-slate-700 border-slate-200',
  };
  return (
    <div className="card p-5 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 truncate">{title}</p>
        <p className="mt-1.5 text-2xl font-bold text-slate-900 tracking-tight">{value}</p>
        {subtitle && <p className="mt-1 text-xs text-slate-500">{subtitle}</p>}
      </div>
      {Icon && (
        <div className={`shrink-0 rounded-lg border p-2.5 ${accentMap[accent] || accentMap.blue}`}>
          <Icon className="w-5 h-5" />
        </div>
      )}
    </div>
  );
}

export function Modal({ open, onClose, title, subtitle, children, size = 'md' }) {
  if (!open) return null;
  const widths = {
    sm: 'max-w-md',
    md: 'max-w-xl',
    lg: 'max-w-3xl',
    xl: 'max-w-5xl',
  };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px]">
      <div className={`w-full ${widths[size] || widths.md} bg-white rounded-xl shadow-2xl border border-slate-200 max-h-[90vh] flex flex-col`}>
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-slate-100">
          <div>
            <h3 className="text-base font-semibold text-slate-900">{title}</h3>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({ open, title, message, confirmLabel = 'Confirm', onConfirm, onCancel, danger = false }) {
  if (!open) return null;
  return (
    <Modal open={open} onClose={onCancel} title={title} size="sm">
      <div className="flex items-start gap-3">
        <div className={`p-2 rounded-lg shrink-0 ${danger ? 'bg-rose-50 text-rose-600' : 'bg-amber-50 text-amber-600'}`}>
          <AlertTriangle className="w-5 h-5" />
        </div>
        <p className="text-sm text-slate-600 leading-relaxed">{message}</p>
      </div>
      <div className="mt-6 flex justify-end gap-2">
        <button className="btn-secondary" onClick={onCancel}>Cancel</button>
        <button className={danger ? 'btn-danger' : 'btn-primary'} onClick={onConfirm}>
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

export function LoadingSpinner({ label = 'Loading data...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-slate-500 gap-2">
      <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
      <p className="text-sm">{label}</p>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
      {Icon && (
        <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
          <Icon className="w-6 h-6" />
        </div>
      )}
      <h4 className="text-sm font-semibold text-slate-800">{title}</h4>
      {description && <p className="text-xs text-slate-500 mt-1 max-w-sm">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export const formatCurrency = (val) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(
    Number(val || 0)
  );
