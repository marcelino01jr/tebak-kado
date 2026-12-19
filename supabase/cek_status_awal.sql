-- Jalankan di Supabase SQL Editor. Hanya membaca jumlah dan status.
with cek as (
  select
    (select count(*) from tebak_kado_private.couple) as akun,
    (select count(*) from tebak_kado_private.couple where player in ('Marcel','Mentari')) as akun_pasangan,
    (select count(*) from tebak_kado_private.private_questions) as pertanyaan_pribadi,
    (select count(*) from tebak_kado_private.couple where questions is not null
      or revision is not null or passed_revision is not null) as akun_dengan_kuis_atau_progres,
    (select count(*) from tebak_kado_private.adventure where id = 1) as slot_permainan,
    (select count(*) from tebak_kado_private.adventure where state is not null
      or marcel_photo is not null or mentari_photo is not null) as permainan_atau_foto,
    (select count(*) from tebak_kado_private.packages) as paket_lama,
    (select count(*) from tebak_kado_private.games) as permainan_lama,
    (select count(*) from tebak_kado_private.sessions where expires_at > now()) as sesi_aktif,
    (select count(*) from tebak_kado_private.sessions where expires_at <= now()) as sesi_kedaluwarsa
)
select case
  when akun <> 2 or akun_pasangan <> 2 or slot_permainan <> 1 then 'PERIKSA KONFIGURASI'
  when akun_dengan_kuis_atau_progres + permainan_atau_foto + paket_lama + permainan_lama > 0
    then 'ADA DATA PERMAINAN'
  when pertanyaan_pribadi + sesi_aktif > 0 then 'PERMAINAN KOSONG, AKUN SUDAH DIGUNAKAN'
  else 'SIAP DARI AWAL'
end as status, cek.* from cek;
