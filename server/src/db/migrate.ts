import bcrypt from 'bcryptjs';
import { pool } from '../db.js';
import { config } from '../config.js';

const schema = `
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role VARCHAR(16) NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tickets (
  id SERIAL PRIMARY KEY,
  ticket_number SERIAL NOT NULL UNIQUE,
  title VARCHAR(200) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category VARCHAR(50) NOT NULL DEFAULT 'general',
  priority VARCHAR(20) NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'critical')),
  status VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'closed')),
  requester_id INTEGER NOT NULL REFERENCES users(id),
  assignee_id INTEGER REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  closed_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_tickets_status ON tickets(status);
CREATE INDEX IF NOT EXISTS idx_tickets_priority ON tickets(priority);
CREATE INDEX IF NOT EXISTS idx_tickets_requester ON tickets(requester_id);
CREATE INDEX IF NOT EXISTS idx_tickets_updated ON tickets(updated_at DESC);

CREATE TABLE IF NOT EXISTS comments (
  id SERIAL PRIMARY KEY,
  ticket_id INTEGER NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  author_id INTEGER NOT NULL REFERENCES users(id),
  body TEXT NOT NULL,
  internal BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_comments_ticket ON comments(ticket_id, created_at);

CREATE TABLE IF NOT EXISTS ticket_events (
  id SERIAL PRIMARY KEY,
  ticket_id INTEGER NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  actor_id INTEGER REFERENCES users(id),
  action VARCHAR(40) NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_events_ticket ON ticket_events(ticket_id, created_at DESC);

CREATE TABLE IF NOT EXISTS ticket_links (
  id SERIAL PRIMARY KEY,
  ticket_id INTEGER NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  type VARCHAR(24) NOT NULL CHECK (type IN ('branch', 'commit', 'pull_request', 'issue', 'repository')),
  title VARCHAR(255) NOT NULL,
  url TEXT NOT NULL,
  reference VARCHAR(255),
  external_id VARCHAR(64),
  created_by INTEGER REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(ticket_id, type, url)
);
`;

export async function migrateAndSeed() {
  await pool.query(schema);
  const adminHash = await bcrypt.hash(config.adminPassword, 10);
  const adminResult = await pool.query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ('Администратор', $1, $2, 'admin')
     ON CONFLICT (email) DO UPDATE SET role = 'admin'
     RETURNING id`,
    [config.adminEmail, adminHash],
  );
  const adminId = adminResult.rows[0].id;

  if (!config.seedDemo) return;

  const userHash = await bcrypt.hash('User123!', 10);
  const userResult = await pool.query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ('Иван Петров', 'user@servicedesk.local', $1, 'user')
     ON CONFLICT (email) DO NOTHING
     RETURNING id`,
    [userHash],
  );
  const existingUser = await pool.query('SELECT id FROM users WHERE email = $1', ['user@servicedesk.local']);
  const userId = userResult.rows[0]?.id ?? existingUser.rows[0].id;

  const count = await pool.query('SELECT COUNT(*)::int AS count FROM tickets');
  if (Number(count.rows[0].count) === 0) {
    const samples = [
      ['Недоступен общий сетевой диск \\\\FS01\\public', 'После обновления Windows пользователи отдела не могут подключить сетевой диск. Ошибка 0x80070035.', 'network', 'critical', 'in_progress', userId, adminId],
      ['Запрос доступа к GitHub для нового разработчика', 'Нужны права Write на репозитории Vporter и доступ к CI secrets.', 'access', 'high', 'open', userId, null],
      ['Заменить SSL-сертификат внутреннего портала', 'Сертификат истекает через 14 дней. Подготовить цепочку и проверить автообновление.', 'infra', 'high', 'open', userId, adminId],
      ['Настроить VPN для удалённого сотрудника', 'Установлен клиент, но handshake зависает на этапе авторизации.', 'network', 'medium', 'closed', userId, adminId],
      ['Добавить второй принтер в кабинет 204', 'Необходимо настроить печать по сети и драйверы для macOS.', 'hardware', 'low', 'closed', userId, adminId],
      ['Обновить runners для GitHub Actions', 'Плановое обновление self-hosted runner перед релизом Vporter.', 'vporter', 'medium', 'in_progress', adminId, adminId],
    ];
    for (const [title, description, category, priority, status, requester, assignee] of samples) {
      await pool.query(
        `INSERT INTO tickets (title, description, category, priority, status, requester_id, assignee_id, closed_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7, CASE WHEN $5::varchar = 'closed' THEN NOW() - INTERVAL '2 hours' ELSE NULL END)`,
        [title, description, category, priority, status, requester, assignee],
      );
    }
    await pool.query(
      `INSERT INTO ticket_links (ticket_id, type, title, url, reference, created_by)
       SELECT t.id, 'branch', 'feature/service-desk-webhook', 'https://github.com/VonJuel/Vporter/tree/feature/service-desk-webhook', 'feature/service-desk-webhook', $1
       FROM tickets t WHERE t.category = 'vporter'`,
      [adminId],
    );
  }
}
