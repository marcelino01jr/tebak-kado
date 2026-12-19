import express from 'express';
import { createGiftApi } from '../server/giftApi.ts';

// Vercel uses Supabase only. Never fall back to a local database on a cold start.
function server() {
  const app = express();
  app.disable('x-powered-by');
  const env = process.env;
  const configured = env.NEXT_PUBLIC_SUPABASE_URL?.startsWith('https://')
    && env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim()
    && env.GIFT_ADVENTURE_KEY?.trim()
    && /^\d{8}$/.test(env.GIFT_BIRTHDAY_MARCEL ?? '')
    && /^\d{8}$/.test(env.GIFT_BIRTHDAY_MENTARI ?? '');
  if (!configured) {
    app.use((_req, res) => {
      res.set('Cache-Control', 'no-store').status(503).json({
        error: 'Periksa lima environment variable di Vercel, lalu deploy ulang.',
      });
    });
    return app;
  }
  const api = createGiftApi(env);
  app.get('/api/health', (_req, res) => {
    res.set('Cache-Control', 'no-store').json({ ok: true });
  });
  app.use(api.app);
  return app;
}

export default server();
