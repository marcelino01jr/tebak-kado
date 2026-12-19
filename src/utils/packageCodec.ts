import type { GiftPackage } from '../types/gift';

export const SAVED_PACKAGE_CODE = /^PAKET-DB-[0-9A-F]{20}$/i;

export const EXAMPLE_CLUES: string[] = [
  'Bentuknya melengkung dan muat di tas kecil.',
  'Kepakai tiap hari, apalagi pas perjalanan jauh.',
  'Bikin dunia di sekitarmu jadi lebih sepi.',
  'Sering kelihatan di kepala orang-orang di kereta.',
  'Ada bantalan empuk di dua sisinya dan bisa dilipat.',
];

export const DEMO_PACKAGE: GiftPackage = {
  f: 'Raka',
  t: 'Nadia',
  a: 'Headphone Bluetooth',
  alt: ['headset', 'headset bluetooth'],
  p: 249000,
  v: 'Warna hitam',
  m: 'Ini paket contoh edisi Natal. Di paket aslinya, pesan hangat dari pasanganmu akan muncul di sini.',
  c: EXAMPLE_CLUES.slice(),
};

export const WRONG_MESSAGES: string[] = [
  'Belum tepat. Petunjuk berikutnya sudah dibuka.',
  'Hmm, bukan itu. Baca petunjuk barunya pelan-pelan ya.',
  'Masih meleset. Jangan menyerah, coba tebak lagi!',
  'Belum juga nih. Dia pasti senyum-senyum lihat kamu mikir.',
];

function toBase64Utf8(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary);
}

function fromBase64Utf8(b64: string): string {
  const binary = atob(b64);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function encodePackage(pkg: GiftPackage): string {
  return 'PAKET-' + toBase64Utf8(JSON.stringify(pkg));
}

export function decodePackage(rawCode: string): GiftPackage {
  const cleaned = rawCode.replace(/\s+/g, '');
  if (!cleaned.startsWith('PAKET-')) {
    throw new Error('format');
  }
  const parsed = JSON.parse(fromBase64Utf8(cleaned.slice(6)));
  if (!parsed || typeof parsed.a !== 'string' || !Array.isArray(parsed.c) || parsed.c.length < 1) {
    throw new Error('isi');
  }
  return {
    f: String(parsed.f || 'Dia'),
    t: String(parsed.t || 'Kamu'),
    a: String(parsed.a),
    alt: Array.isArray(parsed.alt) ? parsed.alt.map(String) : [],
    p: Number(parsed.p) || 0,
    v: String(parsed.v || ''),
    m: String(parsed.m || ''),
    c: parsed.c.slice(0, 5).map(String),
  };
}

export function normalizeText(str: string): string {
  return String(str)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

export function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);

  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(
        prev[j] + 1,
        cur[j - 1] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
    prev = cur;
  }
  return prev[n];
}

export function giftHint(answer: string, misses: number, total: number): string | null {
  const letters = Array.from(answer.trim());
  if (misses < total || letters.length < 2) return null;
  const visible = Math.min(misses - total + 1, Math.ceil(letters.length / 2));
  return letters.slice(0, visible).join('') + '•'.repeat(letters.length - visible);
}

export function isGuessMatch(guess: string, pkg: GiftPackage): boolean {
  const g = normalizeText(guess);
  if (!g) return [pkg.a, ...pkg.alt].some(target => target.trim() === guess.trim());

  const targets = [pkg.a, ...pkg.alt].map(normalizeText).filter(Boolean);
  return targets.some((t) => {
    if (g === t) return true;
    if (t.length > 4 && levenshtein(g, t) <= 1) return true;
    if (g.length >= 4 && t.length >= 4) {
      if (g.includes(t)) return true;
      if (t.includes(g) && g.length >= t.length * 0.7) return true;
    }
    return false;
  });
}

export function formatRupiah(amount: number): string {
  return 'Rp ' + new Intl.NumberFormat('id-ID').format(amount);
}

export function generateResiNo(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) {
    h = (h * 31 + seed.charCodeAt(i)) | 0;
  }
  return 'NATAL-' + (h >>> 0).toString(36).toUpperCase().padStart(6, '0').slice(0, 6);
}

