import 'dotenv/config';

export const config = {
  port: Number(process.env.SERVER_PORT ?? 3000),
  databaseUrl: process.env.DATABASE_URL ?? 'postgresql://servicedesk:change_me_in_production@localhost:5432/servicedesk',
  jwtSecret: process.env.JWT_SECRET ?? 'dev-only-secret-change-me-please-1234567890',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '12h',
  adminEmail: (process.env.ADMIN_EMAIL ?? 'admin@servicedesk.local').toLowerCase(),
  adminPassword: process.env.ADMIN_PASSWORD ?? 'Admin123!',
  seedDemo: process.env.SEED_DEMO !== 'false',
  clientOrigin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173',
  githubRepo: process.env.GITHUB_REPO ?? 'VonJuel/Vporter',
  githubToken: process.env.GITHUB_TOKEN ?? '',
  githubDefaultBranch: process.env.GITHUB_DEFAULT_BRANCH ?? 'main',
  githubWebhookSecret: process.env.GITHUB_WEBHOOK_SECRET ?? '',
};
