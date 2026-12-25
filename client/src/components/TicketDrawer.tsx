import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { ExternalLink, GitBranch, GitCommit, GitPullRequest, Link2, Lock, MessageSquare, Plus, Send, Trash2, X } from 'lucide-react';
import { api, jsonBody } from '../api';
import type { Ticket, TicketDetails, TicketStatus, User } from '../types';
import { useAuth } from '../context/AuthContext';
import { formatDate, labelCategory, relativeDate } from '../utils/format';
import { Avatar, ErrorBanner, PriorityBadge, Spinner, StatusBadge } from './UI';
import { TicketFormModal } from './TicketFormModal';

export function TicketDrawer({ ticketId, onClose, onChanged }: { ticketId: number; onClose: () => void; onChanged: () => void }) {
  const { user } = useAuth();
  const [ticket, setTicket] = useState<TicketDetails | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [tab, setTab] = useState<'overview' | 'comments' | 'links' | 'history'>('overview');
  const [comment, setComment] = useState('');
  const [internal, setInternal] = useState(false);
  const [linkForm, setLinkForm] = useState({ type: 'branch', title: '', url: '' });
  const [showLinkForm, setShowLinkForm] = useState(false);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try { setTicket(await api<TicketDetails>(`/tickets/${ticketId}`)); }
    catch (e) { setError((e as Error).message); }
  };

  useEffect(() => { load(); }, [ticketId]);
  useEffect(() => {
    if (user?.role === 'admin') api<User[]>('/users').then(setUsers).catch(() => {});
  }, [user?.role]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !editing) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editing, onClose]);

  const changeStatus = async (status: TicketStatus) => {
    setBusy(true); setError('');
    try { await api(`/tickets/${ticketId}`, jsonBody('PATCH', { status })); await load(); onChanged(); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };

  const assign = async (value: string) => {
    try { await api(`/tickets/${ticketId}`, jsonBody('PATCH', { assigneeId: value ? Number(value) : null })); await load(); onChanged(); }
    catch (e) { setError((e as Error).message); }
  };

  const sendComment = async (e: FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) return;
    setBusy(true);
    try {
      await api(`/tickets/${ticketId}/comments`, jsonBody('POST', { body: comment, internal }));
      setComment(''); setInternal(false); await load(); onChanged();
    } catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  };

  const addLink = async (e: FormEvent) => {
    e.preventDefault(); setError('');
    try {
      await api(`/tickets/${ticketId}/links`, jsonBody('POST', linkForm));
      setLinkForm({ type: 'branch', title: '', url: '' }); setShowLinkForm(false); await load(); onChanged();
    } catch (err) { setError((err as Error).message); }
  };

  const removeLink = async (linkId: number) => {
    try { await api(`/tickets/${ticketId}/links/${linkId}`, { method: 'DELETE' }); await load(); onChanged(); }
    catch (err) { setError((err as Error).message); }
  };

  const linkIcon = (type: string) => type === 'commit' ? <GitCommit size={17} /> : type === 'pull_request' ? <GitPullRequest size={17} /> : <GitBranch size={17} />;

  return <div className="drawer-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <aside className="drawer">
      <div className="drawer-top">
        <span className="ticket-number">{ticket ? `SD-${ticket.ticketNumber}` : 'Заявка'}</span>
        <div className="flex-gap">
          {ticket && <button className="btn btn-secondary btn-sm" onClick={() => setEditing(true)}>Редактировать</button>}
          <button className="icon-btn" onClick={onClose}><X size={21} /></button>
        </div>
      </div>

      {!ticket ? <Spinner label="Загрузка заявки..." /> : <>
        <div className="drawer-hero">
          <div className="badge-row"><StatusBadge status={ticket.status} /><PriorityBadge priority={ticket.priority} /><span className="category-chip">{labelCategory(ticket.category)}</span></div>
          <h2>{ticket.title}</h2>
          <div className="muted-line">Создал(а) {ticket.requesterName} · {formatDate(ticket.createdAt)}</div>
          {user?.role === 'admin' && <div className="quick-status">
            <span>Быстрый статус:</span>
            {(['open', 'in_progress', 'closed'] as TicketStatus[]).map((s) => (
              <button key={s} disabled={busy || ticket.status === s} onClick={() => changeStatus(s)} className={ticket.status === s ? 'current' : ''}>
                {s === 'open' ? 'Открыта' : s === 'in_progress' ? 'В работу' : 'Закрыть'}
              </button>
            ))}
          </div>}
        </div>

        <div className="drawer-tabs">
          <button className={tab === 'overview' ? 'active' : ''} onClick={() => setTab('overview')}>Обзор</button>
          <button className={tab === 'comments' ? 'active' : ''} onClick={() => setTab('comments')}>Обсуждение <b>{ticket.comments.length}</b></button>
          <button className={tab === 'links' ? 'active' : ''} onClick={() => setTab('links')}>Git / Vporter <b>{ticket.links.length}</b></button>
          <button className={tab === 'history' ? 'active' : ''} onClick={() => setTab('history')}>История</button>
        </div>

        <div className="drawer-body">
          <ErrorBanner message={error} onClose={() => setError('')} />
          {tab === 'overview' && <>
            <section className="drawer-section">
              <h3>Описание</h3>
              <div className="description-box">{ticket.description || 'Описание не заполнено.'}</div>
            </section>
            <section className="drawer-section meta-grid">
              <div><span>Заявитель</span><strong className="person-line"><Avatar name={ticket.requesterName} small />{ticket.requesterName}</strong></div>
              <div><span>Исполнитель</span>
                {user?.role === 'admin' ? <select className="inline-select" value={ticket.assigneeId || ''} onChange={(e) => assign(e.target.value)}>
                  <option value="">Не назначен</option>{users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                </select> : <strong>{ticket.assigneeName || 'Не назначен'}</strong>}
              </div>
              <div><span>Последнее обновление</span><strong>{formatDate(ticket.updatedAt)}</strong></div>
              <div><span>Закрыта</span><strong>{formatDate(ticket.closedAt)}</strong></div>
            </section>
            <section className="drawer-section git-preview-card">
              <div className="git-preview-title"><GitBranch size={20} /><div><strong>Связь с разработкой Vporter</strong><p>Привяжите ветку или коммит, чтобы отслеживать исправление заявки.</p></div></div>
              <div className="flex-gap">
                <button className="btn btn-secondary btn-sm" onClick={() => { setTab('links'); setShowLinkForm(true); }}><Link2 size={15} />Привязать</button>
                {user?.role === 'admin' && <BranchCreateButton ticket={ticket} onDone={() => { load(); onChanged(); }} onError={setError} />}
              </div>
            </section>
          </>}

          {tab === 'comments' && <>
            <form onSubmit={sendComment} className="comment-form">
              <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={3} placeholder="Написать ответ заявителю или инженеру..." />
              <div className="comment-form-footer">
                {user?.role === 'admin' ? <label className="checkbox-label"><input type="checkbox" checked={internal} onChange={(e) => setInternal(e.target.checked)} /><Lock size={13} />Внутренняя заметка</label> : <span className="muted-text">Ответ виден участникам</span>}
                <button className="btn btn-primary btn-sm" disabled={busy || !comment.trim()}><Send size={15} />Отправить</button>
              </div>
            </form>
            <div className="comments-list">
              {!ticket.comments.length && <div className="small-empty"><MessageSquare size={24} />Пока нет сообщений</div>}
              {ticket.comments.map((c) => <div key={c.id} className={`comment-card ${c.internal ? 'internal' : ''}`}>
                <div className="comment-head"><div className="person-line"><Avatar name={c.authorName} small /><strong>{c.authorName}</strong>{c.internal && <span className="internal-tag"><Lock size={11} />Внутренняя</span>}</div><span>{relativeDate(c.createdAt)}</span></div>
                <p>{c.body}</p>
              </div>)}
            </div>
          </>}

          {tab === 'links' && <>
            <div className="section-toolbar"><div><h3>Связанные ветки, коммиты и задачи</h3><p className="muted-text">Ссылки открываются в репозитории Vporter</p></div><button className="btn btn-secondary btn-sm" onClick={() => setShowLinkForm(!showLinkForm)}><Plus size={15} />Добавить</button></div>
            {showLinkForm && <form className="link-form" onSubmit={addLink}>
              <div className="form-grid-2">
                <label className="field"><span>Тип</span><select value={linkForm.type} onChange={(e) => setLinkForm({ ...linkForm, type: e.target.value })}>
                  <option value="branch">Ветка</option><option value="commit">Коммит</option><option value="pull_request">Pull Request</option><option value="issue">GitHub Issue</option><option value="repository">Документация / файл</option>
                </select></label>
                <label className="field"><span>Название / ветка</span><input required value={linkForm.title} onChange={(e) => setLinkForm({ ...linkForm, title: e.target.value })} placeholder="fix/login-crash" /></label>
              </div>
              <label className="field"><span>URL в GitHub</span><input required type="url" value={linkForm.url} onChange={(e) => setLinkForm({ ...linkForm, url: e.target.value })} placeholder="https://github.com/VonJuel/Vporter/..." /></label>
              <div className="modal-actions compact"><button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowLinkForm(false)}>Отмена</button><button className="btn btn-primary btn-sm">Связать</button></div>
            </form>}
            {user?.role === 'admin' && <div className="admin-actions-strip">
              <BranchCreateButton ticket={ticket} onDone={() => { load(); onChanged(); }} onError={setError} />
              <CreateIssueButton ticketId={ticket.id} onDone={() => { load(); onChanged(); }} onError={setError} />
            </div>}
            <div className="links-list">
              {ticket.links.map((l) => <div className="link-item" key={l.id}>
                <div className="link-type-icon">{linkIcon(l.type)}</div>
                <div className="link-info"><a href={l.url} target="_blank" rel="noreferrer">{l.title}<ExternalLink size={12} /></a><span>{l.reference || l.type} · {l.authorName || 'GitHub'}</span></div>
                <button className="icon-btn subtle" title="Удалить связь" onClick={() => removeLink(l.id)}><Trash2 size={15} /></button>
              </div>)}
              {!ticket.links.length && <div className="small-empty">Связей пока нет — добавьте ветку, коммит или создайте GitHub Issue.</div>}
            </div>
          </>}

          {tab === 'history' && <div className="timeline">
            {ticket.events.map((ev) => <div className="timeline-item" key={ev.id}>
              <span className="timeline-dot" />
              <div><strong>{eventLabel(ev.action)}</strong><p>{ev.details?.field ? `${fieldLabel(String(ev.details.field))}: ${String(ev.details.from ?? '—')} → ${String(ev.details.to ?? '—')}` : ev.details?.title ? String(ev.details.title) : ev.actorName || 'Система'}</p><small>{ev.actorName || 'Система'} · {formatDate(ev.createdAt)}</small></div>
            </div>)}
          </div>}
        </div>
      </>}
    </aside>
    {editing && ticket && <TicketFormModal ticket={ticket} users={users} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); load(); onChanged(); }} />}
  </div>;
}

export function BranchCreateButton({ ticket, onDone, onError }: { ticket: Pick<Ticket, 'id' | 'ticketNumber'>; onDone: () => void; onError: (s: string) => void }) {
  const [busy, setBusy] = useState(false);
  const create = async () => {
    const name = window.prompt('Имя новой ветки в Vporter:', `sd-${ticket.ticketNumber}-fix`);
    if (!name) return;
    setBusy(true);
    try { await api(`/integrations/vporter/tickets/${ticket.id}/branch`, jsonBody('POST', { name })); onDone(); }
    catch (e) { onError((e as Error).message); }
    finally { setBusy(false); }
  };
  return <button className="btn btn-secondary btn-sm" disabled={busy} onClick={create}><GitBranch size={15} />{busy ? 'Создание...' : 'Создать ветку'}</button>;
}

export function CreateIssueButton({ ticketId, onDone, onError }: { ticketId: number; onDone: () => void; onError: (s: string) => void }) {
  const [busy, setBusy] = useState(false);
  const create = async () => {
    setBusy(true);
    try { await api(`/integrations/vporter/tickets/${ticketId}/issue`, jsonBody('POST', {})); onDone(); }
    catch (e) { onError((e as Error).message); }
    finally { setBusy(false); }
  };
  return <button className="btn btn-primary btn-sm" disabled={busy} onClick={create}><GitPullRequest size={15} />{busy ? 'Создание...' : 'В GitHub Issue'}</button>;
}

function eventLabel(action: string) {
  const map: Record<string, string> = { created: 'Заявка создана', updated: 'Изменены параметры', commented: 'Добавлен комментарий', internal_comment: 'Добавлена внутренняя заметка', linked: 'Добавлена Git-связь', branch_created: 'Создана ветка в Vporter', issue_created: 'Создан GitHub Issue', commit_linked: 'Коммит привязан через webhook', github_webhook: 'Статус синхронизирован с GitHub' };
  return map[action] || action;
}
function fieldLabel(field: string) {
  const map: Record<string, string> = { status: 'Статус', priority: 'Приоритет', assigneeId: 'Исполнитель', title: 'Заголовок', category: 'Категория' };
  return map[field] || field;
}
