# Deploy

## Ringkas

Fase 1 tidak butuh basis data, tidak butuh server, tidak butuh akun berbayar. Situs adalah
folder `public/` hasil `node web/build.mjs`. Host mana pun yang bisa menyajikan file statis bisa
menjalankannya.

| Tahap | Yang dipakai | Biaya |
|---|---|---|
| Sekarang | Vercel Hobby, subdomain `*.vercel.app` | Rp0 |
| Alternatif | Cloudflare Pages (bandwidth tak dihitung) | Rp0 |
| Nanti | Domain sendiri, tetap di host yang sama | harga domain saja |

## Bagian 0: Vercel

Konfigurasi sudah ada di `vercel.json`, jadi dashboard tidak perlu diisi manual.

| Field | Nilai |
|---|---|
| Framework preset | Other, atau biarkan terdeteksi (`framework: null` di `vercel.json`) |
| Build command | `node web/build.mjs` (dari `vercel.json`) |
| Output directory | `public` (dari `vercel.json`) |
| Install command | `npm install` (default) |
| Node.js version | `22.x` (dari `engines.node` di `package.json`) |

### Mengapa `trailingSlash` sengaja tidak di-set

Skema resmi Vercel: `false` akan membalas `308` dan mengalihkan `/dekripsi/777/` ke
`/dekripsi/777`. Nilai `undefined` (default) melayani kedua bentuk tanpa pengalihan.

Semua tautan internal situs memakai garis miring akhir. Default berarti nol pengalihan dan nol
risiko. Jangan diubah tanpa alasan.

### Header keamanan

`public/_headers` adalah format Cloudflare, tidak dibaca Vercel. Karena itu header yang sama
ditulis ulang di `vercel.json` bagian `headers`. Kalau salah satu diubah, ubah keduanya, atau
hanya pakai satu host.

### SITE_URL

`web/build.mjs` memilih alamat berurutan:

1. `SITE_URL` eksplisit, kalau diset.
2. `VERCEL_PROJECT_PRODUCTION_URL` (domain produksi, dipakai saat build production).
3. `VERCEL_URL` (URL deploy, dipakai saat build preview).
4. `http://localhost:4321` — pengembangan lokal, disertai peringatan.

Artinya sitemap dan hreflang otomatis benar di Vercel. `SITE_URL` hanya perlu diset saat memakai
domain sendiri, supaya alamat `*.vercel.app` tidak tertinggal di sitemap.

### Verifikasi setelah deploy

```bash
curl -sI https://<nama>.vercel.app/ | findstr /i "content-security-policy strict-transport"
curl -s -o nul -w "beranda %{http_code}\n" https://<nama>.vercel.app/
curl -s -o nul -w "keluarga %{http_code}\n" https://<nama>.vercel.app/dekripsi/777/
curl -s -o nul -w "en %{http_code}\n" https://<nama>.vercel.app/en/decryptors/
curl -s -o nul -w "404 %{http_code}\n" https://<nama>.vercel.app/en/decryptors/777/
```

Empat yang pertama harus `200`. Yang terakhir harus `404` — halaman keluarga hanya punya satu
alamat, dan `/en/decryptors/777/` memang tidak pernah dibuat.

Lalu buka `/sitemap.xml` dan pastikan `<loc>` memuat domain `*.vercel.app`, bukan `localhost`.

## Bagian 1: Cloudflare Pages (alternatif)

Pilih Cloudflare Pages kalau ingin bandwidth tak dihitung. ToS Vercel Hobby membatasi pemakaian
non-komersial.

1. Buka `dash.cloudflare.com`, masuk **Workers & Pages**, pilih **Create**, lalu **Pages**.
2. Hubungkan akun GitHub, pilih repositori `pratikara`.
3. Isi konfigurasi build:

| Field | Nilai |
|---|---|
| Framework preset | None |
| Build command | `node web/build.mjs` |
| Build output directory | `public` |
| Root directory | (kosong) |
| Environment variables | `NODE_VERSION` = `22` |

4. Simpan dan tunggu build pertama.

Header keamanan dibaca dari `public/_headers` yang ditulis `web/build.mjs`. Memeriksa:

```bash
curl -sI https://<nama>.pages.dev/ | findstr /i "content-security-policy strict-transport"
```



## Bagian 2: Setelah membeli domain

### 2.1 Tetap di Cloudflare Pages (rekomendasi)

Biaya: hanya domain. Bandwidth tetap tidak dihitung.

1. Beli domain di registrar mana pun. `.id` sekitar Rp200 ribu per tahun, `.my.id` lebih murah.
2. Di Cloudflare, tambahkan domain sebagai zone, lalu ganti nameserver di registrar ke
   nameserver Cloudflare yang diberikan.
3. Tunggu propagasi. Biasanya di bawah satu jam, kadang sampai 24 jam.
4. Di project Pages, buka **Custom domains**, tambahkan `pratikara.id` dan `www.pratikara.id`.
5. Cloudflare membuat record DNS-nya otomatis. Kalau tidak, buat manual:
   - `pratikara.id` -> `CNAME` ke `<nama>.pages.dev`
   - `www` -> `CNAME` ke `<nama>.pages.dev`
6. Pada SSL/TLS, pilih mode **Full (strict)**. Jangan **Flexible**: mode itu membuat
   pengalihan tak berujung dan memutus header keamanan.
7. Aktifkan **Always Use HTTPS**.
8. Aktifkan **HSTS** setelah yakin kedua hostname berjalan. HSTS tidak bisa dibatalkan cepat,
   jadi tunggu sampai yakin.
9. Arahkan `www` ke apex atau sebaliknya dengan **Redirect Rules**, pilih satu arah saja.
10. Perbarui `SITE_URL` menjadi `https://pratikara.id`, lalu deploy ulang.

Periksa:

```bash
curl -sI https://pratikara.id/ | findstr /i "strict-transport content-security"
curl -sI http://pratikara.id/ | findstr /i "location"
```

Yang kedua harus membalas `301` ke `https://`.

### 2.2 Shared hosting atau cPanel

Kalau sudah punya hosting dan ingin menyatukan semuanya di sana.

1. Jalankan `npm run build` di komputer lokal.
2. Unggah **isi** `public/` ke `public_html/` lewat File Manager atau FTP. Bukan foldernya,
   tapi isinya.
3. Buat `.htaccess` di `public_html/`:

```apache
Options -Indexes
DirectoryIndex index.html

<IfModule mod_headers.c>
  Header always set X-Content-Type-Options "nosniff"
  Header always set Referrer-Policy "strict-origin-when-cross-origin"
  Header always set X-Frame-Options "DENY"
  Header always set Permissions-Policy "geolocation=(), microphone=(), camera=()"
  Header always set Strict-Transport-Security "max-age=31536000; includeSubDomains"
  Header always set Content-Security-Policy "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
</IfModule>

<IfModule mod_deflate.c>
  AddOutputFilterByType DEFLATE text/html text/css text/javascript application/javascript application/json image/svg+xml
</IfModule>

<IfModule mod_expires.c>
  ExpiresActive On
  ExpiresByType font/woff2 "access plus 1 year"
  ExpiresByType image/webp "access plus 1 year"
  ExpiresByType image/svg+xml "access plus 1 year"
  ExpiresByType text/css "access plus 1 year"
  ExpiresByType application/javascript "access plus 1 year"
  ExpiresByType text/html "access plus 5 minutes"
</IfModule>

ErrorDocument 404 /404.html
```

4. Aktifkan SSL gratis. Di cPanel biasanya bernama **AutoSSL** atau **Let's Encrypt SSL**.
   Tunggu sampai statusnya aktif sebelum memaksa HTTPS.
5. Aktifkan **Force HTTPS Redirect** setelah SSL aktif.
6. Muat ulang situs, periksa seperti daftar di 1.3.

Nama file aset sudah mengandung hash, jadi cache satu tahun aman. Nama file berubah setiap
kali isinya berubah.


### 2.3 VPS dengan Nginx

Kalau ingin kendali penuh. Contoh untuk Ubuntu 24.04, domain `pratikara.id`.

```bash
sudo apt update
sudo apt install -y nginx certbot python3-certbot-nginx
sudo mkdir -p /var/www/pratikara
```

Salin `public/` ke server:

```bash
rsync -avz --delete public/ user@server:/var/www/pratikara/
```

`/etc/nginx/sites-available/pratikara`:

```nginx
server {
    listen 80;
    listen [::]:80;
    server_name pratikara.id www.pratikara.id;
    root /var/www/pratikara;
    index index.html;

    charset utf-8;

    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    add_header X-Frame-Options "DENY" always;
    add_header Permissions-Policy "geolocation=(), microphone=(), camera=()" always;
    add_header Content-Security-Policy "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'" always;

    gzip on;
    gzip_comp_level 6;
    gzip_min_length 512;
    gzip_types text/html text/css text/javascript application/javascript application/json image/svg+xml;

    location /assets/ {
        add_header Cache-Control "public, max-age=31536000, immutable";
        try_files $uri =404;
    }

    location /data/ {
        add_header Cache-Control "public, max-age=300";
        try_files $uri =404;
    }

    location / {
        try_files $uri $uri/ =404;
    }

    error_page 404 /404.html;

    location = /404.html {
        internal;
    }
}
```

Aktifkan dan minta sertifikat:

```bash
sudo ln -s /etc/nginx/sites-available/pratikara /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
sudo certbot --nginx -d pratikara.id -d www.pratikara.id
```

Certbot mengubah blok menjadi `listen 443 ssl` dan menambahkan pengalihan dari port 80.
Perpanjangan otomatis lewat timer systemd; periksa dengan `sudo certbot renew --dry-run`.

Deploy berikutnya cukup rsync. Tidak ada proses yang perlu di-restart, karena isinya file statis.

## Bagian 3: Kalau nanti memakai basis data

Fase 1 tidak memakai basis data. Bagian ini berlaku ketika pipeline dipindahkan ke Postgres
(Supabase).

### 3.1 Supabase Free

Batas yang perlu diketahui sebelum memilih:

| Batas | Angka |
|---|---|
| Ukuran basis data | 500 MB |
| Egress | 5 GB per bulan |
| Storage file | 1 GB |
| Project aktif | 2 |
| Project pause | setelah 1 minggu tanpa aktivitas |
| Backup otomatis | tidak ada di Free |

Dua konsekuensi.

**Heartbeat.** Pekerjaan terjadwal harian menulis ke tabel `source_runs`, jadi project tidak
pernah menganggur tujuh hari. Kalau cron berhenti, project akan ter-pause. Situs tetap hidup
karena sisi baca statis. Prosedur memulihkan ada di `docs/OPERATIONS.md`.

**Backup sendiri.** Free tidak punya backup otomatis:

```bash
pg_dump --format=custom --no-owner "$DATABASE_URL_SESSION" > backup-$(date +%F).dump
```

Simpan tiga lapis: file dump di storage terpisah, `schema.sql` di git, dan dataset hasil
ekspor di git. Basis data boleh hilang kapan saja. Yang tidak boleh hilang adalah dataset dan
skemanya.

### 3.2 Koneksi

Dua port berbeda, jangan tertukar:

| Keperluan | Port | Kenapa |
|---|---|---|
| Pipeline harian | 6543 (pooler, transaction mode) | banyak koneksi pendek |
| Migrasi `drizzle-kit` | 5432 (session mode) | migrasi butuh session, bukan transaction |

Memakai port 6543 untuk migrasi menghasilkan kegagalan acak yang sulit dilacak.

### 3.3 Migrasi keluar dari Free

1. Ambil dump dari Free: `pg_dump --format=custom`.
2. Buat project baru, ambil connection string session mode.
3. Pulihkan: `pg_restore --no-owner --no-acl -d "$DATABASE_URL_SESSION" backup.dump`.
4. Jalankan `npm run db:push` untuk memastikan skema cocok.
5. Jalankan pipeline sekali, bandingkan jumlah baris dengan hasil sebelumnya.
6. Pindahkan secret di GitHub Actions ke koneksi baru.
7. Matikan project lama setelah seminggu tanpa masalah.

Langkah 5 penting. Tanpa pembanding, kesalahan restorasi tidak terlihat sampai ada yang
melaporkan data hilang.

## Bagian 4: Checklist pindah domain

Dipakai saat berpindah dari `*.pages.dev` ke domain sendiri.

1. Catat semua URL lama yang mungkin sudah dibagikan orang.
2. Setelah domain aktif, tambahkan pengalihan permanen dari alamat lama. Di Cloudflare,
   gunakan **Redirect Rules**: `pratikara.pages.dev/*` ke `https://pratikara.id/$1`, status `301`.
3. Perbarui `SITE_URL`, deploy ulang, periksa `sitemap.xml` memuat domain baru.
4. Daftarkan domain ke Google Search Console dan Bing Webmaster. Kirim sitemap.
5. Periksa `robots.txt` menunjuk sitemap di domain baru.
6. Uji pratinjau tautan: tempel URL ke WhatsApp dan X, lihat judul serta deskripsi muncul.
7. Uji di jaringan seluler, bukan hanya Wi-Fi.
8. Jalankan Lighthouse, target: Performance 95, Accessibility 100, Best Practices 100, SEO 100.

Tidak perlu cookie banner. Situs ini tidak memasang analytics, iklan, atau cookie pelacak.
Satu-satunya penyimpanan lokal adalah preferensi tema, yang tidak mengidentifikasi siapa pun.

Kalau nanti ingin menghitung kunjungan, pakai Cloudflare Web Analytics: tanpa cookie, tanpa
sidik jari browser, dan tidak mengubah kebutuhan banner.
