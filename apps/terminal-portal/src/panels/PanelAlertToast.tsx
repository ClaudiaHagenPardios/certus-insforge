import { useEffect } from 'react';
import type { PanelAlertToast as ToastType } from '../types/alerts';
import { BADGE_SEVERITY_COLORS } from '../types/terminal';
import './PanelAlertToast.scss';

interface PanelAlertToastProps {
  toast: ToastType;
  onDismiss: (id: string) => void;
  onAction: (id: string) => void;
}

export function PanelAlertToastComponent({ toast, onDismiss, onAction }: PanelAlertToastProps) {
  useEffect(() => {
    const timer = setTimeout(() => onDismiss(toast.id), 30_000);
    return () => clearTimeout(timer);
  }, [toast.id, onDismiss]);

  const color = BADGE_SEVERITY_COLORS[toast.severity];

  return (
    <div className="panel-alert-toast" style={{ borderLeftColor: color }}>
      <div className="panel-alert-toast__header">
        <span className="panel-alert-toast__severity" style={{ color }}>{toast.severity.toUpperCase()}</span>
        <button className="panel-alert-toast__close" onClick={() => onDismiss(toast.id)}>&times;</button>
      </div>
      <div className="panel-alert-toast__title">{toast.title}</div>
      <div className="panel-alert-toast__body">{toast.body}</div>
      <button className="panel-alert-toast__action" onClick={() => onAction(toast.id)}>
        {toast.actionLabel}
      </button>
    </div>
  );
}
