import React, { useState } from 'react';
import { X, AlertTriangle, Loader2, ArrowRight } from 'lucide-react';
import { FALLBACK_SVG } from '../lib/images';

export function EditorialImage({ src, alt, fallback = FALLBACK_SVG, className = '', imgClassName = '' }) {
  const [imgSrc, setImgSrc] = useState(src || fallback);
  const [loaded, setLoaded] = useState(false);
  const hasPosition = /\b(absolute|fixed|sticky)\b/.test(className);

  return (
    <div className={`${hasPosition ? '' : 'relative'} overflow-hidden bg-[#142D26] ${className}`}>
      {!loaded && <div className="absolute inset-0 skeleton opacity-40" />}
      <img
        src={imgSrc}
        alt={alt}
        loading="lazy"
        onLoad={() => setLoaded(true)}
        onError={() => {
          if (imgSrc !== fallback) setImgSrc(fallback);
          setLoaded(true);
        }}
        className={`w-full h-full object-cover transition-all duration-500 ${loaded ? 'opacity-100 scale-100' : 'opacity-0 scale-[1.02]'} ${imgClassName}`}
      />
    </div>
  );
}

export function StatusBadge({ status }) {
  const styles = {
    Available: 'bg-[#E5ECE6] text-[#142D26] border border-[#A4B3A5]/60',
    Occupied: 'bg-[#142D26] text-[#F8F5EE] border border-[#142D26]',
    Reserved: 'bg-[#F5EFE2] text-[#7D6133] border border-[#C5A46D]/60',
    Cleaning: 'bg-[#F1EEE5] text-[#6B5B3E] border border-[#D6D0C4]',
    Maintenance: 'bg-[#F8ECE9] text-[#8E3F31] border border-[#9E4D3E]/35',
    Pending: 'bg-[#F5EFE2] text-[#7D6133] border border-[#C5A46D]/50',
    Confirmed: 'bg-[#E5ECE6] text-[#142D26] border border-[#A4B3A5]/70',
    'Checked-in': 'bg-[#142D26] text-[#F8F5EE] border border-[#142D26]',
    'Checked-out': 'bg-[#EFECE5] text-[#5F6760] border border-[#D6D0C4]',
    Cancelled: 'bg-[#F8ECE9] text-[#8E3F31] border border-[#9E4D3E]/30',
    Paid: 'bg-[#E5ECE6] text-[#142D26] border border-[#A4B3A5]/60',
    Refunded: 'bg-[#EFECE5] text-[#5F6760] border border-[#D6D0C4]',
    Open: 'bg-[#F8ECE9] text-[#8E3F31] border border-[#9E4D3E]/35',
    'In Progress': 'bg-[#F5EFE2] text-[#7D6133] border border-[#C5A46D]/60',
    Resolved: 'bg-[#E5ECE6] text-[#142D26] border border-[#A4B3A5]/60',
    Completed: 'bg-[#E5ECE6] text-[#142D26] border border-[#A4B3A5]/60',
    Approved: 'bg-[#E5ECE6] text-[#142D26] border border-[#A4B3A5]/60',
    Rejected: 'bg-[#F8ECE9] text-[#8E3F31] border border-[#9E4D3E]/30',
    Overridden: 'bg-[#F5EFE2] text-[#7D6133] border border-[#C5A46D]/70',
    Positive: 'bg-[#E5ECE6] text-[#142D26] border border-[#A4B3A5]/60',
    Neutral: 'bg-[#EFECE5] text-[#5F6760] border border-[#D6D0C4]',
    Negative: 'bg-[#F8ECE9] text-[#8E3F31] border border-[#9E4D3E]/35',
    Low: 'bg-[#EFECE5] text-[#5F6760]',
    Medium: 'bg-[#F5EFE2] text-[#7D6133]',
    High: 'bg-[#F5E8E2] text-[#8F4A2B]',
    Urgent: 'bg-[#9E4D3E] text-[#F8F5EE]',
  };
  const dotColors = {
    Available: 'bg-[#142D26]',
    Confirmed: 'bg-[#142D26]',
    'Checked-in': 'bg-[#C5A46D]',
    Occupied: 'bg-[#C5A46D]',
    Reserved: 'bg-[#C5A46D]',
    Pending: 'bg-[#C5A46D]',
    Maintenance: 'bg-[#9E4D3E]',
    Cancelled: 'bg-[#9E4D3E]',
    Open: 'bg-[#9E4D3E]',
  };
  return (
    <span className={`luxury-badge whitespace-nowrap ${styles[status] || 'bg-[#EFECE5] text-[#5F6760] border border-[#D6D0C4]'}`}>
      {dotColors[status] && <span className={`w-1.5 h-1.5 rounded-full ${dotColors[status]}`} />}
      {status}
    </span>
  );
}

export function PremiumButton({ children, loading = false, arrow = false, className = '', ...props }) {
  return (
    <button
      {...props}
      disabled={props.disabled || loading}
      className={`group luxury-btn-premium ${className}`}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin" />}
      <span>{children}</span>
      {arrow && !loading && (
        <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
      )}
    </button>
  );
}

export function KpiCard({ title, value, subtitle, icon: Icon, dark = false }) {
  return (
    <div
      className={`rounded-[10px] p-5 border transition-all duration-200 hover:shadow-elevated ${
        dark
          ? 'bg-[#142D26] border-[#1F4238] text-[#F8F5EE]'
          : 'bg-[#FCFBF8] border-[#E7E3DA] text-[#202822] shadow-soft'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <p className={`text-[11px] font-semibold uppercase tracking-[0.12em] ${dark ? 'text-[#A4B3A5]' : 'text-[#747D75]'}`}>
          {title}
        </p>
        {Icon && (
          <Icon className={`w-4 h-4 shrink-0 ${dark ? 'text-[#C5A46D]' : 'text-[#747D75]'}`} />
        )}
      </div>
      <p className="mt-3 text-2xl sm:text-[26px] font-semibold tracking-tight tabular-nums leading-none">
        {value}
      </p>
      {subtitle && (
        <p className={`mt-2 text-xs ${dark ? 'text-[#A4B3A5]' : 'text-[#747D75]'}`}>{subtitle}</p>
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#151917]/55 backdrop-blur-[2px]">
      <div
        className={`w-full ${widths[size] || widths.md} bg-[#FCFBF8] rounded-[12px] shadow-elevated border border-[#E7E3DA] max-h-[90vh] flex flex-col page-enter`}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-[#E7E3DA]">
          <div>
            <h3 className="font-serif text-xl font-medium text-[#202822] tracking-tight">{title}</h3>
            {subtitle && <p className="text-xs text-[#747D75] mt-1">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            aria-label="Close modal"
            className="luxury-icon-btn w-8 h-8"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function SlideDrawer({ open, onClose, title, subtitle, children, width = 'max-w-xl' }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-[#151917]/45 backdrop-blur-[1px]" onClick={onClose} />
      <aside className={`relative z-10 w-full ${width} bg-[#FCFBF8] border-l border-[#E7E3DA] h-full shadow-drawer flex flex-col drawer-enter`}>
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-[#E7E3DA] bg-[#F8F5EE]">
          <div className="min-w-0">
            <h3 className="font-serif text-xl font-medium text-[#202822] truncate">{title}</h3>
            {subtitle && <p className="text-xs text-[#747D75] mt-0.5 truncate">{subtitle}</p>}
          </div>
          <button onClick={onClose} aria-label="Close drawer" className="luxury-icon-btn w-8 h-8 shrink-0">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-6">{children}</div>
      </aside>
    </div>
  );
}

export function ConfirmDialog({ open, title, message, confirmLabel = 'Confirm', onConfirm, onCancel, danger = false }) {
  if (!open) return null;
  return (
    <Modal open={open} onClose={onCancel} title={title} size="sm">
      <div className="flex items-start gap-3">
        <div className={`p-2 rounded-full shrink-0 ${danger ? 'bg-[#F8ECE9] text-[#9E4D3E]' : 'bg-[#F5EFE2] text-[#C5A46D]'}`}>
          <AlertTriangle className="w-4 h-4" />
        </div>
        <p className="text-sm text-[#747D75] leading-relaxed">{message}</p>
      </div>
      <div className="mt-6 flex justify-end gap-2.5">
        <button className="luxury-btn-secondary" onClick={onCancel}>Cancel</button>
        <button className={danger ? 'luxury-btn-danger' : 'luxury-btn-primary'} onClick={onConfirm}>
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

export function LoadingSpinner({ label = 'Preparing your view...' }) {
  return (
    <div className="space-y-5 py-2">
      <div className="flex items-center gap-2.5 text-xs uppercase tracking-[0.14em] text-[#747D75]">
        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C5A46D]" />
        <span>{label}</span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="h-44 skeleton md:col-span-2" />
        <div className="h-44 skeleton" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
        <div className="h-28 skeleton" />
        <div className="h-28 skeleton" />
        <div className="h-28 skeleton" />
        <div className="h-28 skeleton" />
      </div>
      <div className="h-64 skeleton" />
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center py-14 px-6 text-center">
      {Icon && (
        <div className="w-12 h-12 rounded-full bg-[#F2EDE2] border border-[#E7E3DA] flex items-center justify-center text-[#747D75] mb-3">
          <Icon className="w-5 h-5" />
        </div>
      )}
      <h4 className="font-serif text-lg font-medium text-[#202822]">{title}</h4>
      {description && <p className="text-xs text-[#747D75] mt-1 max-w-sm leading-relaxed">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function LuxuryChartTooltip({ active, payload, label, currency = false }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-[#151917] text-[#F8F5EE] border border-[#C5A46D]/30 rounded-lg px-3.5 py-2.5 shadow-elevated text-xs">
      {label && <p className="text-[#C5A46D] font-medium mb-1.5 tracking-wide">{label}</p>}
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-[#A4B3A5]">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color || '#C5A46D' }} />
              {entry.name}
            </span>
            <span className="font-semibold tabular-nums text-[#F8F5EE]">
              {currency || String(entry.name || '').toLowerCase().includes('revenue')
                ? formatCurrency(entry.value)
                : String(entry.name || '').toLowerCase().includes('%')
                ? `${entry.value}%`
                : entry.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SegmentedControl({ options, value, onChange }) {
  return (
    <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#EFEBE2] border border-[#E7E3DA]">
      {options.map((opt) => {
        const Icon = opt.icon;
        const active = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-medium transition-all duration-150 ${
              active
                ? 'bg-[#FCFBF8] text-[#142D26] shadow-soft border border-[#E7E3DA]'
                : 'text-[#747D75] hover:text-[#202822]'
            }`}
          >
            {Icon && <Icon className="w-3.5 h-3.5" />}
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export const formatCurrency = (val) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(Number(val || 0));
