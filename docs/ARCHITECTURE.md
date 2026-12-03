# Arsitektur

## Bentuk umum

```
┌─ SISI TULIS (privat, batch) ──────────────────────────────────────────┐
│  adapter sumber  ->  FetchCtx (robots, jeda, retry, ETag)             │
│                  ->  parse + validasi Zod                            │
│                  ->  dedupe + normalisasi (domain)                   │
│                  ->  data/seed/*.json                                │
└──────────────────────────────┬────────────────────────────────────────┘
                               │ commit
                               ▼
┌─ SISI BACA (publik, CDN) ─────────────────────────────────────────────┐
│  web/  ->  web/build.mjs  ->  public/  ->  Cloudflare Pages           │
│  Nol query basis data. Nol backend. Nol script pihak ketiga.          │
└───────────────────────────────────────────────────────────────────────┘
```

Sisi tulis dan sisi baca dipisah karena beban dan risikonya berbeda. Sisi tulis berjalan
sehari sekali, butuh jaringan dan parser rapuh. Sisi baca melayani pengunjung yang sedang
panik, dan tidak boleh ikut mati kalau pengambilan data gagal.

## Lapisan

| Lapisan | Boleh mengimpor | Tidak boleh | Isi |
|---|---|---|---|
| `src/domain/` | hanya `node:` dan `zod` | `infrastructure`, `application`, `cli`, `cheerio`, `postgres`, `drizzle`, `node:fs` | entity, aturan bisnis, port |
| `src/application/` | `domain` | `infrastructure` | use case yang mengorkestrasi port |
| `src/infrastructure/` | `domain` | `cli` | adapter sumber, HTTP, basis data, storage |
| `src/cli/` | semua | - | entrypoint |
| `web/` | - | kredensial apa pun | halaman, CSS, JS, build |

Aturan ini diuji oleh `tests/architecture.test.ts`. Bukan konvensi, tapi kegagalan build.

Alasan aturan ini ada: adapter sumber adalah bagian kode yang paling sering berubah, karena
markup vendor berubah. Kalau adapter boleh menyentuh aturan bisnis, setiap perubahan markup
berisiko mengubah hasil dedupe. Dengan batas ini, adapter hanya menerjemahkan HTML menjadi
`Candidate`, dan aturan bisnis tetap diuji terpisah.

## Port

`src/domain/ports/source-adapter.ts`

```ts
interface SourceAdapter<T> {
  readonly id: string;
  readonly meta: SourceMeta;
  fetch(ctx: FetchCtx): AsyncIterable<RawDoc>;
  parse(doc: RawDoc): ParseResult<T>;
}
```

`FetchCtx` menangani semua hal yang mudah dilupakan: jeda antar permintaan, retry, timeout,
User-Agent yang memuat kontak. Adapter tidak pernah memanggil `fetch()` sendiri, jadi tidak
ada adapter yang bisa lupa menghormati batas laju.

`ParseResult` memaksa kegagalan bernama:

```ts
type ParseResult<T> =
  | { ok: true; items: T[] }
  | { ok: false; reason: string; sample?: string };
```

Nol hasil **bukan** sukses. Kalau markup berubah dan selektor tidak cocok lagi, hasilnya
`ok: false` dengan alasan. Ini perbedaan antara cron yang berteriak dan cron yang diam-diam
mengosongkan dataset.

## Alur data

1. `scripts/snapshot.mjs` mengambil halaman sumber dan menyimpannya ke `data/fixtures/`.
   Langkah ini terpisah supaya pengambilan jaringan bisa diulang tanpa memparse ulang,
   dan supaya test tidak pernah menyentuh jaringan.
2. `src/cli/build-data.ts` menjalankan setiap adapter terhadap fixture-nya.
3. Kandidat divalidasi Zod di boundary. Setelah itu tipenya dipercaya; tidak ada validasi
   berlapis di dalam aplikasi.
4. `src/domain/rules/dedupe.ts` menggabungkan kandidat dengan kunci `familyKey--vendorSlug`.
   Entri dari beberapa sumber menjadi satu baris dengan `sources[]` dan `confidence` naik.
5. `src/domain/rules/normalize-url.ts` menaikkan `http://` ke `https://`, karena situs
   memakai CSP yang memblokir konten campuran.
6. Hasil ditulis ke `data/seed/`. File ini ikut di-commit, jadi riwayat dataset terbaca
   sebagai diff git.
7. `web/build.mjs` membaca `data/seed/`, meng-inject layout, meng-hash aset, dan menulis
   `public/`.

## Kenapa sisi baca statis

Dataset 233 entri berukuran sekitar 150 KB JSON, sekitar 30 KB setelah gzip. Filter dan
pencarian berjalan di memori browser dalam hitungan milidetik. Memanggil API untuk setiap
pencarian akan menambah satu perjalanan jaringan dari Indonesia, satu titik gagal, dan satu
tagihan, tanpa manfaat yang bisa diukur.

Konsekuensi yang harus diterima: data tidak real-time. Data berubah sehari sekali, bukan per
detik. Untuk direktori dekriptor, itu cukup.

Kalau nanti butuh data real-time (misalnya status ketersediaan alat), bentuknya endpoint
terpisah yang dipanggil setelah halaman tampil, bukan mengganti seluruh arsitektur.

## Menambah kemampuan baru

| Kebutuhan | Sentuh | Tidak sentuh |
|---|---|---|
| Sumber data baru | 1 adapter, 1 baris registry, 1 fixture, 1 test | domain, CSS, halaman |
| Halaman baru | `web/pages/*.html` | pipeline, basis data |
| Jenis kunci baru | `key-type` di domain, enum di skema | adapter |
| Bahasa baru | string di halaman, `lang` di build | JS, CSS |

Tiga titik ekstensi, semuanya eksplisit.
