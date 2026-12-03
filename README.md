# Waluya

Repositori publik kunci dan alat dekripsi ransomware, untuk korban di Indonesia.
Dikelola [Anon Cyber Team](https://github.com/anon-cyber-team).

Nama `waluya` berarti pulih kembali.

## Yang berjalan sekarang

Situs statis 10 halaman dengan 233 dekriptor dari 202 keluarga ransomware, hasil pengambilan
dari No More Ransom dan Emsisoft. Data diambil sekali, diparse, dideduplikasi, lalu diekspor
sebagai JSON. Situs membaca JSON itu langsung dari CDN. Tidak ada basis data yang dipanggil
saat pengunjung membuka halaman.

```
sumber publik  ->  adapter  ->  dedupe + normalisasi  ->  data/seed/*.json  ->  public/
                                                                                  |
                                                                        CDN, tanpa backend
```

## Menjalankan

```bash
npm install
npm run build      # web/ + data/seed -> public/
npm run dev        # http://localhost:4321
npm test           # 35 test: kontras, copy, arsitektur, adapter, guard ekspor
```

Data diambil ulang dari sumber:

```bash
node scripts/snapshot.mjs                          # simpan HTML/JSON sumber ke data/fixtures/
node --experimental-strip-types src/cli/build-data.ts   # parse, dedupe, tulis data/seed/
npm run build
```

## Peta repositori

| Path | Isi |
|---|---|
| `DESIGN.md` | Spesifikasi desain: palet, tipografi, dials, alasan setiap keputusan |
| `src/domain/` | Entity, aturan, dan port. Nol I/O, nol dependency. |
| `src/infrastructure/sources/` | Satu adapter per sumber. Tempat menambah sumber baru. |
| `src/cli/build-data.ts` | Pipeline: adapter -> dedupe -> JSON |
| `web/` | Sumber situs: halaman, CSS, JS, partial layout |
| `web/build.mjs` | Build: inject layout, hash aset, tulis `public/` |
| `public/` | Keluaran build. Satu-satunya folder yang di-deploy. |
| `data/fixtures/` | Snapshot HTML/JSON sumber, untuk golden test |
| `data/seed/` | Dataset hasil pipeline, ikut di-commit |
| `tests/` | Penjaga: kontras, copy, arsitektur, adapter, guard ekspor |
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
Data: rujukan dari sumber publik, atribusi di halaman `sumber-data` dan `docs/SUMBER-DATA.md`.
Nama keluarga ransomware, nama alat, dan nama vendor adalah milik masing-masing pemegang hak.
Situs ini tidak berafiliasi dengan No More Ransom, Europol, atau lembaga penegak hukum.
