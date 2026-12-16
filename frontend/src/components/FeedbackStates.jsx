import { AlertTriangle, RefreshCw } from 'lucide-react';

export function ErrorState({
  title = 'Não foi possível carregar os dados',
  message,
  onRetry,
}) {
  return (
    <div className="state-panel" role="alert">
      <span className="state-icon state-icon-error" aria-hidden="true">
        <AlertTriangle size={22} />
      </span>
      <h2 className="state-title">{title}</h2>
      {message && <p className="state-description">{message}</p>}
      {onRetry && (
        <button type="button" className="btn btn-secondary" onClick={onRetry}>
          <RefreshCw size={16} aria-hidden="true" />
          <span>Tentar de novo</span>
        </button>
      )}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="state-panel">
      {Icon && (
        <span className="state-icon" aria-hidden="true">
          <Icon size={22} />
        </span>
      )}
      <h2 className="state-title">{title}</h2>
      {description && <p className="state-description">{description}</p>}
      {action}
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  danger = true,
  busy = false,
  onConfirm,
  onCancel,
}) {
  if (!open) return null;

  return (
    <div
      className="dialog-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) {
          onCancel?.();
        }
      }}
    >
      <div className="dialog-card">
        <h2 id="confirm-dialog-title">{title}</h2>
        <p style={{ color: 'var(--ink-secondary)' }}>{message}</p>
        <div className="dialog-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onCancel}
            disabled={busy}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? 'Aguarde...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
