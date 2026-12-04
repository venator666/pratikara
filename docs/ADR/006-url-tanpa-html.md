# ADR-006: URL tanpa ekstensi .html

Tanggal: 2026-12-04
Status: diterima

## Konteks

URL awal berbentuk `/dekripsi.html`. Itu bekerja, tapi terlihat seperti berkas, bukan halaman,
dan tidak konsisten dengan cara situs besar menyajikan konten.

Ada dua cara menghilangkan `.html`:

1. Tetap hasilkan `dekripsi.html`, lalu andalkan host menulis ulang URL.
2. Hasilkan `dekripsi/index.html`, biarkan directory index yang bekerja.

## Keputusan

Cara kedua. Build menulis setiap halaman sebagai `<slug>/index.html`.

## Alasan

Cara pertama memerlukan aturan rewrite di setiap tempat: dev server, `_headers` Cloudflare,
`.htaccess` Apache, dan blok Nginx. Empat tempat, empat kesempatan salah, dan dev tidak pernah
sama persis dengan produksi.

Cara kedua bekerja tanpa konfigurasi di semua host, karena directory index adalah perilaku
dasar HTTP. `docs/DEPLOY.md` jadi lebih pendek: tidak ada blok `try_files` atau `RewriteRule`
untuk halaman.

## Konsekuensi

- Setiap tautan internal harus ditulis dengan garis miring akhir. Tanpa itu, host membalas 301.
  `tests/copy.test.ts` memeriksa tidak ada `.html` di href internal, tapi tidak memeriksa garis
  miring akhir.
- `404.html` tetap di akar dengan nama itu, karena host mencarinya di situ. Build menangani ini
  secara khusus.
- Dev server harus meniru directory index. `scripts/dev.mjs` mencoba berkas, lalu
  `{path}/index.html`, lalu mengalihkan ke versi bergaris miring.
