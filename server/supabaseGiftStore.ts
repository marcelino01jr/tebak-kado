import type { GiftGameState } from '../src/types/gift.ts';
import { generateResiNo, SAVED_PACKAGE_CODE } from '../src/utils/packageCodec.ts';
import type { GiftStore } from './giftStore.ts';

type SupabaseGame = Omit<GiftGameState, 'resiNo'> & { code: string };

export class SupabaseSchemaMissingError extends Error {}

function asGame(row: SupabaseGame | null): GiftGameState | null {
  if (!row) return null;
  if (row.done && !row.won) {
    throw new SupabaseSchemaMissingError('Jalankan DDL permainan Natal terbaru di Supabase, lalu buka kembali paketnya.');
  }
  const { code, ...state } = row;
  return { ...state, resiNo: generateResiNo(code) };
}

export function createSupabaseGateway(projectUrl: string, key: string) {
  const url = new URL(projectUrl);
  const isLocal = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if ((url.protocol !== 'https:' && !(isLocal && url.protocol === 'http:')) || url.username || url.password) {
    throw new Error('Gunakan URL HTTPS proyek Supabase di .env.');
  }

  return async function gateway<T>(action: string, data: object, token: string | null): Promise<T | null> {
    const login = action === 'private_login';
    const name = login ? 'natal_private_login' : 'kado_pasangan';
    const body = login ? data : { action, data, session_token: token };
    const response = await fetch(new URL('/rest/v1/rpc/' + name, url), {
      method: 'POST',
      headers: { apikey: key, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) {
      const details = await response.json().catch(() => null);
      if (details?.code === 'PGRST202') {
        throw new SupabaseSchemaMissingError(login ? 'Jalankan DDL pertanyaan pribadi di Supabase.' : 'Migrasi Tebak Kado belum terpasang di Supabase.');
      }
      const code = typeof details?.code === 'string' && /^[A-Z0-9]{5,8}$/.test(details.code)
        ? ` (${details.code})`
        : '';
      throw new Error(`Supabase ${name} returned HTTP ${response.status}${code}`);
    }
    if (response.status === 204) return null;
    const value = await response.json();
    if (value?.error === 'server') throw new SupabaseSchemaMissingError('Periksa kunci server untuk login.');
    if (value?.error) throw new AccessError(value.error);
    return value;
  };
}

export class AccessError extends Error {}

export function createSupabaseGiftStore(gateway: ReturnType<typeof createSupabaseGateway>, token: string): GiftStore {
  return {
    async save(pkg) {
      const code = await gateway<string>('save', { gift: pkg }, token);
      if (typeof code !== 'string' || !SAVED_PACKAGE_CODE.test(code)) {
        throw new Error('Supabase tidak mengembalikan kode paket yang valid.');
      }
      return code;
    },
    start: async code => asGame(await gateway<SupabaseGame>('start', { package_code: code }, token)),
    turn: async (id, action) => asGame(await gateway<SupabaseGame>('turn', {
      game_id: id,
      guess_text: action.guess,
      give_up: false,
      expected_wrong_count: action.wrongCount,
    }, token)),
  };
}
