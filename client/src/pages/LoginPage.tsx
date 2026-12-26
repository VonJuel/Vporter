import { useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowRight, GitBranch, LockKeyhole, Moon, Radio, ShieldCheck, Sun, Terminal } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { ErrorBanner } from '../components/UI';

export function LoginPage() {
  const { login, register } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('admin@servicedesk.local');
  const [password, setPassword] = useState('Admin123!');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setError('');
    try {
      if (mode === 'login') await login(email, password);
      else await register(name, email, password);
    } catch (err) { setError((err as Error).message); setBusy(false); }
  };

  const fillDemo = (kind: 'admin' | 'user') => {
    setMode('login');
    setEmail(kind === 'admin' ? 'admin@servicedesk.local' : 'user@servicedesk.local');
    setPassword(kind === 'admin' ? 'Admin123!' : 'User123!');
    setError('');
  };

  return <div className="login-page">
    <button className="icon-btn theme-toggle login-theme-toggle" type="button" onClick={toggleTheme} title={theme === 'dark' ? 'Переключить на светлую тему' : 'Переключить на тёмную тему'} aria-label={theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'}>
      {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
    </button>
    <div className="login-visual">
      <div className="terminal-topline"><div className="brand"><div className="brand-mark">SD<span>//</span></div><div><strong>SDESK</strong><span>OPERATIONS CONSOLE</span></div></div><span className="sys-badge"><i className="online-dot" />SYS.READY</span></div>
      <div className="visual-content">
        <span className="eyebrow-dark">SERVICE DESK / INCIDENT CONTROL</span>
        <h1>Сигнал<br />превращается<br />в <em>решение.</em></h1>
        <p>Диспетчерский контур для тех, кто держит инфраструктуру в строю. От входящего тикета до коммита в Vporter.</p>
        <div className="telemetry-grid">
          <div><span>01 / КОНТРОЛЬ</span><strong>SLA &amp; Priority</strong><small>Очередь без слепых зон</small></div>
          <div><span>02 / СВЯЗЬ</span><strong><GitBranch size={16} /> Vporter Link</strong><small>Инциденты ↔ коммиты</small></div>
          <div><span>03 / ДОСТУП</span><strong><ShieldCheck size={16} /> RBAC Ready</strong><small>Контроль операторов</small></div>
        </div>
      </div>
      <div className="visual-footer"><span><Terminal size={13} /> sdesk-core // v1.0.0</span><a href="https://github.com/VonJuel/Vporter" target="_blank" rel="noreferrer">VonJuel/Vporter ↗</a></div>
    </div>

    <div className="login-form-side">
      <div className="login-card">
        <div className="login-terminal-label"><Radio size={15} />ЗАЩИЩЁННАЯ СЕССИЯ <span>TLS / JWT</span></div>
        <h2>{mode === 'login' ? 'Идентификация' : 'Новый оператор'}</h2>
        <p className="muted-text">{mode === 'login' ? 'Введите учётные данные для подключения к рабочему узлу.' : 'Создайте учётную запись уровня user.'}</p>

        <div className="auth-tabs">
          <button className={mode === 'login' ? 'active' : ''} onClick={() => { setMode('login'); setError(''); }}>01. Вход</button>
          <button className={mode === 'register' ? 'active' : ''} onClick={() => { setMode('register'); setEmail(''); setPassword(''); setError(''); }}>02. Регистрация</button>
        </div>

        <form onSubmit={submit} className="form-stack">
          <ErrorBanner message={error} />
          {mode === 'register' && <label className="field"><span>ФИО оператора</span><input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Иван Петров" /></label>}
          <label className="field"><span>Учётный идентификатор / Email</span><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="operator@company.ru" /></label>
          <label className="field"><span>Ключ доступа / Пароль</span><input type="password" required minLength={mode === 'register' ? 8 : 6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" /></label>
          <button className="btn btn-primary btn-login" disabled={busy}><span>{busy ? 'Проверка ключа...' : mode === 'login' ? 'Подключиться к узлу' : 'Создать профиль'}</span><ArrowRight size={18} /></button>
        </form>

        <div className="demo-box">
          <div className="demo-title"><LockKeyhole size={13} />ТЕСТОВЫЕ ПРОФИЛИ ДОСТУПА</div>
          <div className="demo-buttons">
            <button onClick={() => fillDemo('admin')}><span>ADMIN / ROOT</span><strong>Администратор</strong><small>admin@servicedesk.local</small></button>
            <button onClick={() => fillDemo('user')}><span>USER / L1</span><strong>Пользователь</strong><small>user@servicedesk.local</small></button>
          </div>
          <small>Нажатие подставляет учётные данные. Пароли демо измените в production.</small>
        </div>
      </div>
    </div>
  </div>;
}
