import { createApp } from './app.js';
import { config } from './config.js';
import { migrateAndSeed } from './db/migrate.js';
import { pool } from './db.js';

async function start() {
  for (let attempt = 1; attempt <= 15; attempt++) {
    try {
      await pool.query('SELECT 1');
      break;
    } catch (error) {
      if (attempt === 15) throw error;
      console.log(`Ожидание PostgreSQL (${attempt}/15)...`);
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  }
  await migrateAndSeed();
  const app = createApp();
  app.listen(config.port, '0.0.0.0', () => {
    console.log(`Mini Service Desk API запущен: http://localhost:${config.port}/api/health`);
    console.log(`Интеграция Vporter: https://github.com/${config.githubRepo}`);
  });
}

start().catch((error) => {
  console.error('Не удалось запустить сервер:', error);
  process.exit(1);
});
