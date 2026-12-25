import { useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowRight, GitBranch, Headphones, LockKeyhole, ShieldCheck, TicketCheck, Zap } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ErrorBanner } from '../components/UI';

export function LoginPage() {
  const { login, register } = useAuth();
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
    <div className="login-visual">
      <div className="login-glow glow-one" /><div className="login-glow glow-two" />
      <div className="visual-brand"><div className="brand-mark"><TicketCheck size={24} /></div><strong>SDesk</strong></div>
      <div className="visual-content">
        <span className="eyebrow-dark"><span className="online-dot" /> IT SERVICE MANAGEMENT</span>
        <h1>Поддержка,<br />которая держит<br /><em>ритм бизнеса.</em></h1>
        <p>Заявки, приоритеты и контроль исполнения — в одном понятном интерфейсе. Связано с вашим кодом.</p>
        <div className="visual-features">
          <div><Zap size={20} /><span><strong>Быстрая реакция</strong><small>Приоритеты и мгновенный поиск</small></span></div>
          <div><GitBranch size={20} /><span><strong>Связь с разработкой</strong><small>Интеграция с GitHub и Vporter</small></span></div>
          <div><ShieldCheck size={20} /><span><strong>Ролевая модель</strong><small>Безопасный доступ для команды</small></span></div>
        </div>
      </div>
      <div className="visual-footer"><span>Mini Service Desk · v1.0</span><a href="https://github.com/VonJuel/Vporter" target="_blank" rel="noreferrer">VonJuel/Vporter ↗</a></div>
    </div>

    <div className="login-form-side">
      <div className="login-card">
        <div className="login-icon"><Headphones size={24} /></div>
        <h2>{mode === 'login' ? 'Вход в Service Desk' : 'Регистрация пользователя'}</h2>
        <p className="muted-text">{mode === 'login' ? 'Введите учётные данные вашей учётной записи' : 'Создайте учётную запись для отправки обращений'}</p>

        <div className="auth-tabs">
          <button className={mode === 'login' ? 'active' : ''} onClick={() => { setMode('login'); setError(''); }}>Вход</button>
          <button className={mode === 'register' ? 'active' : ''} onClick={() => { setMode('register'); setEmail(''); setPassword(''); setError(''); }}>Регистрация</button>
        </div>

        <form onSubmit={submit} className="form-stack">
          <ErrorBanner message={error} />
          {mode === 'register' && <label className="field"><span>ФИО</span><input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Иван Петров" /></label>}
          <label className="field"><span>Электронная почта</span><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.ru" /></label>
          <label className="field"><span>Пароль</span><input type="password" required minLength={mode === 'register' ? 8 : 6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" /></label>
          <button className="btn btn-primary btn-login" disabled={busy}>{busy ? 'Подождите...' : mode === 'login' ? 'Войти в систему' : 'Создать аккаунт'}<ArrowRight size={18} /></button>
        </form>

        <div className="demo-box">
          <div className="demo-title"><LockKeyhole size={14} />Демо-доступ (быстрый вход)</div>
          <div className="demo-buttons">
            <button onClick={() => fillDemo('admin')}><strong>Администратор</strong><span>admin@servicedesk.local</span></button>
            <button onClick={() => fillDemo('user')}><strong>Пользователь</strong><span>user@servicedesk.local</span></button>
          </div>
          <small>Пароли подставятся автоматически. Измените их в production.</small>
        </div>
      </div>
    </div>
  </div>;
}
