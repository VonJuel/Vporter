import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { initials, priorityMeta, statusMeta } from '../utils/format';
import type { Priority, TicketStatus } from '../types';

export function StatusBadge({ status }: { status: TicketStatus }) {
  const meta = statusMeta[status] || statusMeta.open;
  return <span className={`status-badge ${meta.className}`}><i style={{ background: meta.dot }} />{meta.label}</span>;
}

export function PriorityBadge({ priority }: { priority: Priority }) {
  const meta = priorityMeta[priority] || priorityMeta.medium;
  return <span className={`prio-badge ${meta.className}`}>{meta.label}</span>;
}

export function Avatar({ name, small }: { name?: string | null; small?: boolean }) {
  return <span className={`avatar ${small ? 'avatar-sm' : ''}`} title={name || ''}>{initials(name)}</span>;
}

export function Spinner({ label = 'Загрузка...' }: { label?: string }) {
  return <div className="spinner-wrap"><span className="spinner" /><span>{label}</span></div>;
}

export function EmptyState({ icon, title, description, action }: { icon?: ReactNode; title: string; description?: string; action?: ReactNode }) {
  return <div className="empty-state">
    {icon && <div className="empty-icon">{icon}</div>}
    <h3>{title}</h3>
    {description && <p>{description}</p>}
    {action}
  </div>;
}

export function Modal({ title, subtitle, children, onClose, wide }: { title: string; subtitle?: string; children: ReactNode; onClose: () => void; wide?: boolean }) {
  return <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <div className={`modal ${wide ? 'modal-wide' : ''}`} role="dialog" aria-modal="true">
      <div className="modal-head">
        <div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
        <button className="icon-btn" onClick={onClose} aria-label="Закрыть"><X size={20} /></button>
      </div>
      <div className="modal-body">{children}</div>
    </div>
  </div>;
}

export function ErrorBanner({ message, onClose }: { message: string; onClose?: () => void }) {
  if (!message) return null;
  return <div className="error-banner"><span>{message}</span>{onClose && <button onClick={onClose}>×</button>}</div>;
}
