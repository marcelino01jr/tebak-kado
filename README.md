# Kado Natal untuk Kamu · Tebak Kado LDR

Permainan tukar kado Natal untuk dua orang, dibuat dengan React, Vite, Express, dan Supabase. Proyek ini berasal dari Google AI Studio.

Salin `.env.example` menjadi `.env` dan isi konfigurasi server sesuai bagian **Akses Marcel dan Mentari**. Jangan unggah `.env` ke GitHub.

## Menjalankan aplikasi

Gunakan Node.js 24.12 atau lebih baru. Buka terminal di folder proyek. Untuk Windows PowerShell, jalankan:

```powershell
npm.cmd install
npm.cmd run dev
```

Buka `http://localhost:3000`. Untuk kuis pembuka, pilih satu jawaban benar per soal atau tekan **Ubah** untuk menyesuaikan. Setelah kuis pembuka, tekan **Mulai Petualangan** sekali untuk menyiapkan tiga soal pilihan ganda tentang dirimu, satu foto persegi untuk puzzle, tiga soal pilihan ganda tentang foto, pesan, dan kalimat acak. Soal, pesan dan kalimat sudah terisi. Cukup pilih jawaban dan unggah foto. Selanjutnya, tulis nama kado dan minimal tiga petunjuk. Surat bersifat opsional. Harga dan varian opsional. Kedua kiriman otomatis diterima oleh pasangan di tahap yang sesuai. Periksa isinya sebelum mengirim karena kiriman terkunci sepanjang perjalanan ini.

**Love Compatibility** terbuka setelah persiapan kenangan, kado dan kuis pengenalan. Pilih tiga jawaban tiap ronde dan kunci pilihanmu. Kalian bisa lanjut ke ronde berikutnya tanpa saling menunggu. Hasil per ronde terbuka setelah kedua pemain mengirim jawaban. Skor menampilkan persentase pilihan yang sama dari semua ronde yang sudah terbuka. Draf tersimpan di tab masing-masing. Jawaban yang dikunci disimpan dalam data petualangan yang sama, tanpa migrasi tambahan. Setelah tiga ronde selesai untuk kedua pemain, Who’s Most Likely muncul otomatis. Lihat kembali hasil dari Peta.

**Love Meter** menghitung persentase jawaban yang cocok dengan kunci pasangan dari percobaan pertama di kuis pengenalan dan foto. Ada maksimal 12 jawaban dari dua pemain. Untuk babak lama yang belum mencatat percobaan pertama, permainan memakai skor yang tersimpan.

**Buka kado bersama** langsung setelah kedua pemain menebak dengan benar.
Pilih **Unduh sertifikat berdua** untuk menyimpan PNG. Paket berkode dari versi sebelumnya bisa dibuka melalui **Peta → Buka kode paket lama** setelah perjalanan selesai.

Untuk melihat dari HP, hubungkan HP dan laptop ke Wi-Fi yang sama, biarkan server berjalan di laptop, lalu buka alamat **Network** yang dicetak Vite di terminal.

## Akses Marcel dan Mentari

Isi `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` di `.env`. Di Supabase, buka **SQL Editor → New query**. Jalankan skrip sesuai urutan berikut.

1. Untuk database baru, jalankan [DDL dasar kado](supabase/migrations/20261218000000_tebak_kado.sql). Lewati langkah ini jika fungsi kado sudah terpasang.
2. Jalankan [DDL kuis pasangan](supabase/migrations/20261219000000_kuis_pasangan.sql) untuk mengaktifkan login. Skrip ini membatasi akses langsung ke fungsi kado. Hasil terakhir menampilkan kode internal akun. Menjalankan ulang skrip kuis mempertahankan kode dan pertanyaan yang ada.

3. Jalankan [DDL tebak sampai benar](supabase/migrations/20261220000000_tebak_sampai_benar.sql). Tebakan bisa diulang tanpa batas. Jika seluruh petunjuk sudah terbuka, tebakan yang meleset akan membuka sebagian huruf awal. Hanya jawaban benar yang membuka hadiah dan surat.

4. Jalankan [DDL Petualangan Natal](supabase/migrations/20261221000000_petualangan_natal.sql). Kunci acak `GIFT_ADVENTURE_KEY` di `.env` proyek ini berpasangan dengan hash dalam DDL. Gunakan nilai yang sama di server saat deploy. Jangan masukkan kunci ini ke variabel klien atau commit file `.env`. Restart server setelah mengubah konfigurasi.

5. Jalankan [DDL login tanggal lahir](supabase/migrations/20261222000000_login_tanggal_lahir.sql). Di server, isi `GIFT_BIRTHDAY_MARCEL` dan `GIFT_BIRTHDAY_MENTARI` di `.env` dengan 8 angka `DDMMYYYY`. Pertahankan angka nol di depan. Restart server setelah mengubah `.env`.

6. [DDL paket tanpa tautan](supabase/migrations/20261223000000_kado_tanpa_link.sql) hanya diperlukan untuk menyimpan paket lewat API lama `/api/packages`. Segel kado di petualangan menggunakan `natal_adventure` dan bisa langsung dipakai.

7. Jalankan [DDL pertanyaan pribadi](supabase/migrations/20261224000000_pertanyaan_pribadi.sql) di Supabase SQL Editor setelah langkah 5. Migrasi ini mengakhiri sesi lama sekali dan mempertahankan kuis, kado, serta progres. Jangan jalankan ulang migrasi lama yang membuka akses login sebelumnya.

Saat pertama masuk, pilih nama, isi tanggal lahir dan buat satu pertanyaan pribadi. Orang yang mengetahui tanggal lahir dapat menjadi orang pertama yang mengunci akun yang belum diatur. Selesaikan pengaturan untuk kedua pemain sebelum membagikan tautan. Pertanyaan yang sudah disimpan tidak bisa ditimpa lewat formulir ini. Jawaban wajib diisi. Pilih jawaban yang sulit ditebak. Pertanyaan terlihat setelah tanggal lahir benar, jadi jangan tulis rahasia di pertanyaan. Server menyimpan hasil scrypt dengan salt acak per akun. Saat masuk berikutnya, jawab pertanyaan pribadi setelah tanggal lahir. Huruf besar dan kecil serta spasi berulang diabaikan. Lima kegagalan dalam satu menit membatasi percobaan per pemain dan alamat IP. Gunakan HTTPS untuk akses jarak jauh. Pada perangkat bersama, keluar dan tutup tab setelah bermain.

Jika membuat instalasi baru tanpa file `.env` asli, buat kunci acak untuk server dan sesuaikan nilai hash dalam fungsi `natal_adventure`, `natal_login` dan `natal_private_login` dengan SHA-256 heksadesimal kunci baru sebelum menjalankan DDL. Kunci ini terpisah dari kode masuk pemain.

Pilih nama, lalu masukkan tanggal lahir tanpa pemisah. Contoh 7 Januari 2001 ditulis `07012001`. Kalian bisa masuk dari perangkat masing-masing dan membuat tiga pertanyaan sebelum halaman kado terbuka. Jawab minimal dua pertanyaan pasangan dengan benar. Setiap soal baru punya tiga pilihan A, B, C dan satu kunci. Batas gabungan soal dan pilihan 157 karakter. Kuis pembuka dan kuis pengenalan perlu 2 dari 3 benar, sedangkan kuis foto perlu 3 dari 3. Kuis lama tetap memakai isian dan hanya tiga soal pertama yang dimainkan. Format baru memakai kolom yang sama tanpa migrasi tambahan. Kuis bisa diulang. Sesi berlaku 12 jam dan tersimpan di tab yang sama. Setelah masuk kembali, kelulusan kuis dan tahap yang sudah selesai dimuat dari database. Draf kuis pembuka, kenangan, foto yang sudah diproses dan kado otomatis disimpan per pemain di sessionStorage. Refresh di tab yang sama akan memulihkan draf. Draf tidak berpindah antarperangkat dan dihapus setelah kiriman berhasil. Menutup tab bisa menghapus draf. Kuis yang diganti mengunci kembali sesi pasangan. Gunakan **Kuis kita → Keluar** untuk keluar.

Jika kedua nilai Supabase kosong, server membuat database lokal di `.data/gifts.sqlite`. Jika file SQLite sudah ada saat Supabase diaktifkan, paket dari file tersebut tetap dapat dibuka di server yang memiliki file itu.

## Deploy ke Vercel

1. Masuk ke [Vercel New Project](https://vercel.com/new) dengan GitHub. Pilih **Import** di samping `marcelino01jr/tebak-kado`. Gunakan branch `main` dan root proyek `./`.
2. Gunakan preset **Vite**, Node.js **24.x**, build `npm run build`, output `dist`. Repo sudah mengatur Vite dan mengarahkan `/api/*` ke Express di `api/router.ts`. Vercel tidak perlu menjalankan `npm start`.
3. Di **Environment Variables**, masukkan lima nilai dari `.env` lokal untuk **Production**. Gunakan proyek Supabase yang sama. Pertahankan nol di depan tanggal lahir. Jangan gunakan awalan `VITE_` pada rahasia.

   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `GIFT_ADVENTURE_KEY`
   - `GIFT_BIRTHDAY_MARCEL`
   - `GIFT_BIRTHDAY_MENTARI`

4. Klik **Deploy**. Buka `/api/health` pada domain hasil deploy. Respons `{"ok":true}` menunjukkan API tersedia dan konfigurasi dasar terbaca. Coba login untuk menguji koneksi Supabase. Jika mengubah variabel, lakukan **Redeploy**. Jangan bagikan tautan sebelum kedua pemilik mengatur pertanyaan pribadi. Kalian bisa mengaturnya di aplikasi lokal sebelum deploy karena Supabase dipakai bersama.
5. Deploy tidak menghapus data Supabase dan tidak menjalankan migrasi otomatis. Untuk proyek Supabase baru ikuti bagian akses di atas. SQLite hanya untuk server lokal. Gunakan database terpisah jika mengaktifkan Preview untuk pengujian.

Panduan resmi [Node.js Functions](https://vercel.com/docs/functions/runtimes/node-js), [environment variables](https://vercel.com/docs/environment-variables/managing-environment-variables), dan [integrasi Git](https://vercel.com/docs/git).

## Menjalankan di server

Gunakan hosting Node.js 24.12+ dengan HTTPS. Masukkan nilai dari `.env` ke pengaturan lingkungan server. Simpan kunci dan tanggal lahir hanya di server. Aplikasi memerlukan API Express bersama hasil build Vite. Port mengikuti variabel `PORT` dari hosting.

```bash
npm ci
npm run lint
npm test
npm run build
npm start
```

`npm start` menyajikan frontend dan API dari server yang sama serta membaca konfigurasi `.env`. Port bawaan adalah 3000 dan bisa diatur lewat `PORT`. Jika memakai SQLite, arahkan `GIFT_DATA_DIR` ke direktori pada volume persisten agar paket tetap tersedia setelah redeploy.

### Who’s Most Likely

Pada tahap 5, pilih tema untuk memulai 15 kartu bersama. Ketuk satu nama per kartu. Pilihan terkunci otomatis dan baru terlihat oleh pasangan setelah keduanya memilih. Kalian bisa main di waktu berbeda selama masing-masing terhubung ke server. Setiap jawaban yang sama memberi masing-masing 10 Love Points. Main ulang tersedia setelah kado terbuka.

Setelah selesai, pilih Simpan gambar untuk mengunduh ringkasan PNG. Saat ronde baru dimulai, server menyimpan 10 ronde sebelumnya di data perjalanan yang sama. Tidak perlu migrasi tambahan.

### Draw My Love

Draw My Love terbuka di tahap 6 setelah 15 kartu selesai untuk kedua pemain. Pemain yang memulai mendapat kata rahasia. Gambar dengan jari atau mouse, lalu tekan Kirim gambar. Draf disimpan di tab browser yang sama. Pasangan bisa menebak nanti dengan memilih satu dari empat jawaban. Setiap jawaban benar memberi kedua pemain 30, 20, 10, atau 5 poin sesuai jumlah percobaan.

Setelah benar, penebak memulai ronde selanjutnya sebagai penggambar. Ronde keenam membuka puzzle foto, dilanjutkan susun kata, kartu kembar, tebak kenangan, roda tantangan, pohon, tebak kado dan surat bersama. Galeri berisi enam ronde terakhir dalam satu permainan dan diganti saat permainan baru dimulai. Data tersimpan bersama progres petualangan tanpa migrasi baru.
