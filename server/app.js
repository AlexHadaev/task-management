import express from 'express';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import HttpError from './errors/http-error.js';
import { createRouter } from './routes/index.js';

export function createApp(options = {}) {
  const app = express();
  app.use(express.json({ limit: '12mb' }));
  app.use(cors());

  app.use('/api', createRouter(options));

  const serverDirectory = dirname(fileURLToPath(import.meta.url));
  const clientDist = [
    join(serverDirectory, '..', 'client', 'dist'),
    join(serverDirectory, '..', 'dist'),
  ].find(existsSync);
  if (clientDist) {
    app.use(express.static(clientDist));
    app.get('*', (req, res, next) => {
      if (req.path === '/api' || req.path.startsWith('/api/')) return next();
      res.sendFile(join(clientDist, 'index.html'));
    });
  }

  app.use((req, res) => res.status(404).json({ error: 'Маршрут не найден' }));
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    const status = error instanceof HttpError ? error.status : 500;
    if (status === 500) console.error(error);
    res.status(status).json({ error: status === 500 ? 'Внутренняя ошибка сервера' : error.message });
  });

  return app;
}