import { useState } from 'react';
import type { FormEvent } from 'react';
import { api, jsonBody } from '../api';
import type { Priority, Ticket, TicketStatus, User } from '../types';
import { Modal, ErrorBanner } from './UI';
import { useAuth } from '../context/AuthContext';

export function TicketFormModal({ ticket, users, onClose, onSaved }: {
  ticket: Ticket | null;
  users: User[];
  onClose: () => void;
  onSaved: (ticket: Ticket) => void;
}) {
  const { user } = useAuth();
  const [title, setTitle] = useState(ticket?.title || '');
  const [description, setDescription] = useState(ticket?.description || '');
  const [priority, setPriority] = useState<Priority>(ticket?.priority || 'medium');
  const [status, setStatus] = useState<TicketStatus>(ticket?.status || 'open');
  const [category, setCategory] = useState(ticket?.category || 'general');
  const [assigneeId, setAssigneeId] = useState<string>(ticket?.assigneeId ? String(ticket.assigneeId) : '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true); setError('');
    try {
      const payload: Record<string, unknown> = { title, description, priority, category };
      if (ticket) payload.status = status;
      if (user?.role === 'admin') payload.assigneeId = assigneeId ? Number(assigneeId) : null;
      const saved = await api<Ticket>(ticket ? `/tickets/${ticket.id}` : '/tickets', jsonBody(ticket ? 'PATCH' : 'POST', payload));
      onSaved(saved);
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  };

  return <Modal title={ticket ? `Редактирование SD-${ticket.ticketNumber}` : 'Создать заявку'}
    subtitle="Опишите проблему — служба поддержки получит все необходимые детали" onClose={onClose} wide>
    <form onSubmit={submit} className="form-stack">
      <ErrorBanner message={error} onClose={() => setError('')} />
      <label className="field"><span>Заголовок заявки *</span>
        <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Например: Не работает доступ к общему диску" required minLength={4} maxLength={200} />
      </label>
      <label className="field"><span>Подробное описание</span>
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={5} placeholder="Когда возникла проблема, какое сообщение об ошибке появляется, кого затрагивает..." />
      </label>
      <div className="form-grid-3">
        <label className="field"><span>Приоритет</span>
          <select value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
            <option value="low">Низкий</option><option value="medium">Средний</option><option value="high">Высокий</option><option value="critical">Критичный</option>
          </select>
        </label>
        <label className="field"><span>Категория</span>
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="general">Общий вопрос</option><option value="network">Сеть и VPN</option><option value="access">Доступы</option>
            <option value="infra">Серверы и инфраструктура</option><option value="hardware">Оборудование</option><option value="vporter">Vporter / разработка</option>
          </select>
        </label>
        {ticket ? <label className="field"><span>Статус</span>
          <select value={status} onChange={(e) => setStatus(e.target.value as TicketStatus)}>
            <option value="open">Открыта</option><option value="in_progress">В работе</option><option value="closed">Закрыта</option>
          </select>
        </label> : user?.role === 'admin' ? <label className="field"><span>Исполнитель</span>
          <select value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
            <option value="">Не назначен</option>{users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
        </label> : null}
      </div>
      {ticket && user?.role === 'admin' && <label className="field"><span>Исполнитель</span>
        <select value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
          <option value="">Не назначен</option>{users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
        </select>
      </label>}
      <div className="modal-actions">
        <button type="button" className="btn btn-secondary" onClick={onClose}>Отмена</button>
        <button className="btn btn-primary" disabled={saving}>{saving ? 'Сохранение...' : ticket ? 'Сохранить изменения' : 'Создать заявку'}</button>
      </div>
    </form>
  </Modal>;
}
