export interface GiftPackage {
  f: string; // nama pengirim
  t: string; // nama penerima
  a: string; // jawaban utama
  alt: string[]; // jawaban alternatif
  p: number; // harga
  v: string; // catatan checkout (varian/warna/ukuran)
  m: string; // pesan pribadi
  c: string[]; // 3-5 petunjuk
}

export interface GiftGameState {
  id: string;
  resiNo: string;
  sender: string;
  recipient: string;
  totalClues: number;
  clues: string[];
  wrongCount: number;
  bonusHint?: string | null;
  done: boolean;
  won: boolean;
  result: Pick<GiftPackage, 'a' | 'p' | 'v' | 'm'> | null;
}

export type TrackId = 'silent-night' | 'merry-christmas' | 'jingle-bells' | 'first-noel';

export interface ChristmasTrack {
  id: TrackId;
  title: string;
  subtitle: string;
}
