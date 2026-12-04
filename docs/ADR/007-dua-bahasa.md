# ADR-007: Dua bahasa, infrastruktur untuk N

Tanggal: 2026-12-04
Status: diterima

## Konteks

Situs rujukan No More Ransom menyediakan 39 pilihan bahasa. Masuk akal untuk meniru jumlahnya:
korban ransomware tidak selalu membaca bahasa Inggris.

Tapi prosa di situs ini sekitar 4.600 kata per bahasa. 39 bahasa berarti sekitar 180.000 kata
terjemahan, pada topik di mana salah langkah berarti kehilangan data.

## Keputusan

Bangun mekanisme untuk N bahasa. Terbitkan **dua**: `id` (di akar) dan `en` (di `/en/`).

## Alasan

Mekanisme dan isi adalah dua pekerjaan berbeda. Mekanisme selesai sekali: katalog, rute,
hreflang, penyisipan string. Isi selesai per bahasa, dan hanya bisa dipercaya kalau ada yang
memeriksanya.

Menambah bahasa ke-3 nanti berarti satu berkas `web/i18n/xx.json` dan satu baris di
`web/routes.json`. Nol perubahan kode. Jadi menundanya tidak menutup jalan.

Terjemahan mesin untuk 37 bahasa akan menghasilkan 37 halaman yang tampak multibahasa tetapi
tidak bisa dipertanggungjawabkan. Untuk situs yang menyarankan orang menghapus malware dulu
sebelum menjalankan alat, itu berbahaya.

## Konsekuensi

- Pemilih bahasa hanya menampilkan yang benar-benar dibangun. Daftar 39 yang 36 di antaranya
  404 lebih buruk daripada tidak ada pemilih.
- Kode bahasa divalidasi `tests/i18n.test.ts`. Tiga kode yang sering salah tulis dan akan
  merusak atribut `lang` ditolak: `tu` (harus `tr`), `cro` (harus `hr`), `zht_Hant` (harus
  `zh-Hant`).
- Bahasa default dilayani dari akar, bukan dari `/id/`. Tautan lama tetap jalan, dan tidak ada
  pengalihan untuk audiens utama.
- `dir` dibaca dari katalog. Belum ada bahasa RTL, tapi CSS memakai properti logis seperti
  `margin-inline-start`, jadi menambah `ar` nanti tidak perlu menulis ulang tata letak.
