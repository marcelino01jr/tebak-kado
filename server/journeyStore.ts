import { DatabaseSync } from 'node:sqlite';
import { resolve } from 'node:path';
import type { Journey } from './adventure.ts';
import { AccessError, SupabaseSchemaMissingError } from './supabaseGiftStore.ts';

interface Snapshot {
  version: number;
  state: Journey | null;
  photo?: string;
}

export interface JourneyStore {
  read(token: string, photo: boolean): Promise<Snapshot>;
  write(token: string, version: number, state: Journey, photo?: string): Promise<boolean>;
  close?(): void;
}

export function sqliteJourney(directory?: string): JourneyStore {
  const db = new DatabaseSync(resolve(directory || '.data', 'gifts.sqlite'));
  db.exec(`
    CREATE TABLE IF NOT EXISTS adventure (
      id INTEGER PRIMARY KEY CHECK (id = 1), version INTEGER NOT NULL,
      state TEXT, Marcel TEXT, Mentari TEXT
    );
    INSERT OR IGNORE INTO adventure(id, version) VALUES (1, 0);
  `);
  return {
    async read(player, photo) {
      const row = db.prepare(photo ? 'SELECT * FROM adventure' : 'SELECT version,state FROM adventure').get()!;
      return {
        version: Number(row.version), state: JSON.parse(String(row.state)),
        photo: row[player === 'Marcel' ? 'Mentari' : 'Marcel'] as string | undefined,
      };
    },
    async write(player, version, state, photo) {
      const result = db.prepare(`UPDATE adventure SET version=version+1, state=?,
        Marcel=coalesce(?,Marcel), Mentari=coalesce(?,Mentari) WHERE version=?`)
        .run(JSON.stringify(state), player === 'Marcel' ? photo ?? null : null,
          player === 'Mentari' ? photo ?? null : null, version);
      return result.changes === 1;
    },
    close: () => db.close(),
  };
}

export function supabaseJourney(url: string, key: string, secret?: string): JourneyStore {
  async function call(token: string, params: object) {
    if (!secret) throw new SupabaseSchemaMissingError('GIFT_ADVENTURE_KEY belum diatur di server.');
    const response = await fetch(new URL('/rest/v1/rpc/natal_adventure', url), {
      method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ session_token: token, server_key: secret, params }),
      signal: AbortSignal.timeout(12000), redirect: 'error',
    });
    if (response.status === 404) throw new SupabaseSchemaMissingError('Jalankan DDL Petualangan Natal di Supabase.');
    if (!response.ok) throw new Error('Adventure RPC HTTP ' + response.status);
    const value = await response.json();
    if (value?.error === 'server') throw new SupabaseSchemaMissingError('Periksa kunci server untuk Petualangan Natal.');
    if (value?.error) throw new AccessError(value.error);
    return value;
  }
  return {
    read: (token, photo) => call(token, { photo }),
    write: (token, version, state, photo) => call(token, { version, state, photo }),
  };
}
