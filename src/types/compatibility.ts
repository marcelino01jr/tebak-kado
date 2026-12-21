// Submitted choices use these indexes. Keep the order stable for saved games.
export const rounds = [
  {
    name: 'Kangen',
    questions: [
      ['Kalau kangen tengah malam, enaknya kita…', 'Telepon sampai tidur', 'Tukar pesan suara', 'Lihat foto lama'],
      ['Hal kecil apa yang paling bikin kamu merasa dekat?', 'Foto kegiatan hari ini', 'Pesan selamat pagi', 'Cerita sebelum tidur'],
      ['Saat akhirnya ketemu, apa yang kita lakukan dulu?', 'Peluk lama', 'Cari makan', 'Foto berdua'],
    ],
  },
  {
    name: 'Kencan',
    questions: [
      ['Kalau besok kita libur, kamu pilih yang mana?', 'Piknik di taman', 'Maraton film di rumah', 'Jalan tanpa rencana'],
      ['Kencan online malam ini paling seru kalau kita…', 'Masak menu yang sama', 'Main gim berdua', 'Nonton film bareng'],
      ['Satu kenang-kenangan dari kencan kita?', 'Foto di photobox', 'Surat tulisan tangan', 'Gantungan kunci kembar'],
    ],
  },
  {
    name: 'Natal',
    questions: [
      ['Di mana kamu ingin menghabiskan malam Natal berdua?', 'Kabin di pegunungan', 'Kota penuh lampu', 'Rumah dengan pohon Natal'],
      ['Tradisi kecil apa yang mau kita mulai?', 'Bikin kue bersama', 'Tukar surat tiap tahun', 'Pilih ornamen baru'],
      ['Kalau ada satu keajaiban Natal, kamu pilih apa?', 'Bisa teleportasi tiap rindu', 'Mengulang hari kita bertemu', 'Mengintip Natal kita nanti'],
    ],
  },
] as const;

export interface CompatibilityRound {
  sent: boolean;
  partnerSent: boolean;
  result?: { mine: number[]; theirs: number[]; matches: number };
}
