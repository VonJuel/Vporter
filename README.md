# SDesk — Mini Service Desk с интеграцией Vporter

Упрощённый аналог osTicket для внутренней IT-поддержки: заявки, роли, очередь, дашборд и связь инцидентов с разработкой в GitHub-репозитории **[VonJuel/Vporter](https://github.com/VonJuel/Vporter)**.

![Дашборд Mini Service Desk](docs/screenshots/dashboard.png)

<details>
  <summary>Скриншоты интерфейса</summary>
  <br>
  <p><strong>Страница входа</strong></p>
  <img src="docs/screenshots/login.png" alt="Вход" width="900">
  <p><strong>Очередь заявок и карточка инцидента</strong></p>
  <img src="docs/screenshots/tickets.png" alt="Очередь заявок" width="900">
  <img src="docs/screenshots/ticket-drawer.png" alt="Карточка заявки" width="900">
  <p><strong>Интеграция Vporter</strong></p>
  <img src="docs/screenshots/integration.png" alt="Vporter интеграция" width="900">
</details>

## Возможности

- **Заявки**: создание, редактирование, просмотр подробной карточки, приоритеты (`Низкий`, `Средний`, `Высокий`, `Критичный`) и статусы (`Open`, `In Progress`, `Closed`).
- **Роли и авторизация**:
  - `user` видит только свои заявки, редактирует их, закрывает открытые и пишет комментарии;
  - `admin` видит все обращения, меняет статусы, приоритеты и исполнителей, пишет **внутренние заметки**, меняет роли пользователей и удаляет заявки.
- **Комментарии и история**: публичная переписка, внутренние заметки для админов, журнал изменений по каждой заявке.
- **Поиск и фильтры**: поиск по номеру/заголовку/описанию, фильтры по статусу, приоритету и категории, сортировка и пагинация.
- **Дашборд**: KPI, диаграмма закрытых заявок, распределение по приоритетам, активность за неделю, нагрузка администраторов и последние обращения.
- **Интеграция Vporter / GitHub**:
  - метаданные репозитория, ветки, коммиты, Pull Request и Issues;
  - корректная обработка пустого репозитория и подсказка для первого `git push`;
  - создание ветки в Vporter прямо из карточки заявки (`sd-<номер>-fix`);
  - создание GitHub Issue из заявки и привязка существующих веток/коммитов/PR/Issues к `SD-номеру`;
  - **GitHub Webhook**: коммиты с текстом `SD-3` прикрепляются к заявке №3 и попадают в её внутренние заметки; закрытие/переоткрытие связанного GitHub Issue меняет статус заявки.

## Стек

- Frontend: React 18, TypeScript, Vite, React Router, Lucide Icons, собственный адаптивный CSS.
- Backend: Node.js 22, Express.js, TypeScript, JWT, bcrypt, Helmet, rate-limit, `pg`.
- База данных: PostgreSQL 16 (автоматическая миграция и демо-данные при старте).
- Запуск: Docker Compose (PostgreSQL + backend + frontend с Nginx reverse proxy).

## Быстрый запуск через Docker

Требования: **Docker Desktop / Docker Engine + Docker Compose v2**.

```bash
# 1. Создайте .env (необязательно — есть безопасные для локального теста значения по умолчанию)
cp .env.example .env

# 2. Сборка и запуск всех контейнеров
docker compose up -d --build

# 3. Проверить состояние
docker compose ps
curl http://localhost:8080/api/health
```

Откройте **[http://localhost:8080](http://localhost:8080)**.

Остановка: `docker compose down`. Полный сброс данных вместе с PostgreSQL volume: `docker compose down -v`.

### Демо-учётные записи

| Роль | Email | Пароль |
|---|---|---|
| Администратор | `admin@servicedesk.local` | `Admin123!` |
| Пользователь | `user@servicedesk.local` | `User123!` |

> Перед публикацией сервера задайте собственные `JWT_SECRET`, `ADMIN_PASSWORD`, `POSTGRES_PASSWORD` в `.env`. На странице входа есть кнопки быстрой подстановки демо-данных.

## Запуск для разработки без Docker (кроме PostgreSQL)

Нужны Node.js 20+ и локальный PostgreSQL.

```bash
npm install
# Поднимите только PostgreSQL в Docker:
docker compose up -d db

# В PowerShell / bash задайте DATABASE_URL (или создайте server/.env):
# DATABASE_URL=postgresql://servicedesk:change_me_in_production@localhost:5432/servicedesk
export DATABASE_URL="postgresql://servicedesk:change_me_in_production@localhost:5432/servicedesk"
export CLIENT_ORIGIN="http://localhost:5173"
npm run dev
```

- Frontend dev-сервер: `http://localhost:5173` (Vite проксирует `/api` на `http://localhost:3000`).
- API: `http://localhost:3000/api/health`.

Полезные команды:

```bash
npm run build      # production-сборка backend и frontend
npm run typecheck  # проверка TypeScript
npm test           # тесты серверных валидаторов
```

## Настройка интеграции Vporter

В `docker-compose.yml` или `.env` используются параметры:

```env
GITHUB_REPO=VonJuel/Vporter
GITHUB_DEFAULT_BRANCH=main
GITHUB_TOKEN=
GITHUB_WEBHOOK_SECRET=
```

### 1. Доступ только на чтение (по умолчанию)

Публичный репозиторий `VonJuel/Vporter` читается через публичный GitHub API без токена. Есть ограничение GitHub API — примерно 60 запросов в час с одного IP; модуль кэширует ответ на 60 секунд.

### 2. Создание веток и GitHub Issues из заявок

Создайте Personal Access Token в GitHub (**Settings → Developer settings → Personal access tokens**):

- Classic token: права `repo` (или `public_repo`, если репозиторий публичный);
- Fine-grained token: доступ к репозиторию `VonJuel/Vporter`, permissions **Contents: Read and write** и **Issues: Read and write**.

Укажите токен в `.env` как `GITHUB_TOKEN` и перезапустите backend:

```bash
docker compose up -d --force-recreate backend
```

Токен хранится только на сервере и никогда не передаётся в браузер.

### 3. Webhook для автоматической синхронизации

1. Задайте длинную случайную строку в `GITHUB_WEBHOOK_SECRET` и перезапустите backend.
2. В GitHub откройте **VonJuel/Vporter → Settings → Webhooks → Add webhook**.
3. Укажите:
   - **Payload URL**: `https://ваш-домен/api/integrations/vporter/webhook` (если сервер локальный, используйте туннель вроде ngrok/cloudflared);
   - **Content type**: `application/json`;
   - **Secret**: значение `GITHUB_WEBHOOK_SECRET`;
   - **Events**: `Push` и `Issues`.
4. В сообщениях коммитов используйте идентификатор заявки, например: `fix(vpn): SD-3 исправлено подключение`. Коммит будет привязан к `SD-3`, а в заявке появится внутренняя заметка. Если Issue создан из Service Desk, закрытие этого Issue в GitHub автоматически закроет заявку.

### 4. Публикация кода этого проекта в `VonJuel/Vporter`

На момент разработки репозиторий `VonJuel/Vporter` пустой. Проект подготовлен как содержимое этого репозитория (`origin` уже может указывать на него):

```bash
git add .
git commit -m "feat: Mini Service Desk with Vporter integration"
git branch -M main
git push -u origin https://github.com/VonJuel/Vporter.git
```

После первого push в модуле **Vporter** появятся ветки и коммиты, а администраторы смогут создавать ветки исправлений прямо из карточек заявок. GitHub Actions workflow `.github/workflows/ci.yml` будет запускать тесты, проверку TypeScript и сборку проекта.

## API (основные маршруты)

Все маршруты, кроме `/api/health`, `/api/auth/login`, `/api/auth/register` и webhook, требуют заголовок `Authorization: Bearer <token>`.

- `POST /api/auth/login`, `POST /api/auth/register`, `GET /api/auth/me`
- `GET/POST /api/tickets`, `GET/PATCH/DELETE /api/tickets/:id`
- `POST /api/tickets/:id/comments`
- `POST /api/tickets/:id/links`, `DELETE /api/tickets/:id/links/:linkId`
- `GET /api/dashboard/stats`
- `GET /api/users` (`PATCH /api/users/:id/role` — только админ)
- `GET /api/integrations/vporter/overview`
- `POST /api/integrations/vporter/link-ticket`
- `POST /api/integrations/vporter/tickets/:ticketId/branch` (админ + `GITHUB_TOKEN`)
- `POST /api/integrations/vporter/tickets/:ticketId/issue` (админ + `GITHUB_TOKEN`)
- `POST /api/integrations/vporter/webhook` (подпись HMAC `X-Hub-Signature-256`)

## Структура проекта

```text
.
├── client/                 # React + TypeScript (Vite, Nginx в production)
│   ├── src/components/     # Layout, формы, карточка заявки
│   ├── src/pages/          # Login, Dashboard, Tickets, Users, Vporter
│   └── Dockerfile
├── server/                 # Express + TypeScript
│   ├── src/routes/         # auth, tickets, dashboard, users, integration
│   ├── src/db/migrate.ts   # идемпотентная схема БД и seed
│   └── Dockerfile
├── .github/workflows/ci.yml
├── docker-compose.yml
└── .env.example
```
