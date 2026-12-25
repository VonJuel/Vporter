import type { Priority, TicketStatus } from '../types';

export const statusMeta: Record<TicketStatus, { label: string; className: string; dot: string }> = {
  open: { label: 'Открыта', className: 'badge-open', dot: '#38bdf8' },
  in_progress: { label: 'В работе', className: 'badge-progress', dot: '#f59e0b' },
  closed: { label: 'Закрыта', className: 'badge-closed', dot: '#34d399' },
};

export const priorityMeta: Record<Priority, { label: string; className: string }> = {
  low: { label: 'Низкий', className: 'prio-low' },
  medium: { label: 'Средний', className: 'prio-medium' },
  high: { label: 'Высокий', className: 'prio-high' },
  critical: { label: 'Критичный', className: 'prio-critical' },
};

export const categoryLabels: Record<string, string> = {
  general: 'Общий вопрос', network: 'Сеть и VPN', access: 'Доступы', infra: 'Серверы и инфраструктура',
  hardware: 'Оборудование', vporter: 'Vporter / разработка',
};

export const labelCategory = (value: string) => categoryLabels[value] || value;

export function formatDate(value?: string | null) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(value));
}

export function relativeDate(value: string) {
  const diff = (Date.now() - new Date(value).getTime()) / 1000;
  if (diff < 60) return 'только что';
  if (diff < 3600) return `${Math.floor(diff / 60)} мин. назад`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} ч. назад`;
  if (diff < 604800) return `${Math.floor(diff / 86400)} дн. назад`;
  return formatDate(value);
}

export function initials(name?: string | null) {
  return (name || '?').split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
}
