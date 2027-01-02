import path from 'node:path';
import express from 'express';
import compression from 'compression';
import { config, rootDir } from './config.js';
import { pool } from './db.js';
import { PLAN_TEMPLATES } from './templates.js';
import { requireAuth } from './auth.js';
import { authRouter } from './routes/auth.js';
import { planBooksRouter } from './routes/planBooks.js';
import { diariesRouter } from './routes/diary.js';
import { countdownsRouter } from './routes/countdowns.js';
import { focusRouter } from './routes/focus.js';
import { settingsRouter } from './routes/settings.js';
import { calendarRouter } from './routes/calendar.js';
import { shopRouter } from './routes/shop.js';
import { migrate } from './migrate.js';

const app = express();
app.disable('x-powered-by');
app.use(compression());
app.use(express.json({ limit: '1mb' }));

app.use(
  express.static(path.join(rootDir, 'public'), {
    index: 'index.html',
    maxAge: 0,
    etag: true,
  }),
);

const api = express.Router();
api.use((req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});
api.use('/auth', authRouter);
api.get('/templates', requireAuth, (req, res) => res.json({ templates: PLAN_TEMPLATES }));
api.use(planBooksRouter);
api.use(diariesRouter);
api.use(countdownsRouter);
api.use(focusRouter);
api.use(settingsRouter);
api.use(calendarRouter);
api.use(shopRouter);
api.use((req, res) => res.status(404).json({ error: '接口不存在' }));
app.use('/api', api);

app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  return res.sendFile(path.join(rootDir, 'public', 'index.html'));
});

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  const status = Number.isInteger(err.status) && err.status >= 400 ? err.status : 500;
  if (status >= 500) console.error('[server error]', err);
  if (req.path.startsWith('/api')) {
    return res.status(status).json({ error: status >= 500 ? '服务器开小差了，请稍后再试' : err.message });
  }
  return res.status(status).send('Error');
});

async function start() {
  try {
    await pool.query('SELECT 1');
    await migrate();
  } catch (err) {
    console.error('无法连接 MySQL，请检查 .env 配置并先运行 npm run db:init');
    console.error(err.message);
    process.exit(1);
  }
  const server = app.listen(config.port, config.host, () => {
    console.log(`拾光手记已启动：http://${config.host}:${config.port}`);
  });

  const cleanup = async () => {
    try {
      await pool.query('DELETE FROM sessions WHERE expires_at < ?', [Date.now()]);
      await pool.query('DELETE FROM countdowns WHERE target_date < ?', [
        new Intl.DateTimeFormat('en-CA', {
          timeZone: config.timezone,
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
        }).format(new Date()),
      ]);
    } catch (err) {
      console.error('[cleanup]', err.message);
    }
  };
  cleanup();
  const timer = setInterval(cleanup, 30 * 60 * 1000);
  timer.unref();

  const shutdown = async () => {
    server.close();
    await pool.end().catch(() => {});
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start();
