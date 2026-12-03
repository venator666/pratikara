# Repositori kunci

Bagian ini menjelaskan rencana penyimpanan kunci dan alat, termasuk apa yang belum dibangun.

## Keadaan sekarang

Fase 1 hanya menyimpan **metadata alat dan tautan**. Tidak ada kunci yang disimpan. Situs
menautkan ke halaman vendor tempat alat diunduh. Itu sudah cukup untuk sebagian besar korban.

## Taksonomi

Rencana untuk Fase 3, ketika kunci mulai dicatat.

| `key_type` | Arti | Contoh nyata |
|---|---|---|
| `tool` | Alat dekripsi yang dibuat vendor, memakai kunci yang mereka peroleh sendiri | Emsisoft, Avast, Kaspersky |
| `universal-key` | Kunci privat universal, dipakai alat apa pun | Kunci REvil 2021, Hive, BlackCat |
| `keyserver-leak` | Kunci yang diperoleh dari server penyerang yang bocor atau disita | LockBit Black, DoNex, 8base |
| `bruteforce` | Pemulihan tanpa kunci, memanfaatkan kelemahan kriptografi | Xorist, 777, keluarga berbasis builder |
| `leaked-data` | Kunci yang bocor lewat kebocoran internal kelompok | Conti, Black Basta |

Tanpa pembedaan ini, repositori hanya menjadi daftar tautan. Dengan ini, setiap entri bisa
diaudit: dari mana kuncinya, siapa yang memverifikasi, dan seberapa kuat buktinya.

## Level akses

| `access_level` | Siapa yang boleh | Contoh |
|---|---|---|
| `public` | siapa pun | Tautan alat vendor, kunci yang sudah dipublikasikan vendor |
| `restricted` | analis ACT terverifikasi | Kunci hasil kerja sama yang belum boleh disebar |
| `le_only` | hanya lembaga penegak hukum | Kunci yang diterima dengan perjanjian pembatasan |

Hanya `public` yang boleh masuk `public/data/`. Dijaga oleh `tests/export-guard.test.ts`.
Guard ini memeriksa `access_level` dan `storage_key` di keluaran publik. Kalau ada yang
menambah field baru tanpa memperbarui whitelist, test gagal.

Untuk key `restricted` dan `le_only`, isi kunci **tidak** disimpan di kolom basis data.
Kolom `storage_key` hanya menunjuk objek di bucket privat. Basis data menyimpan metadata dan
rantai bukti, bukan rahasianya. Alasannya: kalau isi kunci ada di tabel, satu kesalahan query
atau satu dump yang bocor membocorkan semuanya.

## Rantai bukti

Setiap kunci yang dicatat harus punya `key_attestations`: minimal satu rujukan yang bisa
diperiksa orang lain.

| `type` | Isi |
|---|---|
| `advisory` | Pengumuman resmi lembaga atau vendor |
| `vendor_page` | Halaman vendor yang menerbitkan alat atau kunci |
| `archive` | Salinan arsip, untuk halaman yang sudah hilang |
| `hash` | Sidik jari berkas alat, supaya versi bisa dipastikan |

Kunci tanpa satu pun atestasi tidak boleh berstatus `verified`. Ini aturan, bukan saran.

## Alur verifikasi

```
unverified  ->  verified
     |             |
     |             +-- butuh minimal 1 atestasi dan 1 peninjau
     +-- default untuk setiap entri baru

verified    ->  disputed     (ada bukti yang membantah)
verified    ->  revoked      (alat ditarik atau dinyatakan palsu)
```

Setiap perubahan status ditulis ke `audit_log`: aktor, aksi, entitas, nilai sebelum, nilai
sesudah, waktu. Untuk repositori kunci, catatan ini bukan pelengkap. Ini buktinya.

Peninjauan oleh dua orang untuk status `verified` pada `key_type` selain `tool`. Alasannya:
tautan alat bisa diperiksa dengan membuka halamannya. Kunci tidak bisa.

## Batas legal dan etis

Yang **boleh**:

- Menautkan ke alat resmi vendor dan lembaga.
- Mencatat metadata kunci yang sudah dipublikasikan pihak berwenang.
- Menyimpan sidik jari berkas untuk verifikasi.

Yang **tidak boleh**:

- Menyimpan atau menyebarkan kunci yang diperoleh dari serangan yang masih berjalan.
- Menyimpan berkas malware, sampel terenkripsi, atau data korban.
- Membagikan kunci `le_only` di luar perjanjian yang menyertainya.
- Mengklaim kepemilikan atas kunci yang ditemukan pihak lain.

Kalau ada keraguan tentang status sebuah kunci, jangan disimpan. Ketiadaan data lebih mudah
dijelaskan daripada kebocoran data.

## Apa yang belum dibangun

Fase 1 tidak membangun tabel `key_records`. Skema rencananya ada di `docs/DATABASE.md`, tapi
belum dieksekusi. Urutannya sengaja: alat dan tautan dulu, karena itu yang dibutuhkan korban
hari ini. Kunci menyusul setelah ada alur verifikasi yang bisa dipertanggungjawabkan.
