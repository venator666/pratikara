# ADR-008: Halaman per keluarga, netral bahasa

Tanggal: 2026-12-04
Status: diterima

## Konteks

Halaman prosa digandakan per bahasa: `/dekripsi/` dan `/en/decryptors/`. Itu benar, karena
isinya kalimat yang benar-benar berbeda.

Tapi ada 202 keluarga ransomware yang masing-masing butuh halaman sendiri, dan isinya bukan
prosa. Isinya nama keluarga, nama alat, nama vendor, ekstensi, tanggal, dan sekitar dua belas
label tombol. Semuanya sama di kedua bahasa. Menggandakannya berarti 404 berkas dengan isi
yang 95% identik, dan 202 URL Inggris yang tidak menambah apa pun bagi pembaca.

## Keputusan

Halaman keluarga dibuat **satu per keluarga**, bukan satu per keluarga per bahasa.
Labelnya dua bahasa dalam satu dokumen, CSS yang memilih mana yang tampil.

```
/dekripsi/777/        <- satu berkas, dua bahasa
/dekripsi/jigsaw/     <- satu berkas, dua bahasa
```

Halaman prosa tetap dua bahasa dengan URL terpisah.

## Alasan

Markup-nya kecil. Dua belas label, sekitar 400 bita per halaman. Menggandakannya tidak
menambah beban yang berarti, sementara menggandakan seluruh dokumen menambah 202 berkas.

Tidak ada kedipan bahasa, karena pemilihan terjadi di CSS, bukan JavaScript. Atribut
`data-lang` disetel oleh skrip kecil di `<head>` sebelum layar digambar.

Berganti bahasa di halaman keluarga tidak memuat ulang apa pun. Itu lebih cepat daripada
situs sumbernya sendiri, dan tetap bekerja tanpa JavaScript: pembaca tanpa JS melihat versi
bahasa default, bukan halaman kosong.

## Konsekuensi

- Mesin pencari hanya mengindeks versi Indonesia dari 202 halaman itu. Kerugiannya kecil,
  karena kata kunci yang dicari di halaman jenis ini adalah nama keluarga (`777`, `Akira`,
  `LockBit`), dan itu identik di kedua bahasa.
- Setiap tautan internal di halaman keluarga diberi `data-route`, lalu `lang.js` menulis
  ulang `href` sesuai pilihan bahasa. Tanpa itu, memilih English lalu mengklik menu akan
  mendarat di halaman Indonesia. Dijaga `tests/keluarga.test.ts`.
- Sitemap sengaja **tidak** menulis `xhtml:link` untuk 202 halaman ini, karena tidak ada
  pasangan bahasa yang bisa ditunjuk. Halaman prosa tetap punya blok hreflang lengkap.
- Kalau nanti terbukti merugikan SEO, membaliknya murah: satu baris di `routes.json`.
  Tidak ada kode yang perlu ditulis ulang.

## Tiga jebakan yang ditemukan saat implementasi

**`pageUrl()` memakai fallback diam-diam.** Fungsi itu membaca `paths[slug]`; untuk slug
`keluarga` hasilnya `undefined`, lalu dirangkai menjadi `/`. Akibatnya 202 blok sitemap
mengklaim beranda sebagai versi Inggrisnya. Sekarang fungsi itu `throw` untuk slug tak dikenal.
Satu `throw` langsung membongkar jebakan ketiga di bawah.

**Nama berkas ≠ kunci rute.** `web/pages/index.html` harus dipetakan ke kunci `beranda`, bukan
`index`. Sebelumnya ini "bekerja" hanya karena `undefined` menghasilkan `/` — kebetulan yang
benar. Sesudah `throw` dipasang, build langsung gagal dan memaksa pemetaan eksplisit
(`PAGE_KEY`).

**Tabel direktori menautkan alamat yang tidak ada.** Di `/en/decryptors/`, tautan keluarga
sempat dibentuk sebagai `/en/decryptors/<slug>/`, dan alamat itu tidak pernah dibuat — 404
untuk setiap klik dari pembaca berbahasa Inggris. Sekarang selalu `/dekripsi/<slug>/`.


## Yang ditolak

**Akordeon inline seperti No More Ransom.** Sumber itu membuka detail di tempat, tanpa URL
sendiri. Akibatnya satu halaman memuat 184 keluarga sekaligus, dan hasilnya tidak bisa
dibagikan atau diindeks per keluarga. Tautan nyata lebih berguna.

**Halaman per alat, bukan per keluarga.** 233 alat berarti 233 halaman, dan 27 keluarga akan
punya beberapa halaman hampir kembar. Per keluarga lebih tepat: pembaca mencari "siapa yang
punya alat untuk keluarga saya", bukan "apa nama berkas alatnya".
