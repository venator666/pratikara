# Roadmap

Setiap fase punya kriteria selesai. Fase berikutnya tidak dimulai sebelum kriteria sebelumnya
terpenuhi.

## Fase 1: Direktori yang berjalan

**Status: selesai.**

- Situs 10 halaman, tanpa framework, tanpa dependensi runtime.
- 233 dekriptor dari 202 keluarga, hasil gabungan No More Ransom dan Emsisoft.
- Pencarian, filter status, muat bertahap, dua tema, layout responsif.
- 35 test hijau: kontras, copy, arsitektur, adapter, guard ekspor.
- Halaman sumber data yang menjelaskan asal setiap entri.

Selesai berarti: situs bisa dibuka di alamat publik, tabel terisi, pencarian bekerja, dan
`npm test` hijau.

## Fase 2: Cakupan sumber

- Adapter Kaspersky, Avast, Trend Micro.
- Entri Bitdefender dikurasi manual dan ditandai demikian.
- Normalisasi alias memakai ransomwatch, supaya "Black Basta" dan "BlackBasta" tidak jadi dua
  baris.
- Pekerjaan terjadwal mingguan, dengan commit diff dataset yang bisa ditinjau.
- Halaman sumber data menampilkan tanggal sinkron terakhir per sumber.

Selesai berarti: setiap sumber yang aktif punya fixture, test, dan entri di halaman sumber
data. Jumlah dekriptor naik, dan tidak ada duplikat baru.

## Fase 3: Catatan kunci

- Tabel `key_records` dan `key_attestations`.
- Alur verifikasi dengan catatan audit.
- Pemeriksaan lokal di halaman identifikasi, memakai tabel `signatures` yang diturunkan dari
  dataset.
- Halaman per keluarga, memuat alat, kunci, dan rujukannya.

Selesai berarti: setiap kunci berstatus `verified` punya minimal satu rujukan yang bisa dibuka
orang lain, dan guard ekspor tetap menolak `restricted` masuk `public/`.

## Fase 4: Kolaborasi

- Formulir laporan dengan unggahan catatan tebusan.
- Ruang kerja analis untuk meninjau laporan.
- Endpoint baca untuk alat internal ACT.

Fase ini yang terakhir, dan sengaja begitu. Ini satu-satunya fase yang membuka pintu masuk
publik ke data. Jangan dibuka sebelum Fase 3 terbukti jalan dan catatan auditnya bisa dipercaya.

## Yang tidak dikerjakan

- Portal berita ransomware. Bukan tujuan proyek.
- Jasa pemulihan data. Situs ini rujukan, bukan penyedia jasa.
- Menyimpan sampel malware atau data korban.
- Klaim afiliasi dengan lembaga mana pun.
