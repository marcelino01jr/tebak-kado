import { randomBytes, scrypt } from 'node:crypto';
import { promisify } from 'node:util';
import { validRound } from '../src/utils/choices.ts';
import express from 'express';
import { advance, InvalidMove, newJourney, viewJourney } from './adventure.ts';
import { sqliteJourney, supabaseJourney } from './journeyStore.ts';
import { createLocalQuiz } from './localQuiz.ts';
import type { ErrorRequestHandler } from 'express';
import type { GiftPackage } from '../src/types/gift.ts';
import { SAVED_PACKAGE_CODE } from '../src/utils/packageCodec.ts';
import { createSqliteGiftStore } from './sqliteGiftStore.ts';
import { AccessError, createSupabaseGateway, createSupabaseGiftStore, SupabaseSchemaMissingError } from './supabaseGiftStore.ts';

const derive = promisify(scrypt);
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;

function isText(value: unknown, max: number, required = false): value is string {
  return typeof value === 'string' && value.length <= max && (!required || value.trim().length > 0);
}

function isGiftPackage(value: unknown): value is GiftPackage {
  if (!value || typeof value !== 'object') return false;
  const { f, t, a, alt, p, v, m, c } = value as Partial<GiftPackage>;
  return isText(f, 30, true) && isText(t, 30, true) && isText(a, 60, true)
    && Array.isArray(alt) && alt.every(answer => isText(answer, 100, true)) && alt.join(',').length <= 100
    && typeof p === 'number' && Number.isSafeInteger(p) && p >= 0 && p <= 999999999999
    && isText(v, 120) && isText(m, 300)
    && Array.isArray(c) && c.length >= 3 && c.length <= 5 && c.every(clue => isText(clue, 160, true));
}

interface GiftEnvironment {
  GIFT_DATA_DIR?: string;
  GIFT_ADVENTURE_KEY?: string;
  GIFT_BIRTHDAY_MARCEL?: string;
  GIFT_BIRTHDAY_MENTARI?: string;
  NEXT_PUBLIC_SUPABASE_URL?: string;
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?: string;
}

export function createGiftApi(env: GiftEnvironment = process.env) {
  const url = env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (Boolean(url) !== Boolean(key)) {
    throw new Error('Isi URL dan publishable key Supabase di .env.');
  }
  const supabase = url && key ? createSupabaseGateway(url, key) : null;
  const legacy = supabase ? createSqliteGiftStore(env.GIFT_DATA_DIR, true) : null;
  const local = supabase ? null : createSqliteGiftStore(env.GIFT_DATA_DIR);
  const quiz = local ? createLocalQuiz(env.GIFT_DATA_DIR) : null;
  const gateway: (action: string, data: object, token: string | null) => Promise<{ unlocked: boolean; player: string; partner: string } | null> = supabase ?? quiz!.gateway;

  const journeys = url && key ? supabaseJourney(url, key, env.GIFT_ADVENTURE_KEY) : sqliteJourney(env.GIFT_DATA_DIR);
  const birthdays = new Map([
    ['Marcel', env.GIFT_BIRTHDAY_MARCEL],
    ['Mentari', env.GIFT_BIRTHDAY_MENTARI],
  ]);
  const failures = new Map<string, { count: number; until: number }>();
  const app = express();
  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.use('/api/adventure/prepare', express.json({ limit: '400kb' }));
  app.use('/api', express.json({ limit: '16kb' }));

  app.use('/api', (req, res, next) => {
    const token = req.get('X-Gift-Session') ?? '';
    res.locals.token = UUID.test(token) ? token : null;
    next();
  });

  app.post('/api/couple/:action', async (req, res, next) => {
    const action = req.params.action;
    if (!['login', 'status', 'logout', 'publish', 'answer'].includes(action) || !req.is('application/json')) {
      res.status(400).json({ error: 'Permintaan tidak valid.' });
      return;
    }
    try {
      if (action === 'login') {
        const { player, code } = req.body ?? {};
        const expected = birthdays.get(player);
        if (!birthdays.has(player)) throw new AccessError('login');
        if (!expected || !/^[0-9]{8}$/.test(expected)) {
          throw new SupabaseSchemaMissingError('Tanggal lahir pemain belum dikonfigurasi di server.');
        }
        const now = Date.now();
        for (const [id, entry] of failures) {
          if (entry.until <= now) failures.delete(id);
        }
        const id = req.ip + '/' + player;
        const entry = failures.get(id) ?? { count: 0, until: now + 60000 };
        failures.set(id, entry);
        if (entry.count >= 5) {
          res.set('Retry-After', String(Math.ceil((entry.until - now) / 1000)));
          res.status(429).json({ error: 'Terlalu banyak percobaan. Coba lagi dalam satu menit.' });
          return;
        }
        function reject(reason: string): never {
          entry.count++;
          failures.set(id, entry);
          throw new AccessError(reason);
        }
        if (code !== expected) reject('login');
        const login = (params: Record<string, string>) => supabase
          ? supabase('private_login', { player, server_key: env.GIFT_ADVENTURE_KEY, params }, null)
          : quiz!.privateLogin(player, params);
        const stored = await login({ mode: 'challenge' }) as { prompt: string | null; salt: string | null };
        const setup = !stored.prompt;
        const { answer, prompt, mode } = req.body;
        if (!mode) {
          res.json({ challenge: true, setup, prompt: stored.prompt });
          return;
        }
        if (mode !== (setup ? 'setup' : 'verify')) reject('private');
        if (!isText(answer, 120, true)) reject('private');
        const normalized = answer.trim().normalize('NFKC').toLowerCase().replace(/\s+/g, ' ');
        const params: Record<string, string> = { mode };
        if (setup) {
          if (!isText(prompt, 160, true) || prompt.trim().length < 6) throw new AccessError('weak');
          const question = prompt.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ');
          // A short answer may also occur inside an unrelated word in the question.
          const disclosed = /^[\p{L}\p{N}]+$/u.test(normalized)
            ? question.split(/[^\p{L}\p{N}]+/u).includes(normalized)
            : question.includes(normalized);
          if (normalized === code || normalized === player.toLowerCase() || disclosed) {
            throw new AccessError('weak');
          }
          params.prompt = prompt.trim();
          params.salt = randomBytes(16).toString('hex');
        }
        // Count pending attempts too, so concurrent guesses share the same limit.
        if (entry.count >= 5) throw new AccessError('private');
        entry.count++;
        failures.set(id, entry);
        params.digest = ((await derive(normalized, stored.salt ?? params.salt, 64)) as Buffer).toString('hex');
        const result = await login(params);
        failures.delete(id);
        res.json(result);
        return;
      }
      if (action === 'publish' && !validRound(req.body?.items)) throw new AccessError('invalid');
      const result = await gateway(action, req.body, res.locals.token);
      res.json(result);
    } catch (error) {
      next(error);
    }
  });

  app.use('/api', async (_req, res, next) => {
    try {
      const token = res.locals.token;
      if (!token) throw new AccessError('login');
      const state = await gateway('status', {}, token);
      if (!state?.unlocked) throw new AccessError('locked');
      res.locals.player = state.player;
      res.locals.partner = state.partner;
      res.locals.store = supabase ? createSupabaseGiftStore(supabase, token) : local;
      next();
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/adventure/:action', async (req, res, next) => {
    try {
      const { player, partner, token } = res.locals;
      const id = supabase ? token : player;
      const action = req.params.action;
      const data = req.body ?? {};
      const photo = action === 'prepare' ? data.photo : undefined;
      if (action === 'prepare' && (typeof photo !== 'string' || photo.length > 350000 ||
          !/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+=*$/.test(photo))) {
        throw new InvalidMove('Pilih foto lain yang bisa dibaca.');
      }

      // Reapply a move after a concurrent partner write only if this player's turn is still current.
      for (let attempt = 0; attempt < 4; attempt++) {
        const snapshot = await journeys.read(id, action === 'photo');
        const state = snapshot.state ?? newJourney();
        if (action === 'photo') {
          res.json({ photo: viewJourney(state, player, partner, snapshot.version).me.completed >= 6 ? snapshot.photo : null });
          return;
        }
        if (action === 'status') {
          res.json(viewJourney(state, player, partner, snapshot.version));
          return;
        }
        if (data.revision !== state.players[player].revision) {
          throw new InvalidMove('Langkah ini sudah berubah. Periksa progres terbaru.');
        }
        const feedback = advance(state, player, partner, action, data, isGiftPackage);
        if (await journeys.write(id, snapshot.version, state, photo)) {
          res.json({ ...viewJourney(state, player, partner, snapshot.version + 1), feedback });
          return;
        }
      }
      throw new InvalidMove('Koneksi sedang sibuk. Ulangi langkah ini.');
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/packages', async (req, res, next) => {
    if (!isGiftPackage(req.body)) {
      res.status(400).json({ error: 'Isi paket tidak valid. Cek kembali isianmu.' });
      return;
    }
    try {
      res.status(201).json({ code: await res.locals.store.save({ ...req.body, f: res.locals.player, t: res.locals.partner }) });
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/games', async (req, res, next) => {
    const code = req.body?.code;
    const savedCode = typeof code === 'string' && SAVED_PACKAGE_CODE.test(code) ? code.toUpperCase() : '';
    try {
      const game = savedCode ? (await legacy?.start(savedCode)) ?? await res.locals.store.start(savedCode) : null;
      if (!game) {
        res.status(404).json({ error: 'Kode paket tidak ditemukan. Cek lagi kode yang kamu terima.' });
        return;
      }
      res.status(201).json(game);
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/games/:id/turn', async (req, res, next) => {
    const { id } = req.params;
    const { guess, giveUp, wrongCount } = req.body ?? {};
    if (!Number.isInteger(wrongCount) || wrongCount < 0 || wrongCount > 2147483646 || giveUp === true || !isText(guess, 60, true)) {
      res.status(400).json({ error: 'Tebakan tidak valid.' });
      return;
    }
    try {
      const action = { guess, wrongCount };
      const game = UUID.test(id) ? (await legacy?.turn(id, action)) ?? await res.locals.store.turn(id, action) : null;
      if (!game) {
        res.status(404).json({ error: 'Permainan tidak ditemukan. Buka ulang kode paketmu.' });
        return;
      }
      res.json(game);
    } catch (error) {
      next(error);
    }
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Alamat API tidak ditemukan.' });
  });

  const handleError: ErrorRequestHandler = (error, _req, res, next) => {
    if (res.headersSent) {
      next(error);
      return;
    }
    if (error instanceof InvalidMove) {
      res.status(409).json({ error: error.message });
      return;
    }
    if (error instanceof AccessError) {
      const messages: Record<string, string> = {
        login: 'Periksa nama dan tanggal lahirmu, atau masuk lagi jika sesi berakhir.',
        private: 'Jawaban belum cocok. Coba lagi atau kembali ke halaman masuk.',
        weak: 'Gunakan pertanyaan minimal 6 karakter. Hindari nama, tanggal lahir, atau jawaban yang tertulis di pertanyaan.',
        locked: 'Selesaikan kuis pasanganmu dulu.',
        changed: 'Kuis sudah berubah. Muat ulang untuk melihat pertanyaan baru.',
        invalid: 'Lengkapi tiga pertanyaan beserta jawabannya.',
      };
      const status = error.message === 'login' ? 401 : error.message === 'locked' ? 403 : 400;
      res.status(status).json({ error: messages[error.message] ?? 'Permintaan tidak valid.' });
      return;
    }
    if (error instanceof SupabaseSchemaMissingError) {
      res.status(503).json({ error: error.message });
      return;
    }
    if (error.status === 400 || error.status === 413) {
      res.status(error.status).json({ error: 'Data yang dikirim tidak valid atau terlalu besar.' });
      return;
    }
    console.error(error);
    res.status(500).json({ error: 'Server sedang bermasalah. Coba lagi sebentar.' });
  };
  app.use(handleError);

  return {
    app,
    close() {
      journeys.close?.();
      local?.close?.();
      quiz?.close();
      legacy?.close?.();
    },
  };
}
