# ADR-005: Cloudflare Pages, bukan Vercel

Tanggal: 2026-12-03
Status: diterima

## Konteks

Situs statis, tanpa build server, publik, dibaca gratis. Butuh hosting gratis untuk Fase 1,
lalu dukungan domain sendiri.

## Keputusan

Cloudflare Pages.

## Alasan

| Platform | Bandwidth gratis | Catatan |
|---|---|---|
| Cloudflare Pages | tidak dihitung | header kustom lewat `_headers`, SSL, domain sendiri |
| Vercel Hobby | 100 GB/bulan | ToS membatasi pemakaian non-komersial |
| Netlify Free | 100 GB/bulan | aman, kuota lebih kecil |
| GitHub Pages | 100 GB/bulan | paling sederhana, tanpa header kustom |

Untuk situs direktori yang dibaca banyak orang tanpa pendapatan, batas bandwidth adalah risiko
nyata. Cloudflare tidak menghitungnya. Selain itu `_headers` memberi kendali penuh atas CSP dan
HSTS, yang tidak tersedia di GitHub Pages.

## Konsekuensi

- Bergantung pada Cloudflare. Kalau pindah, isi `public/` bisa dipindah apa adanya ke host
  statis mana pun. Tidak ada vendor lock-in di tingkat kode.
- Tidak bisa menjalankan kode server di Pages tanpa Workers. Untuk Fase 4 (formulir laporan),
  Workers dan D1 tersedia di platform yang sama, jadi jalur itu tetap terbuka.
