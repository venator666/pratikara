# ADR-001: Situs publik disajikan statis

Tanggal: 2026-12-03
Status: diterima

## Konteks

Dataset 233 dekriptor, akan bertambah menjadi beberapa ratus. Pengunjung membuka halaman
direktori dan mencari nama keluarga. Data berubah paling cepat sehari sekali.

## Keputusan

Situs publik adalah file statis. Tidak ada server aplikasi, tidak ada query basis data saat
halaman dibuka. Data diekspor sebagai JSON dan ikut di-commit.

## Alasan

Dataset 150 KB JSON, sekitar 30 KB setelah gzip. Filter dan pencarian selesai dalam hitungan
milidetik di browser. Memanggil API untuk setiap pencarian menambah satu perjalanan jaringan
dari Indonesia, satu titik gagal, dan satu tagihan, tanpa manfaat yang bisa diukur.

Konsekuensi kedua yang lebih penting: situs tetap hidup kalau pipeline mati. Pengunjung yang
sedang panik tidak boleh mendapat halaman error karena cron semalam gagal.

## Konsekuensi

- Data tidak real-time. Diterima, karena alat dekripsi tidak berubah per detik.
- Perubahan data masuk riwayat git sebagai diff. Ini keuntungan, bukan biaya.
- Kalau nanti butuh data real-time, bentuknya endpoint terpisah yang dipanggil setelah halaman
  tampil, bukan mengganti seluruh arsitektur.
