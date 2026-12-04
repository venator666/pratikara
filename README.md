# Pratikara

Repositori publik kunci dan alat dekripsi ransomware, untuk korban di Indonesia.
Dikelola [Anon Cyber Team](https://github.com/anon-cyber-team).

Nama `pratikara` berasal dari bahasa Sansekerta, *pratīkāra*, yang berarti penawar atau tindakan balasan.

## Yang berjalan sekarang

Situs statis dalam dua bahasa, 220 halaman: 18 halaman prosa (9 per bahasa) dan 202 halaman
keluarga ransomware. Total 233 dekriptor dari 202 keluarga, hasil pengambilan dari
No More Ransom dan Emsisoft. Data diambil sekali, diparse, dideduplikasi, lalu diekspor
sebagai JSON. Situs membaca JSON itu langsung dari CDN. Tidak ada basis data yang dipanggil
saat pengunjung membuka halaman.

```
sumber publik  ->  adapter  ->  dedupe + normalisasi  ->  data/seed/*.json
                                                              |
                                                     web/i18n/*.json + web/routes.json
                                                              |
                                                              v
                                                     public/  ->  CDN, tanpa backend
```

## Menjalankan

```bash
npm install
npm run build      # web/ + data/seed -> public/
npm run dev        # http://localhost:4321
npm test           # 62 test: kontras, copy, i18n, keluarga, arsitektur, adapter, guard ekspor
```

Data diambil ulang dari sumber:

```bash
node scripts/snapshot.mjs                               # simpan HTML/JSON sumber ke data/fixtures/
node --experimental-strip-types src/cli/build-data.ts   # parse, dedupe, tulis data/seed/
node scripts/build-signatures.mjs                       # turunkan tanda pengenal dari fixture
npm run build
```

## URL

| Halaman | Bahasa Indonesia | English |
|---|---|---|
| Beranda | `/` | `/en/` |
| Direktori | `/dekripsi/` | `/en/decryptors/` |
| **Keluarga** | `/dekripsi/777/` | **sama, label ditukar di tempat** |

Halaman keluarga sengaja **satu berkas untuk dua bahasa**, karena isinya nama diri dan angka
yang tidak berubah. Halaman prosa tetap dipisah karena kalimatnya memang berbeda.
Alasannya di `docs/ADR/008-halaman-keluarga.md`.

Tidak ada `.html` di URL. Setiap halaman ditulis sebagai `<slug>/index.html`, jadi directory
index yang bekerja, bukan aturan rewrite host. Alasannya di `docs/ADR/006-url-tanpa-html.md`.

## Halaman keluarga

`/dekripsi/777/` menampilkan semua alat untuk satu keluarga: tombol unduh atau tautan
halaman vendor, panduan, versi, tanggal rilis, ekstensi terkait, keyakinan, dan sumber.

Label tombol dan status memakai ukuran yang sama: apakah tautannya menunjuk berkas langsung.

| `linkKind` | Arti | Label tombol | `status` |
|---|---|---|---|
| `file` | URL menunjuk `.exe`/`.zip`/`.7z` langsung (92 entri) | Unduh alat | `available` |
| `page` | URL halaman vendor (141 entri) | Buka halaman vendor | `partial` |

`status` **bukan** penilaian mutu. Artinya hanya "bisa diunduh langsung" versus "harus lewat
halaman vendor". Dulu `statusFor` memeriksa `vendor !== 'unknown'`, dan karena semua 233 entri
punya vendor dikenal, seluruh dataset berstatus `available`. Akibatnya ketiga chip filter di
`/dekripsi/` tidak menyaring apa pun. Sekarang chip itu berfungsi: 92 tersedia, 141 sebagian.

Tabel direktori menautkan ke halaman ini, jadi nama keluarga di tabel bisa diklik.
Tautan selalu menuju `/dekripsi/<slug>/`, **bukan** `/en/decryptors/<slug>/`, karena halaman
keluarga hanya punya satu alamat untuk dua bahasa.



## Menambah bahasa

Satu berkas katalog, satu baris rute. Nol perubahan kode.

```bash
# 1. salin web/i18n/en.json menjadi web/i18n/ms.json, terjemahkan nilainya
# 2. tambahkan "ms" ke web/routes.json
npm run build
```

`npm test` akan menolak kalau ada kunci yang tertinggal atau slug yang bentrok. Cakupan awal
hanya `id` dan `en`; alasannya di `docs/ADR/007-dua-bahasa.md`.

## Peta repositori

| Path | Isi |
|---|---|
| `DESIGN.md` | Spesifikasi desain: palet, tipografi, dials, alasan setiap keputusan |
| `src/domain/` | Entity, aturan, dan port. Nol I/O, nol dependency. |
| `src/infrastructure/sources/` | Satu adapter per sumber. Tempat menambah sumber baru. |
| `src/cli/build-data.ts` | Pipeline: adapter -> dedupe -> JSON |
| `web/pages/` | Template halaman, teks memakai `{{t:kunci}}` |
| `web/i18n/` | Katalog string per bahasa |
| `web/routes.json` | Daftar bahasa aktif dan slug halaman per bahasa |
| `web/build.mjs` | Build: terjemahan, inject layout, hash aset, tulis `public/` |
| `public/` | Keluaran build. Satu-satunya folder yang di-deploy. |
| `data/fixtures/` | Snapshot HTML/JSON sumber, untuk golden test |
| `data/seed/` | Dataset hasil pipeline, ikut di-commit |
| `tests/` | Penjaga: kontras, copy, i18n, arsitektur, adapter, guard ekspor |
| `docs/` | Arsitektur, sumber data, deploy, operasi, ADR |

## Menambah sumber

Tambah satu file di `src/infrastructure/sources/`, satu baris di `HARNESSES` pada
`src/cli/build-data.ts`, satu fixture di `data/fixtures/`, satu test di
`tests/adapters/`. Tidak perlu menyentuh domain, CSS, atau halaman.
Lihat `docs/SUMBER-DATA.md`.

## Prinsip

- Situs publik tidak memanggil basis data. Data diekspor sebagai file statis.
- Key restricted tidak pernah masuk `public/`. Dijaga oleh test, bukan oleh niat.
- File pengunjung tidak pernah diunggah. Pemeriksaan berjalan di browser.
- Scraping menghormati `robots.txt`, memakai jeda, dan menyertakan kontak di User-Agent.
- Setiap entri mencantumkan sumber dan tanggal verifikasi.

## Lisensi

Kode: belum ditentukan, hubungi Anon Cyber Team.
Data: rujukan dari sumber publik, atribusi di halaman `disclaimer` dan `docs/SUMBER-DATA.md`.
Nama keluarga ransomware, nama alat, dan nama vendor adalah milik masing-masing pemegang hak.
Situs ini tidak berafiliasi dengan No More Ransom, Europol, atau lembaga penegak hukum.

