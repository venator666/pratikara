# ADR-002: Bitdefender dikurasi manual, tidak diakali

Tanggal: 2026-12-03
Status: diterima

## Konteks

Halaman alat dekripsi Bitdefender membalas HTTP 403 terhadap pengambilan otomatis. Banyak
sumber lain bisa diambil tanpa hambatan.

## Keputusan

Entri Bitdefender dikurasi manual dan ditandai `manual` di halaman sumber data. Tidak ada
penyamaran User-Agent, tidak ada browser otomatis.

## Alasan

Pemblokiran itu disengaja. Menembusnya dengan menyamar sebagai browser mengubah arti
pemblokiran menjadi sekadar gangguan teknis. Untuk situs yang isinya menautkan alat keamanan,
itu sikap yang salah. Kalau kami melanggar batas situs lain, tidak ada alasan bagi orang lain
untuk mempercayai data kami.

Beban kurasi manual kecil: satu halaman, beberapa kali setahun.

## Konsekuensi

- Entri Bitdefender tidak ikut jadwal sinkronisasi. Pengunjung tahu karena statusnya tertulis.
- Kalau Bitdefender membuka akses, adapter bisa ditambahkan tanpa mengubah apa pun di lapisan
  lain.
