import { randomBytes, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync } from 'node:fs';
import { isAbsolute, relative, resolve, sep } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { GiftGameState, GiftPackage } from '../src/types/gift.ts';
import { generateResiNo, giftHint, isGuessMatch } from '../src/utils/packageCodec.ts';
import type { GiftStore, GiftTurn } from './giftStore.ts';

interface GameRow {
  code: string;
  payload: string;
  wrongCount: number;
  status: 'playing' | 'won' | 'lost';
}

function gameState(id: string, row: GameRow, pkg: GiftPackage): GiftGameState {
  const { f, t, c, a, p, v, m } = pkg;
  const done = row.status === 'won';
  return {
    id,
    resiNo: generateResiNo(row.code),
    sender: f,
    recipient: t,
    totalClues: c.length,
    clues: done ? c : c.slice(0, row.wrongCount + 1),
    wrongCount: row.wrongCount,
    bonusHint: done ? null : giftHint(a, row.wrongCount, c.length),
    done,
    won: row.status === 'won',
    result: done ? { a, p, v, m } : null,
  };
}

export function createSqliteGiftStore(directory?: string): GiftStore;
export function createSqliteGiftStore(directory: string | undefined, existingOnly: true): GiftStore | null;
export function createSqliteGiftStore(directory?: string, existingOnly = false): GiftStore | null {
  const dataDir = resolve(directory || '.data');
  const databasePath = resolve(dataDir, 'gifts.sqlite');
  if (existingOnly && !existsSync(databasePath)) return null;
  for (const staticDir of ['public', 'dist']) {
    const difference = relative(resolve(staticDir), dataDir);
    if (!isAbsolute(difference) && difference !== '..' && !difference.startsWith('..' + sep)) {
      throw new Error('GIFT_DATA_DIR harus berada di luar folder public dan dist.');
    }
  }
  mkdirSync(dataDir, { recursive: true });
  const db = new DatabaseSync(databasePath);
  db.exec(`
    PRAGMA busy_timeout = 5000;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS packages (
      code TEXT PRIMARY KEY,
      payload TEXT NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS games (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL REFERENCES packages(code),
      wrongCount INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'playing'
    ) STRICT;
  `);

  const insertPackage = db.prepare('INSERT INTO packages (code, payload) VALUES (?, ?) ON CONFLICT(code) DO NOTHING');
  const findPackage = db.prepare('SELECT payload FROM packages WHERE code = ?');
  const insertGame = db.prepare('INSERT INTO games (id, code) VALUES (?, ?)');
  const findGame = db.prepare('SELECT games.code, payload, wrongCount, status FROM games JOIN packages USING (code) WHERE id = ?');
  const updateGame = db.prepare("UPDATE games SET wrongCount = ?, status = ? WHERE id = ? AND wrongCount = ? AND status <> 'won'");

  return {
    save(pkg) {
      const payload = JSON.stringify(pkg);
      let code: string;
      do {
        code = 'PAKET-DB-' + randomBytes(10).toString('hex').toUpperCase();
      } while (insertPackage.run(code, payload).changes === 0);
      return code;
    },
    start(code) {
      const row = findPackage.get(code);
      if (!row) return null;
      const id = randomUUID();
      insertGame.run(id, code);
      const payload = String(row.payload);
      return gameState(id, { code, payload, wrongCount: 0, status: 'playing' }, JSON.parse(payload));
    },
    turn(id, action: GiftTurn) {
      const row = findGame.get(id) as unknown as GameRow | undefined;
      if (!row) return null;
      const pkg: GiftPackage = JSON.parse(row.payload);
      if (row.status !== 'won' && row.wrongCount === action.wrongCount) {
        const won = isGuessMatch(action.guess, pkg);
        const nextWrongCount = won ? row.wrongCount : row.wrongCount + 1;
        const status = won ? 'won' : 'playing';
        updateGame.run(nextWrongCount, status, id, row.wrongCount);
      }
      const current = findGame.get(id) as unknown as GameRow;
      return gameState(id, current, pkg);
    },
    close: () => db.close(),
  };
}
