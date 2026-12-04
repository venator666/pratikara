# Sumber data

Setiap sumber punya adapter sendiri di `src/infrastructure/sources/`. Halaman ini mencatat
cara mengambil, apa yang dihasilkan, dan di mana bisa gagal.

## Yang sudah berjalan

### 1. No More Ransom

| Field | Isi |
|---|---|
| URL | `https://www.nomoreransom.org/en/decryption-tools.html` |
| Jenis | HTML, server-rendered |
| Adapter | `nomoreransom.ts` |
| Autentikasi | tidak perlu |
| Frekuensi | mingguan |
| Batas laju | 1 permintaan per 7 detik |
| Hasil | 223 entri, 184 keluarga |

Struktur yang dipakai:

```
ul#ransomList
  > li                          per keluarga
      .expandable
        h2 > button             nama keluarga, akhiran "Ransom" dibuang
        .expandable-content
          ul.grid-layout
            > li                per alat
                p (pertama)     nama alat, diambil sebelum " is designed to decrypt"
                p.small         "Tool made by X" -> vendor
                a.button        tautan unduh
                a[title="how-to guide"]
```

Mode gagal: kalau `ul#ransomList` tidak ditemukan, parser mengembalikan `ok: false`. Kalau
`li` ditemukan tetapi nol entri berhasil divalidasi, juga `ok: false`. Entri yang dilewati
dilaporkan ke stderr dengan nama keluarga.

Batasan: tidak ada class per item, jadi selektor bergantung pada urutan tag di dalam `li`.
Perubahan markup akan tertangkap oleh golden test, bukan oleh produksi.

### 2. Emsisoft

| Field | Isi |
|---|---|
| URL | `https://www.emsisoft.com/en/ransomware-decryption-tools/` |
| Jenis | HTML, server-rendered |
| Adapter | `emsisoft.ts` |
| Autentikasi | tidak perlu |
| Frekuensi | mingguan |
| Batas laju | 1 permintaan per 7 detik |
| Hasil | 86 entri |

Struktur yang dipakai:

```
article.Post
  .Post__image
  .Post__content
    .Post__header
      span.Post__header__time      "[Sep, 28, 2016] - Version: 1.0.0.51"
      h2.Post__header__title > a   nama alat, akhiran "decryptor" dibuang
    .Post__body
    .Post__download > a            tautan unduh
```

Tanggal diurai ke format ISO `YYYY-MM-DD`. Regex menerima bentuk `[Sep, 28, 2016]` dan
`[Sep 28, 2016]`.

### 3. ransomware.live API v2

| Field | Isi |
|---|---|
| URL | `https://api.ransomware.live/v2/groups` |
| Jenis | JSON |
| Adapter | `ransomwarelive.ts` |
| Autentikasi | tidak perlu |
| Frekuensi | harian |
| Batas laju | 1 permintaan per 61 detik |

Menghasilkan metadata grup: nama, alias, deskripsi, tanggal ditambahkan, apakah situs
kebocoran masih hidup. Berguna untuk normalisasi nama keluarga, bukan untuk alat dekripsi.

Endpoint lain yang tersedia dan sudah diverifikasi ada: `/v2/recentvictims`,
`/v2/group/{name}`. Belum dipakai di Fase 1.

Batasan: API ini menyatakan penggunaannya untuk keperluan pribadi, bukan korporat. Untuk
pemakaian institusional, gunakan jalur PRO yang memerlukan kunci. Batas 1 permintaan per
menit berarti mengambil dua endpoint butuh dua menit; pipeline harus menghormati itu.

## Yang direncanakan

| Sumber | Jenis | Catatan |
|---|---|---|
| Kaspersky No Ransom | HTML | `noransom.kaspersky.com`, terverifikasi 200 dan aktif |
| Avast Decryption Tools | HTML | Membalas 403 ke fetch tanpa header browser; butuh penanganan khusus |
| Bitdefender | manual | Membalas 403 ke pengambilan otomatis. Entri dikurasi tangan, ditandai `manual` |
| ransomwatch | HTML/repo | Nama dan alias grup, untuk normalisasi |
| Advisory lembaga | manual | CISA StopRansomware, Europol. Sumber kunci hasil operasi penegakan hukum |

**Trend Micro: dibuang.** Halaman `trendmicro.com/en_us/forHome/home-user/ransomware-decryptor.html`
diverifikasi membalas HTTP 404 pada 4 Desember 2026. Halaman itu sudah tidak ada, bukan
diblokir. Entri Trend Micro tetap muncul di dataset karena dibawa oleh No More Ransom, yang
mendistribusikan alatnya lewat tautan langsung.

## Sumber yang sengaja tidak diotomatiskan

**Bitdefender.** Pengambilan otomatis ditolak. Alternatifnya adalah menyamar sebagai browser
atau memakai browser otomatis. Keduanya melanggar maksud pembatasan itu. Keputusan: entri
Bitdefender dikurasi manual dan ditandai `manual` di halaman sumber data, sehingga pengunjung
tahu entri itu tidak ikut jadwal sinkronisasi.

**ID Ransomware.** Tidak ada API publik. Situs ini hanya menautkan pengunjung ke sana, tidak
memanggilnya. Mengakali endpoint POST-nya akan rapuh dan melanggar batas pemakaian.

## Aturan pengambilan

1. Hormati `robots.txt`. Kalau jalur dilarang, adapter tidak dijalankan.
2. Sertakan `User-Agent` yang memuat kontak. Saat ini `PratikaraBot/0.1 (+CONTACT_EMAIL)`.
3. Jeda minimal antar permintaan ke host yang sama, sesuai `meta.rateLimit.minDelayMs`.
4. Retry maksimal dua kali, hanya untuk kegagalan jaringan dan status 5xx. Status 403 dan 404
   tidak di-retry, karena mengulang tidak akan mengubah hasil.
5. Simpan dokumen mentah ke `data/fixtures/` supaya bisa diuji ulang tanpa jaringan.

## Menambah sumber baru

Empat langkah:

1. Simpan fixture: tambahkan URL ke `scripts/snapshot.mjs`, jalankan, periksa hasilnya.
2. Ukur markup dengan skrip sekali pakai sebelum menulis selektor. Jangan menulis selektor
   dari ingatan atau dari tebakan.
3. Tulis adapter yang mengimplementasikan `SourceAdapter<Candidate>`. Kembalikan `ok: false`
   dengan alasan bila nol entri.
4. Tambahkan ke `HARNESSES` di `src/cli/build-data.ts` dan tulis test di `tests/adapters/`
   yang memeriksa jumlah entri, field wajib, dan kegagalan bernama.

Test wajib memeriksa minimal satu contoh konkret, misalnya "keluarga Akira harus ada".
Test yang hanya memeriksa jumlah akan lolos walaupun field-nya tertukar.

## Lisensi

| Sumber | Status |
|---|---|
| No More Ransom | Hak cipta Europol dan mitra. Dipakai sebagai rujukan; teks tidak disalin, hanya nama keluarga, nama alat, nama vendor, dan URL. |
| Emsisoft | Halaman publik. Nama alat, versi, dan tanggal dikutip sebagai fakta. |
| ransomware.live | API publik tanpa autentikasi. Data faktual. |
| Lainnya | Dicatat per sumber saat diaktifkan. |

Tidak ada teks, logo, atau tata letak yang disalin dari sumber mana pun. Semua prosa di situs
ditulis sendiri. Nama keluarga, alat, dan vendor adalah penanda faktual.
