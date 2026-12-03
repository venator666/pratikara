# DESIGN.md

Spesifikasi desain. Direview seperti kode: kalau keputusan berubah, file ini berubah di PR yang sama.

## Design Read

| Field | Isi |
|---|---|
| Produk | Repositori publik kunci dan alat dekripsi ransomware untuk korban di Indonesia |
| Penyelenggara | Anon Cyber Team |
| Audiens utama | Korban di jam pertama, biasanya non-teknis dan panik |
| Audiens kedua | Analis IT yang mencari tool untuk satu keluarga tertentu |
| Audiens ketiga | Peneliti dan jurnalis yang memverifikasi dataset |
| Tugas utama | Menjawab satu pertanyaan: file saya bisa dibuka atau tidak, dan dengan apa |
| Karakter | Tegas, tenang, operasional. Ruang gawat darurat, bukan vendor SaaS |
| Bukan | Clone Europol, SaaS gelap, estetika hacker, tema kripto neon |

## Dials

| Dial | Nilai | Alasan satu baris |
|---|---|---|
| ENERGY | 2 | Pengunjung dalam tekanan. Desain harus jelas, bukan menarik perhatian |
| RHYTHM | 2 | Hero dan direktori butuh bentuk berbeda, sisanya disiplin satu grid |
| MOTION | 1 | Hanya hover, focus, dan transisi filter 120ms. Audiens stres dan `prefers-reduced-motion` |

## Motif identitas: pita triase

Setiap entri data diberi pita warna 3px di tepi kiri.

| Status | Warna | Arti |
|---|---|---|
| `available` | hijau | Alat dekripsi tersedia dan gratis |
| `partial` | amber | Ada alat, tapi versi terbatas atau berbayar |
| `none` | abu | Belum ada solusi publik |

Alasan: pita ini adalah jawaban dari pertanyaan utama pengunjung, jadi membawa data. Bukan stripe dekoratif. Hanya muncul pada baris data, tidak pernah pada kartu pemasaran atau header.

## Palet

Diambil dari logo ACT (`logo act new.png`): hitam `#000000`, putih `#FDFDFD`, cyan `#02C0FE`.

| Token | Light | Dark | Peran |
|---|---|---|---|
| `--ink` | `#0B0E10` | `#F2F4F5` | teks utama |
| `--paper` | `#F7F7F5` | `#0B0E10` | latar halaman |
| `--surface` | `#FFFFFF` | `#14181B` | latar panel |
| `--muted` | `#5A6167` | `#9AA3AA` | teks sekunder |
| `--line` | ink 14% | ink 18% | garis pemisah |
| `--accent` | `#04789A` | `#02C0FE` | aksen dan fokus |

Cyan asli logo `#02C0FE` gagal sebagai teks di latar terang (1.96:1). Karena itu accent punya dua nilai: `#02C0FE` hanya untuk permukaan gelap, `#04789A` untuk teks di latar terang (4.71:1). Angka ini dihitung ulang oleh `tests/contrast.test.ts` di setiap build.

Warna status (`--ok`, `--partial`, `--none`) dideklarasikan sebagai token fungsional terpisah, bukan bagian palet merek. Alasan: status mengemban makna.

## Tipografi

| Peran | Font | Alasan |
|---|---|---|
| Display dan body | Bricolage Grotesque (variable) | Berkarakter di ukuran besar tanpa aneh di ukuran teks, dan bukan Inter atau Geist yang jadi default |
| Data | IBM Plex Mono | Nama family dan ekstensi dibandingkan karakter per karakter; mono membuat `.akira` dan `.ak1ra` terlihat berbeda |

Keduanya SIL OFL, di-self-host sebagai woff2 subset latin. Tanpa CDN pihak ketiga. `font-display: swap`.

Ukuran: body 17px/1.6 karena kata Bahasa Indonesia lebih panjang dari Inggris. Skala display rasio 1.25, skala UI 1.125. Prosa dibatasi 68ch; direktori 80rem karena isinya tabel. Dua measure berbeda karena jenis kontennya berbeda.

## Aturan bentuk

| Elemen | Aturan | Alasan |
|---|---|---|
| Radius | 0 pada tabel, input, tombol. 10px hanya pada drop zone | Radius menandai satu permukaan interaktif besar; tabel tetap persegi karena tabel |
| Shadow | tidak ada | Elevation tak bermakna di direktori datar; struktur dibawa border 1px |
| Glass | tidak ada | Tidak ada lapisan yang perlu tembus pandang |
| Glow | hanya focus ring | Satu-satunya sinyal fokus, dosis 1 |
| Ikon | 3 SVG tangan | Set ikon generik menarik tampilan ke arah default |
| Border kiri | hanya pita triase pada baris data | Stripe tanpa makna dilarang |

## Breakpoint

Ditempatkan di titik konten patah, bukan di nama perangkat.

| Nama | Lebar | Yang berubah |
|---|---|---|
| `sm` | 40rem | nav jadi menu bertombol, semua grid jadi satu kolom |
| `md` | 56rem | tabel mulai tampil tiga kolom |
| `lg` | 80rem | measure penuh, tabel lima kolom |

## Copy

Nada instruksi darurat yang ditulis orang yang pernah menanganinya. Kalimat pendek. Tidak menyalahkan korban. Tanpa em dash. Tanpa buzzword.

| Konteks | Tulis | Jangan tulis |
|---|---|---|
| H1 | File Anda terenkripsi. Sekarang apa? | Buka kunci hidup digital Anda |
| CTA utama | Periksa file terenkripsi | Mulai Sekarang |
| Hasil kosong | Tidak ada hasil untuk "xyz". Coba nama ekstensi file Anda, misalnya `.akira`. | Tidak ada data |
| Sync gagal | Sinkronisasi gagal 3 Des 2026 04.12. Data terakhir 26 Nov 2026. | Terjadi kesalahan |
| Privasi | File dibaca di browser ini dan tidak dikirim ke server mana pun. | Kami peduli privasi Anda |

Dijaga oleh `tests/copy.test.ts`: memindai `public/**/*.html` untuk em dash dan daftar buzzword.

## Keputusan dan alasannya

| Keputusan | Alasan satu baris |
|---|---|
| Hero berisi alat, bukan slogan | Pengunjung datang untuk menyelesaikan masalah |
| Direktori berupa tabel, bukan grid kartu | 700 entri dibandingkan lintas baris; grid kartu mematikan perbandingan kolom |
| Tombol muat lagi, bukan infinite scroll | Pengunjung butuh titik berhenti |
| Dark mode ikut OS plus toggle | Sebagian korban bekerja malam; preferensi disimpan |
| Tanpa gambar dekoratif | Tidak ada gambar yang membantu memilih dekriptor |
| Nav 5 item | Lebih dari itu menambah beban kognitif tanpa menambah jalan keluar |
