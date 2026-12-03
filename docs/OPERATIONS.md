# Operasi

## Rutin

| Kapan | Apa | Perintah |
|---|---|---|
| Mingguan | Ambil ulang sumber, perbarui dataset | lihat "Memperbarui data" |
| Setiap perubahan kode | Test dan build | `npm run check` |
| Setiap deploy | Periksa header dan konsol | lihat `docs/DEPLOY.md` 1.3 |

## Memperbarui data

```bash
node scripts/snapshot.mjs
node --experimental-strip-types src/cli/build-data.ts
node web/build.mjs
node --test --experimental-strip-types "tests/**/*.test.ts"
git diff --stat data/seed/
```

Periksa `git diff` sebelum commit. Yang dicari:

- Jumlah entri turun banyak. Berarti adaptor berhenti memarse, bukan berarti alat dihapus.
- Nama keluarga berubah bentuk. Berarti normalisasi mundur.
- Tanggal rilis berubah acak. Berarti regex tanggal salah parse.

Kalau `build-data.ts` melaporkan `gagal: ...` untuk sebuah sumber, jangan commit. Perbaiki
adapternya lebih dulu.

## Kalau adapter berhenti memarse

Gejalanya: jumlah entri dari satu sumber jadi nol, atau test adapter gagal dengan pesan
"markup kemungkinan berubah".

1. Buka `data/fixtures/<sumber>/` dan lihat HTML tersimpan.
2. Bandingkan struktur dengan yang tercatat di `docs/SUMBER-DATA.md`.
3. Kalau markup berubah, perbarui selektor. Kalau strukturnya berubah besar, perbarui juga
   dokumentasinya.
4. Jalankan test adapter. Kalau lulus, jalankan pipeline penuh.

Jangan memperbaiki adapter tanpa memperbarui fixture. Test yang berjalan melawan fixture basi
hanya menguji masa lalu.

## Kalau Supabase project ter-pause

Gejala: pipeline gagal koneksi, situs **tetap hidup** karena sisi baca statis.

1. Buka dashboard Supabase, pilih project, tekan **Restore**.
2. Tunggu status menjadi aktif.
3. Jalankan pipeline sekali secara manual untuk memastikan koneksi pulih.
4. Periksa apakah cron di GitHub Actions masih aktif. Project pause hampir selalu karena cron
   berhenti lebih dulu.

Pencegahan: pastikan pekerjaan terjadwal menulis ke tabel setiap hari. Itu yang membuat
project dianggap aktif.

## Memulihkan dari dump

```bash
pg_restore --no-owner --no-acl --clean --if-exists \
  -d "$DATABASE_URL_SESSION" backup-2026-12-03.dump
npm run db:push
```

Setelah itu jalankan pipeline sekali dan bandingkan jumlah baris. Jangan langsung menyatakan
pulih tanpa pembanding.

## Memutar kredensial

Kalau connection string atau service role key bocor:

1. Buat kredensial baru di dashboard.
2. Perbarui GitHub Secrets.
3. Jalankan pipeline sekali untuk memastikan jalan.
4. Cabut kredensial lama.

Situs publik tidak terpengaruh, karena tidak menyimpan kredensial apa pun. Itu yang diuji
`tests/architecture.test.ts`.

## Kalau ada laporan entri salah

1. Periksa apakah sumbernya benar-benar masih menerbitkan alat itu. Buka URL di entri.
2. Kalau tautan mati, jalankan `snapshot.mjs` untuk sumber terkait dan lihat apakah entri itu
   sudah hilang dari sumber.
3. Kalau masih ada di sumber tetapi salah di situs kami, periksa normalisasi nama keluarga
   atau penggabungan duplikat.
4. Kalau memang salah, perbaiki di sumbernya (`data/fixtures/` atau aturan dedupe), bukan
   menyunting `data/seed/` langsung. `data/seed/` adalah keluaran, bukan masukan.

## Batas laju dan kesopanan

Adapter memakai jeda sesuai `meta.rateLimit.minDelayMs`. Untuk ransomware.live, itu 61 detik
per endpoint. Jangan menurunkan nilai ini untuk mempercepat pengembangan. Kalau butuh iterasi
cepat, bekerja dari fixture, bukan dari jaringan.

## Log

`build-data.ts` mencetak ringkasan per sumber: jumlah entri dan status. Adapter juga mencetak
entri yang dilewati ke stderr. Simpan keluaran itu saat menjalankan pipeline manual; itulah
satu-satunya jejak kalau ada yang aneh.
