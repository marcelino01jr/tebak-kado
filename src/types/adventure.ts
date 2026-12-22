import type { CompatibilityRound } from './compatibility';
import type { GiftPackage } from './gift';

export const levels = [
  'Masuk', 'Kuis pembuka', 'Kenangan & kado', 'Love Compatibility',
  'Who’s Most Likely', 'Draw My Love', 'Puzzle foto', 'Susun kata cinta',
  'Kartu kembar', 'Tebak kenangan', 'Roda tantangan', 'Pohon kita',
  'Tebak kado', 'Surat Natal',
];

export const medals = [
  'Kunci hati', 'Saling mengenal', 'Penjaga rahasia', 'Sehati',
  'Satu pikiran', 'Pelukis cinta', 'Potret kita', 'Penyair cinta', 'Ingat selalu',
  'Penjaga kenangan', 'Pemberani', 'Bintang Natal', 'Detektif kado', 'Natal berdua',
];

export const tasks = [
  'Kirim pesan suara berisi tiga hal yang kamu rindukan.',
  'Kirim selfie dengan ekspresi paling lucu.',
  'Sebutkan lima hal yang kamu suka dari pasanganmu.',
  'Ceritakan satu momen saat kamu merasa disayang.',
  'Buat pantun Natal untuk pasanganmu.',
  'Rencanakan satu kencan untuk pertemuan berikutnya.',
];

export const ornaments = ['❤️', '🔔', '🎀', '❄️', '🍬', '🎁', '⭐'];
export const symbols = ['🎁', '💌', '🎄', '🔔', '🧸', '❤️', '🍬', '⛄'];

export interface Question { question: string; answer: string }
export interface Memories {
  quiz: Question[];
  memories: Question[];
  note: string;
  phrase: string;
}

export interface Progress {
  completed: number;
  level: number;
  points: number;
  prepared: boolean;
  sealed: boolean;
  spins: number[];
  pending: boolean;
  decorations: number[];
}

export interface Adventure {
  drawings: import('./drawing').Drawing[];
  likely: import('./likely').LikelyView[];
  version: number;
  revision: number;
  now: number;
  revealAt: number | null;
  compatibility: CompatibilityRound[];
  love: { matches: number; total: number };
  me: Progress;
  other: Progress;
  questions?: string[];
  quizScore?: number;
  memoryScore?: number;
  tiles?: number[];
  words?: string[];
  note?: string;
  matched?: number[];
  cards?: (number | null)[];
  moves: number;
  misses: number;
  clues?: string[];
  total?: number;
  hint?: string | null;
  gift?: GiftPackage;
  feedback?: string;
}

export type Play = (action: string, payload?: object) => Promise<boolean>;
