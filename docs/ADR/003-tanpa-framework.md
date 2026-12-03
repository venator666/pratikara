# ADR-003: Tanpa framework di situs publik

Tanggal: 2026-12-03
Status: diterima

## Konteks

Situs butuh 10 halaman, layout berulang, satu tabel dengan pencarian dan filter, dan dua tema.
Pilihan yang tersedia: HTML+CSS+ESM murni, Astro, Next.js, atau SvelteKit.

## Keputusan

HTML, CSS, dan ES module murni. Build 200 baris bernama `web/build.mjs` yang meng-inject
partial layout, meng-hash aset, dan menulis `public/`. Nol dependensi runtime.

## Alasan

Yang dibutuhkan dari framework adalah komponen layout berulang dan prerender. Dua-duanya
selesai dalam 40 baris: satu fungsi yang menyisipkan `nav.html` dan `footer.html` ke setiap
halaman.

Yang didapat dari framework adalah toolchain, `node_modules`, build cache, dan satu lapisan
yang bisa rusak. Untuk 10 halaman statis, itu biaya tanpa manfaat.

Efek samping yang diinginkan: karena tidak ada framework, tidak ada jalan pintas untuk
menambahkan state management, router, atau data fetching di sisi klien. Semua yang butuh
JavaScript harus dijelaskan alasannya.

## Konsekuensi

- Layout tidak reaktif. Kalau nav berubah, build ulang. Itu memang yang diinginkan.
- Tidak ada hot reload. `npm run dev` menyajikan `public/` apa adanya; jalankan `npm run build`
  setelah mengubah halaman.
- Kalau nanti butuh i18n 30 bahasa seperti No More Ransom, keputusan ini perlu ditinjau ulang.
  Sampai sekarang belum.
