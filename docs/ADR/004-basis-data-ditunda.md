# ADR-004: Basis data ditunda sampai Fase 3

Tanggal: 2026-12-03
Status: diterima

## Konteks

Proyek ini berencana menjadi repositori kunci, dengan beberapa sumber, audit, dan kolaborasi
analis. Pertanyaannya: apakah basis data dibutuhkan sejak awal?

## Keputusan

Fase 1 dan 2 memakai file JSON di git sebagai penyimpanan dataset. Basis data baru dipakai di
Fase 3, ketika catatan kunci, status verifikasi, dan audit mulai dibutuhkan.

## Alasan

Basis data berbayar ketika datanya butuh hal yang tidak bisa dilakukan file. Untuk Fase 1,
file sudah cukup dan dalam beberapa hal lebih baik:

- Riwayat perubahan terbaca sebagai diff, bukan sebagai tabel audit yang harus dibangun.
- Review perubahan data sama dengan review kode.
- Tidak ada tagihan, tidak ada project yang bisa ter-pause, tidak ada kredensial untuk bocor.
- Situs tidak bisa mati karena basis data mati, karena situs tidak menghubunginya.

Basis data mulai dibayar ketika ada: status `unverified` yang perlu diantrekan, catatan siapa
mengubah apa, pencarian teks penuh, dan beberapa penulis bersamaan. Itu Fase 3.

## Konsekuensi

- Migrasi ke Postgres nanti memerlukan langkah ekspor, bukan sekadar mengganti koneksi.
  Skema rencananya sudah ditulis di `docs/DATABASE.md` supaya bentuknya tidak mengubah struktur
  domain.
- Kalau ternyata kebutuhan audit muncul lebih cepat, fase ini perlu dipercepat. Pemicunya jelas:
  begitu ada lebih dari satu orang mengubah data yang sama, file berhenti cukup.
