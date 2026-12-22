export const modes = {
  mix: 'Acak seru', funny: 'Receh', romantic: 'Romantis', savage: 'Senggol dikit', future: 'Masa depan',
};
export type Mode = keyof typeof modes;
export const reactions = ['😂', '😭', '❤️', '😤'];
export const roundSize = 15;
export interface LikelyGame {
  id: string;
  mode: Mode;
  cards: number[];
  votes: Record<string, string[]>;
  reactions: Record<string, Record<number, string>>;
  finishedAt?: number;
}
export interface LikelyView extends LikelyGame { partnerCount: number }

// Saved games reference the index. Append new entries at the end.
function group(mode: Exclude<Mode, 'mix'>, lines: string) {
  return lines.trim().split('\n').map(line => {
    const [text, title] = line.split('|');
    return { mode, text, title };
  });
}
export const cards = [
  ...group('funny', `
bilang “OTW” padahal baru cari kaus kaki|Duta OTW
ketiduran pas giliran cerita|Podcast Bantal
nyari HP sambil megang HP|Detektif Gadungan
ketawa duluan sebelum selesai ngelawak|Komika Bocor
ngirim stiker pas lagi salah tingkah|Menteri Stiker
bilang kenyang tapi masih muat es krim|Perut Cadangan
salah lirik tapi suaranya paling kencang|Bintang Karaoke
ngira suara motor itu paketnya|Radar Kurir
bikin muka jelek pas sinyal video mulai macet|Model 144p
buka kulkas tiap lima menit berharap ada makanan baru|Pesulap Kulkas
ngobrol sama kucing di jalan|Pawang Meong
malah ngantuk setelah minum kopi|Kebal Kafein
bilang “satu episode lagi” sampai subuh|Penjaga Netflix
minta difoto lalu milih foto pertama|Direktur Gaya
diam-diam nyicip kue Natal sebelum tamu datang|Ninja Nastar
bikin video unboxing tapi lupa pencet rekam|Kreator Tanpa Kamera
ngirim meme jam dua pagi|Admin Begadang
salah masuk mobil orang di parkiran|Penumpang Misterius
lupa mau ngomong apa pas telepon diangkat|Memori Penuh
nyetel alarm sepuluh kali dan kalah semua|Juara Snooze
beli barang karena bungkusnya lucu|Korban Kemasan
dadah ke orang yang ternyata nyapa orang lain|Duta Ramah
ngedance pas nunggu mi matang|Penari Dapur
pakai baju rapi cuma bagian atas saat video call|Model Setengah Badan
ngabisin waktu pilih film sampai filmnya batal|Kurator Bioskop
ngumpetin kado lalu lupa tempatnya|Santa Amnesia
`),
  ...group('romantic', `
bilang kangen lima menit setelah pamit|Juara Kangen
nyimpen tangkapan layar chat pertama|Arsiparis Cinta
rela bangun pagi buat bilang semangat|Alarm Sayang
diam-diam masukin nama pasangan ke doa|Pendoa Manis
bikin daftar lagu buat perjalanan ketemu|DJ Rindu
salting cuma gara-gara dipanggil nama lengkap|Tomat Berjalan
bawa bunga ke bandara|Kurir Bunga
nulis surat panjang di balik kartu Natal|Pujangga Natal
ngasih potongan terakhir makanan favorit|Pahlawan Suapan
ingat tanggal pertama kali telepon|Kalender Cinta
sengaja jalan pelan biar lebih lama gandengan|Rem Romantis
rela antre demi jajanan kesukaan pasangan|Pejuang Antrean
senyum sendiri pas baca chat lama|Pembaca Setia
pengen pakai sweter Natal kembaran|Stylist Berdua
nangis duluan pas akhirnya ketemu|Air Mata Bahagia
minta telepon tetap nyala sampai tidur|Penjaga Mimpi
diam-diam pasang foto pasangan jadi wallpaper|Kurator Galeri
bikin hitung mundur hari ketemuan|Jam Rindu
ngirim foto langit karena ingat pasangan|Fotografer Senja
rela kehujanan demi jemput pasangan|Payung Hati
bikin panggilan sayang paling absurd|Pencipta Julukan
ngirim pesan suara nyanyi sebelum tidur|Penyanyi Pengantar Tidur
meluk paling lama pas mau pulang|Koala Kesayangan
nyimpen tiket kencan pertama|Kolektor Kenangan
bikin kejutan di hari biasa|Santa Dadakan
rela tukar tempat duduk biar pasangan lihat pemandangan|Pemilik Kursi Hati
`),
  ...group('savage', `
bilang “terserah” lalu nolak semua pilihan|Ketua Hak Veto
bilang enggak lapar lalu ambil separuh kentang|Pajak Kentang
balas “wkwk” dengan muka datar|Aktor Terbaik
minta jujur tapi sudah siap debat|Jaksa Cinta
bilang “sebentar” pakai zona waktu lain|Penguasa Waktu
pura-pura lupa skor kalau kalah|Atlet Selektif
baca chat dari notifikasi biar kelihatan sibuk|Agen Rahasia
ngambek gara-gara mimpi sendiri|Sutradara Drama
bilang hemat sambil checkout|Bendahara Diskon
buka peta tapi tetap nyasar|Kompas Terbalik
nyuruh tidur duluan lalu kirim lima video|Pengusir Kantuk
bilang santai tapi cek resi tiap jam|Inspektur Paket
paling heboh kalau baterai tinggal 30 persen|Satpam Baterai
minta maaf sambil membuktikan dirinya benar|Pengacara Pribadi
paling susah ngaku kangen duluan|Duta Gengsi
bilang enggak pedas sambil berlinang air mata|Pendekar Sambal
ngajak olahraga lalu batal karena gerimis|Atlet Musiman
bilang enggak kepo tapi hafal semua detail|Intel Asmara
minta pendapat setelah barangnya dibeli|Direktur Keputusan
kalah main lalu nyalahin Wi-Fi|Kambing Hitam Sinyal
bilang siap lima menit lagi padahal masih rebahan|Kapten Kasur
nanya “aku beda enggak?” setelah potong rambut satu senti|Ujian Mata
menang sekali lalu bahas sebulan|Kolektor Kemenangan
pura-pura berani pas nonton horor|Pemberani Balik Bantal
bilang tak perlu kado sambil kasih kode ukuran|Santa Berkedok
ngaku sibuk padahal lagi milih emoji|Editor Chat
`),
  ...group('future', `
nanti bakal rebutan selimut tiap malam|Raja Selimut
beli pohon Natal yang lebih tinggi dari plafon|Arsitek Natal
bikin nama anak sebelum pilih tempat tinggal|Perencana Jauh
ngajak adopsi kucing kedua di hari pertama|Orang Tua Anabul
bikin anggaran liburan sampai harga parkir|Menteri Liburan
bangun duluan buat siapin sarapan|Koki Fajar
mau punya ruang khusus buat ngemil|Desainer Camilan
bakal ngajarin anak lelucon bapak-bapak|Pewaris Receh
ngajak pindah ke kota dingin demi pelukan|Ahli Cuaca
pasang lampu Natal sejak Oktober|Panitia Natal
mau dansa di dapur waktu sudah ubanan|Penari Abadi
bakal nyanyi paling keras di mobil keluarga|Vokalis Jalan Tol
beli sofa berdasarkan enaknya buat tidur|Penguji Sofa
ngajak kencan tiap minggu sampai tua|Ketua Kencan
bakal foto tiap sudut rumah pertama|Dokumenter Rumah
paling semangat bikin kebun kecil di balkon|Petani Balkon
bakal bawa tiga koper buat liburan dua hari|Kepala Bagasi
menangis waktu latihan janji nikah|Pemeran Utama
ngotot punya proyektor buat bioskop di rumah|Bos Bioskop
ngajak buka kedai kopi berdua|Barista Cinta
beli piyama seragam buat seluruh keluarga|Ketua Seragam
jadi langganan tukang sayur paling akrab|Bintang Kompleks
mengubah kamar kosong jadi ruang game|Bos Arcade
bakal cerita kisah LDR ke cucu berkali-kali|Pendongeng Rindu
mengajak foto ulang pose kencan pertama saat tua|Sutradara Nostalgia
paling sibuk bungkus kado seisi rumah|Kepala Bengkel Santa
`),
];
