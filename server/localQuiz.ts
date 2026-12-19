import { randomUUID, timingSafeEqual } from 'node:crypto';
import { resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { AccessError } from './supabaseGiftStore.ts';

interface Pair { question: string; answer: string }
interface Input {
  player?: string;
  items?: Pair[];
  answers?: string[];
  revision?: string;
}

export function createLocalQuiz(directory?: string) {
  const db = new DatabaseSync(resolve(directory || '.data', 'gifts.sqlite'));
  db.exec('CREATE TABLE IF NOT EXISTS couple (player TEXT PRIMARY KEY, login_code TEXT UNIQUE, questions TEXT, revision TEXT)');
  db.exec('CREATE TABLE IF NOT EXISTS quiz_progress (player TEXT PRIMARY KEY, revision TEXT)');
  db.exec('CREATE TABLE IF NOT EXISTS private_questions (player TEXT PRIMARY KEY, prompt TEXT NOT NULL, salt TEXT NOT NULL, digest TEXT NOT NULL)');
  const insert = db.prepare('INSERT OR IGNORE INTO couple(player, login_code) VALUES (?, ?)');
  for (const name of ['Marcel', 'Mentari']) insert.run(name, randomUUID());
  const find = db.prepare('SELECT * FROM couple WHERE player = ?');
  const sessions = new Map<string, { player: string; expires: number; passed?: string }>();

  async function gateway(action: string, data: Input, token: string | null) {
    if (action === 'login') {
      const name = data.player;
      if (!name || !['Marcel', 'Mentari'].includes(name)) {
        throw new AccessError('login');
      }
      token = randomUUID();
      const passed = db.prepare('SELECT revision FROM quiz_progress WHERE player=?').get(name)?.revision as string | undefined;
      sessions.set(token, { player: name, passed, expires: Date.now() + 43200000 });
    }
    const session = token && sessions.get(token);
    if (!session || session.expires <= Date.now()) throw new AccessError('login');
    if (action === 'logout') {
      sessions.delete(token!);
      return null;
    }
    const player = session.player;
    const partner = player === 'Marcel' ? 'Mentari' : 'Marcel';
    if (action === 'publish') {
      const items = data.items;
      if (!Array.isArray(items) || items.length !== 3 || items.some(item =>
        typeof item?.question !== 'string' || !item.question.trim() || item.question.length > 160 ||
        typeof item.answer !== 'string' || !item.answer.trim() || item.answer.length > 80
      )) throw new AccessError('invalid');
      db.prepare('UPDATE couple SET questions=?, revision=? WHERE player=?')
        .run(JSON.stringify(items), randomUUID(), player);
    }
    const other = find.get(partner)!;
    const revision = other.revision as string | null;
    const items: Pair[] | null = JSON.parse(String(other.questions));
    let score = null;
    if (action === 'answer') {
      if (!items || !revision || revision !== data.revision) throw new AccessError('changed');
      score = items.filter((item, i) =>
        item.answer.trim().toLowerCase() === String(data.answers?.[i] ?? '').trim().toLowerCase()
      ).length;
      if (score >= 2) {
        db.prepare('INSERT OR REPLACE INTO quiz_progress VALUES (?, ?)').run(player, revision);
        session.passed = revision;
      }
    }
    return {
      player, partner, token, revision, score,
      own: JSON.parse(String(find.get(player)!.questions)),
      questions: items?.map(item => item.question) ?? null,
      unlocked: Boolean(revision && session.passed === revision),
    };
  }
  async function privateLogin(player: string, params: Record<string, string>) {
    const row = db.prepare('SELECT * FROM private_questions WHERE player = ?').get(player);
    if (params.mode === 'challenge') return { prompt: row?.prompt ?? null, salt: row?.salt ?? null };
    if (params.mode === 'setup' && !row) {
      const result = db.prepare('INSERT OR IGNORE INTO private_questions VALUES (?,?,?,?)')
        .run(player, params.prompt, params.salt, params.digest);
      if (!result.changes) throw new AccessError('private');
    } else if (params.mode !== 'verify' || !row ||
        !timingSafeEqual(Buffer.from(String(row.digest)), Buffer.from(params.digest))) {
      throw new AccessError('private');
    }
    return gateway('login', { player }, null);
  }

  return { gateway, privateLogin, close: () => db.close() };
}
