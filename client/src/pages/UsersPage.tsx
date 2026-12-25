import { useEffect, useState } from 'react';
import { ShieldCheck, UserCog } from 'lucide-react';
import { api, jsonBody } from '../api';
import type { User } from '../types';
import { Avatar, ErrorBanner, Spinner } from '../components/UI';

export function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [error, setError] = useState('');
  useEffect(() => { api<User[]>('/users').then(setUsers).catch((e) => setError(e.message)); }, []);

  const changeRole = async (u: User, role: string) => {
    setError('');
    try {
      const updated = await api<User>(`/users/${u.id}/role`, jsonBody('PATCH', { role }));
      setUsers((prev) => prev.map((x) => x.id === u.id ? { ...x, role: updated.role } : x));
    } catch (e) { setError((e as Error).message); }
  };

  if (!users.length && !error) return <Spinner label="Загрузка пользователей..." />;
  return <div className="page-stack">
    <div className="page-header"><div><span className="page-kicker">ДОСТУП И БЕЗОПАСНОСТЬ</span><h1>Пользователи</h1><p>Управление ролями сотрудников. Администраторы видят все заявки и управляют очередью.</p></div></div>
    <ErrorBanner message={error} />
    <section className="panel">
      <div className="panel-head"><div><h3>Учётные записи</h3><p>{users.length} активных пользователей</p></div></div>
      <div className="table-wrap"><table className="tickets-table">
        <thead><tr><th>Пользователь</th><th>Роль</th><th>Активных назначенных</th><th>Изменить роль</th></tr></thead>
        <tbody>{users.map((u) => <tr key={u.id} className="static-row">
          <td><div className="person-line"><Avatar name={u.name} /><div><strong>{u.name}</strong><small className="block muted-text">{u.email}</small></div></div></td>
          <td><span className={`role-badge ${u.role}`}>{u.role === 'admin' ? <ShieldCheck size={14} /> : <UserCog size={14} />}{u.role === 'admin' ? 'Администратор' : 'Пользователь'}</span></td>
          <td><strong>{u.openAssigned ?? 0}</strong></td>
          <td><select className="inline-select" value={u.role} onChange={(e) => changeRole(u, e.target.value)}><option value="user">Пользователь</option><option value="admin">Администратор</option></select></td>
        </tr>)}</tbody>
      </table></div>
    </section>
  </div>;
}
