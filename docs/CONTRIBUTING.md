# Kontribusi

## Sebelum menulis kode

Baca `DESIGN.md` dan `docs/ARCHITECTURE.md`. Dua dokumen itu menjelaskan batas yang tidak boleh
dilanggar, dan alasannya. Kalau menurut Anda batas itu salah, ubah dokumennya di PR yang sama
dengan perubahan kodenya. Batas yang tidak tercatat akan dilanggar tanpa ada yang tahu.

## Menjalankan

```bash
npm install
npm run build
npm test
npm run dev     # http://localhost:4321
```

`npm test` harus hijau sebelum PR dibuka. Test mencakup kontras warna di kedua tema, larangan
em dash dan buzzword, aturan dependensi antar lapisan, dan golden test untuk setiap adapter.

## Tiga jenis kontribusi

### Menambah dekriptor yang belum ada

Jangan sunting `data/seed/`. Folder itu keluaran, bukan masukan. Kalau sumber sudah punya
entrinya tetapi hasil parse kita tidak, masalahnya ada di adapter atau aturan dedupe. Perbaiki
di sana.

### Menambah sumber data

1. Tambahkan URL ke `scripts/snapshot.mjs`, jalankan, simpan fixture.
2. Ukur markup dengan skrip sekali pakai. Jangan menulis selektor dari tebakan.
3. Tulis adapter di `src/infrastructure/sources/`.
4. Daftarkan di `HARNESSES`, `src/cli/build-data.ts`.
5. Tulis test di `tests/adapters/` yang memeriksa jumlah entri, field wajib, dan satu contoh
   konkret (misalnya "keluarga X harus ada dengan vendor Y").
6. Catat sumbernya di `docs/SUMBER-DATA.md` dan `data/seed/sources.json`.

Adapter harus mengembalikan `{ ok: false, reason }` bila nol entri berhasil diparse. Nol hasil
bukan sukses.

### Mengubah tampilan

Semua warna, ukuran, dan jarak datang dari `web/assets/css/tokens.css`. Jangan menulis nilai
heksadesimal langsung di file CSS lain. Kalau token baru dibutuhkan, tambahkan di kedua tema,
lalu jalankan `npm test`. Test kontras akan menolak pasangan yang gagal 4.5:1.

Jangan menambah atribut `style` di HTML. CSP memblokirnya, dan `tests/copy.test.ts` gagal.

## Aturan penulisan

- Prosa Bahasa Indonesia. Kalimat pendek. Tanpa em dash, tanpa buzzword.
- Nama family, nama alat, dan nama vendor ditulis apa adanya, tanpa diterjemahkan.
- Jangan mengarang angka, tanggal, atau kutipan. Kalau butuh data, ambil dari sumber.
- Komentar kode menjelaskan alasan, bukan mengulang isi baris. Satu baris, dua kalau perlu.

## Review

- Perubahan yang menyentuh `src/domain/` butuh satu peninjau.
- Perubahan yang menambah sumber data butuh satu peninjau yang menjalankan test adapter.
- Perubahan pada catatan kunci (`key_records` di Fase 3) butuh dua peninjau. Alasannya ada di
  `docs/KEY-REPOSITORY.md`: tautan alat bisa diperiksa dengan membukanya, kunci tidak.

## Yang tidak diterima

- Menambahkan analytics, iklan, atau pelacak pihak ketiga.
- Menambahkan dependensi runtime ke situs publik. Situs ini sengaja tanpa framework.
- Mengambil data dengan menyamar sebagai browser untuk melewati pemblokiran.
- Menyimpan berkas malware, sampel terenkripsi, atau data korban.
- Menyalin teks, logo, atau tata letak dari situs lain.
