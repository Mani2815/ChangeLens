import { useEffect } from 'react';
import { AlertTriangle, Cloud, Database, Globe, Loader2, Server, Workflow, X } from 'lucide-react';

export function Button({
  variant = 'primary',
  size = 'md',
  type = 'button',
  disabled = false,
  loading = false,
  className = '',
  children,
  ...props
}) {
  const base =
    'inline-flex items-center justify-center gap-1.5 rounded-md font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C] focus-visible:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap';

  const variants = {
    primary: 'bg-[#EA580C] text-white hover:bg-[#C2410C] border border-transparent',
    secondary: 'bg-white text-neutral-700 border border-[#E5E5E5] hover:bg-[#FAFAFA]',
    danger: 'bg-[#DC2626] text-white hover:bg-red-700 border border-transparent',
    dangerOutline: 'bg-white text-[#DC2626] border border-red-200 hover:bg-red-50',
    ghost: 'bg-transparent text-neutral-600 hover:bg-neutral-100 hover:text-[#111111]',
  };

  const sizes = {
    sm: 'px-2.5 py-1.5 text-xs',
    md: 'px-3.5 py-2 text-sm',
  };

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`${base} ${variants[variant] || variants.primary} ${sizes[size] || sizes.md} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}

export function Card({ className = '', children }) {
  return (
    <div className={`bg-white border border-[#E5E5E5] rounded-lg ${className}`}>{children}</div>
  );
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-5 border-b border-[#E5E5E5] mb-6">
      <div className="min-w-0">
        <h2 className="text-xl font-semibold tracking-tight text-[#111111] break-words">{title}</h2>
        {subtitle && <p className="mt-1 text-sm text-[#525252] break-words">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

const STATUS_STYLES = {
  active: 'bg-green-50 text-green-700 border-green-200',
  archived: 'bg-neutral-100 text-neutral-600 border-[#E5E5E5]',
  draft: 'bg-neutral-100 text-neutral-700 border-[#E5E5E5]',
  in_review: 'bg-amber-50 text-amber-800 border-amber-200',
  approved: 'bg-green-50 text-green-700 border-green-200',
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  passed: 'bg-green-50 text-green-700 border-green-200',
  failed: 'bg-red-50 text-red-700 border-red-200',
  direct: 'bg-amber-50 text-amber-800 border-amber-200',
  indirect: 'bg-red-50 text-red-700 border-red-200',
  target: 'bg-orange-50 text-[#C2410C] border-orange-200',
  unaffected: 'bg-neutral-100 text-neutral-600 border-[#E5E5E5]',
  generated: 'bg-orange-50 text-[#C2410C] border-orange-200',
  manual: 'bg-neutral-100 text-neutral-700 border-[#E5E5E5]',
  required: 'bg-[#111111] text-white border-[#111111]',
  optional: 'bg-white text-neutral-600 border-[#E5E5E5]',
};

const STATUS_LABELS = {
  active: 'Active',
  archived: 'Archived',
  draft: 'Draft',
  in_review: 'In Review',
  approved: 'Approved',
  pending: 'Pending',
  passed: 'Passed',
  failed: 'Failed',
  direct: 'Direct Impact',
  indirect: 'Indirect Impact',
  target: 'Target',
  unaffected: 'Unaffected',
  generated: 'Generated',
  manual: 'Custom',
  required: 'Required',
  optional: 'Optional',
};

export function StatusBadge({ status, label, className = '' }) {
  const tone = STATUS_STYLES[status] || 'bg-neutral-100 text-neutral-700 border-[#E5E5E5]';
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded border text-xs font-medium whitespace-nowrap ${tone} ${className}`}
    >
      {label || STATUS_LABELS[status] || status}
    </span>
  );
}

const CRITICALITY_STYLES = {
  low: 'bg-neutral-100 text-neutral-700 border-[#E5E5E5]',
  medium: 'bg-sky-50 text-sky-700 border-sky-200',
  high: 'bg-amber-50 text-amber-800 border-amber-200',
  critical: 'bg-red-50 text-red-700 border-red-200',
};

export function CriticalityBadge({ level }) {
  const label = level ? level.charAt(0).toUpperCase() + level.slice(1) : '—';
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded border text-xs font-medium whitespace-nowrap ${
        CRITICALITY_STYLES[level] || CRITICALITY_STYLES.low
      }`}
    >
      {label}
    </span>
  );
}

export function ServiceTypeIcon({ type, className = 'w-4 h-4' }) {
  switch (type) {
    case 'frontend':
      return <Globe className={className} aria-hidden="true" />;
    case 'backend':
      return <Server className={className} aria-hidden="true" />;
    case 'database':
      return <Database className={className} aria-hidden="true" />;
    case 'external_service':
      return <Cloud className={className} aria-hidden="true" />;
    case 'infrastructure':
      return <Workflow className={className} aria-hidden="true" />;
    default:
      return <Server className={className} aria-hidden="true" />;
  }
}

export function LoadingState({ label = 'Loading...' }) {
  return (
    <div
      role="status"
      aria-busy="true"
      className="flex items-center justify-center gap-2.5 py-12 px-4 text-sm text-[#525252]"
    >
      <Loader2 className="w-4 h-4 animate-spin text-[#C2410C]" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function ErrorState({ title = 'Something went wrong', message, onRetry }) {
  return (
    <div
      role="alert"
      className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <AlertTriangle className="w-4 h-4 text-[#DC2626] mt-0.5 shrink-0" aria-hidden="true" />
        <div className="min-w-0">
          <p className="font-medium text-red-900">{title}</p>
          {message && <p className="mt-0.5 text-red-700 break-words">{message}</p>}
        </div>
      </div>
      {onRetry && (
        <Button variant="dangerOutline" size="sm" onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  );
}

export function EmptyState({ icon, title, description, action }) {
  return (
    <div className="rounded-lg border border-dashed border-neutral-300 bg-white px-6 py-10 text-center">
      {icon && (
        <div className="mx-auto mb-3 w-9 h-9 rounded-md bg-neutral-100 text-neutral-500 flex items-center justify-center">
          {icon}
        </div>
      )}
      <h3 className="text-sm font-semibold text-[#111111]">{title}</h3>
      {description && <p className="mt-1 text-sm text-[#525252] max-w-md mx-auto">{description}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export function FormField({ id, label, required = false, error, hint, children }) {
  return (
    <div className="space-y-1">
      {label && (
        <label htmlFor={id} className="block text-xs font-medium text-neutral-700">
          {label}
          {required && <span className="text-[#DC2626] ml-0.5">*</span>}
        </label>
      )}
      {children}
      {hint && !error && <p className="text-xs text-[#525252]">{hint}</p>}
      {error && (
        <p id={id ? `${id}-error` : undefined} role="alert" className="text-xs text-[#DC2626]">
          {error}
        </p>
      )}
    </div>
  );
}

export const inputClassName =
  'w-full rounded-md border border-[#E5E5E5] bg-white px-3 py-2 text-sm text-[#111111] placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#EA580C] focus:border-[#EA580C] disabled:bg-[#FAFAFA] disabled:text-neutral-500';

export function Modal({ open, title, description, onClose, children, maxWidth = 'max-w-lg' }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div
        className={`w-full ${maxWidth} max-h-[90vh] overflow-y-auto bg-white border border-[#E5E5E5] rounded-lg shadow-lg`}
      >
        <div className="px-5 py-4 border-b border-[#E5E5E5] flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 id="modal-title" className="text-base font-semibold text-[#111111]">
              {title}
            </h3>
            {description && <p className="mt-0.5 text-xs text-[#525252]">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="text-neutral-400 hover:text-neutral-700 rounded p-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  confirmVariant = 'danger',
  loading = false,
  error,
  onConfirm,
  onCancel,
}) {
  return (
    <Modal open={open} title={title} onClose={loading ? undefined : onCancel} maxWidth="max-w-md">
      <div className="space-y-4">
        <p className="text-sm text-neutral-600 leading-relaxed">{message}</p>
        {error && (
          <div
            role="alert"
            className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
          >
            {error}
          </div>
        )}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onCancel} disabled={loading}>
            Cancel
          </Button>
          <Button variant={confirmVariant} onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
