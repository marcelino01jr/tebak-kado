import type { GiftGameState, GiftPackage } from '../types/gift';

export async function post<T>(url: string, body: object, signal?: AbortSignal): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Gift-Session': sessionStorage.getItem('giftSession') ?? '',
      },
      body: JSON.stringify(body),
      signal,
    });
  } catch {
    throw new Error('Server paket tidak dapat dihubungi. Coba lagi sebentar.');
  }
  const data = await response.json().catch(() => null);
  if (response.status === 401 || response.status === 403) {
    window.dispatchEvent(new Event('gift-access-changed'));
  }
  if (!response.ok || !data) {
    throw new Error(data?.error || 'Server paket tidak tersedia. Coba lagi sebentar.');
  }
  return data;
}

export function saveGiftPackage(pkg: GiftPackage) {
  return post<{ code: string }>('/api/packages', pkg);
}

export function startGiftGame(code: string, signal?: AbortSignal) {
  return post<GiftGameState>('/api/games', { code }, signal);
}

export function playGiftTurn(game: GiftGameState, guess: string) {
  return post<GiftGameState>(`/api/games/${game.id}/turn`, { guess, wrongCount: game.wrongCount });
}
