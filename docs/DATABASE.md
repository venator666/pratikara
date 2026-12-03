# Basis data

Fase 1 **tidak memakai basis data**. Dokumen ini menjelaskan skema yang direncanakan, supaya
keputusan Fase 1 tidak menutup jalan ke sana.

## Kenapa ditunda

Dataset 233 entri berukuran sekitar 150 KB JSON. Filter dan pencarian berjalan di browser
dalam hitungan milidetik. Memasukkan basis data sekarang menambah satu titik gagal dan satu
tagihan tanpa manfaat yang bisa diukur.

Basis data mulai berbayar ketika datanya butuh hal yang tidak bisa dilakukan file:

- status `unverified` yang perlu diantrekan untuk ditinjau
- catatan audit siapa mengubah apa
- pencarian teks penuh di catatan tebusan dan pengumuman
- beberapa analis menulis bersamaan

Itu Fase 3. Sebelum itu, file lebih unggul karena riwayatnya terbaca sebagai diff git.

## Kalau sudah waktunya: Postgres

Supabase dipilih karena menyediakan basis data, storage, dan autentikasi dalam satu tempat.
Alternatifnya Neon (lebih baik untuk Postgres murni) atau D1 (lebih baik kalau ingin semua di
Cloudflare). Batas Free Supabase yang menentukan desain ada di `docs/DEPLOY.md` 3.1.

### Skema: sumber dan observasi

```sql
create table sources (
  id            text primary key,
  name          text not null,
  url           text not null,
  type          text not null check (type in ('html','json','manual','api')),
  license       text not null,
  cadence       text not null check (cadence in ('daily','weekly','monthly','manual')),
  adapter_path  text not null,
  enabled       boolean not null default true,
  created_at    timestamptz not null default now()
);

create table source_runs (
  id          bigint generated always as identity primary key,
  source_id   text not null references sources(id) on delete cascade,
  started_at  timestamptz not null,
  finished_at timestamptz,
  status      text not null check (status in ('running','ok','partial','failed')),
  items_found integer not null default 0,
  error       text
);
create index on source_runs (source_id, started_at desc);

create table raw_documents (
  id           bigint generated always as identity primary key,
  source_id    text not null references sources(id) on delete cascade,
  run_id       bigint references source_runs(id) on delete set null,
  url          text not null,
  fetched_at   timestamptz not null default now(),
  content_hash text not null unique,
  storage_key  text,
  size_bytes   integer not null
);

create table families (
  id             bigint generated always as identity primary key,
  canonical_name text not null,
  slug           text not null unique,
  first_seen     date,
  status         text not null default 'active'
                 check (status in ('active','defunct','rebranded')),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create table family_aliases (
  family_id bigint not null references families(id) on delete cascade,
  alias     text not null,
  source_id text not null references sources(id),
  primary key (alias, family_id)
);
```


### Skema: entitas dan kunci

```sql
create table decryptors (
  id           bigint generated always as identity primary key,
  family_id    bigint not null references families(id) on delete cascade,
  name         text not null,
  vendor       text not null,
  platforms    text[] not null default '{}',
  free         boolean not null default true,
  url          text not null,
  howto_url    text,
  version      text,
  released_at  date,
  source_id    text not null references sources(id),
  source_url   text not null,
  confidence   smallint not null default 50 check (confidence between 0 and 100),
  verified_at  timestamptz,
  verified_by  text,
  created_at   timestamptz not null default now(),
  unique (family_id, name, vendor)
);

create table key_records (
  id                  bigint generated always as identity primary key,
  family_id           bigint not null references families(id) on delete cascade,
  key_type            text not null check (key_type in
                        ('tool','universal-key','keyserver-leak','bruteforce','leaked-data')),
  label               text not null,
  description         text,
  storage_key         text,
  access_level        text not null default 'public'
                        check (access_level in ('public','restricted','le_only')),
  obtained_via        text not null check (obtained_via in
                        ('vendor','law_enforcement','leak','research','crowdsource')),
  provenance_url      text,
  advisory_ref        text,
  status              text not null default 'unverified'
                        check (status in ('unverified','verified','disputed','revoked')),
  verification_method text,
  verified_by         text,
  verified_at         timestamptz,
  confidence          smallint not null default 0 check (confidence between 0 and 100),
  notes               text,
  created_at          timestamptz not null default now()
);

create table key_attestations (
  id          bigint generated always as identity primary key,
  key_id      bigint not null references key_records(id) on delete cascade,
  type        text not null check (type in ('advisory','vendor_page','archive','hash')),
  url         text not null,
  digest      text,
  attested_at timestamptz not null default now()
);

create table audit_log (
  id         bigint generated always as identity primary key,
  actor      text not null,
  action     text not null,
  entity     text not null,
  entity_id  text not null,
  before     jsonb,
  after      jsonb,
  at         timestamptz not null default now()
);

create table signatures (
  id        bigint generated always as identity primary key,
  family_id bigint not null references families(id) on delete cascade,
  type      text not null check (type in ('extension','header','note_name','note_hash','marker')),
  value     text not null,
  unique (type, value)
);
```

### Row Level Security

Setiap tabel memakai `enable row level security` **tanpa policy**. Artinya `anon` key dan
`authenticated` key tidak bisa membaca apa pun. Hanya koneksi Postgres langsung dari pipeline
yang bisa.

```sql
alter table sources           enable row level security;
alter table source_runs       enable row level security;
alter table raw_documents     enable row level security;
alter table families          enable row level security;
alter table family_aliases    enable row level security;
alter table decryptors        enable row level security;
alter table key_records       enable row level security;
alter table key_attestations  enable row level security;
alter table audit_log         enable row level security;
alter table signatures        enable row level security;
```

Alasan tidak ada policy: situs publik tidak pernah memanggil basis data. Semua akses lewat
pipeline di server. Kalau `anon` key bocor, tidak ada yang bisa dibaca. Ini pertahanan
berlapis, bukan pengganti batas lain: `tests/architecture.test.ts` memastikan kode situs tidak
memuat kredensial apa pun.

### Invariant

Yang harus selalu benar, diperiksa constraint atau test:

1. `key_records.access_level = 'restricted'` tidak pernah muncul di `public/data/`.
2. `key_records.storage_key` tidak pernah muncul di `public/data/`.
3. `key_records` berstatus `verified` selalu punya minimal satu baris di `key_attestations`.
4. `decryptors` dengan `confidence >= 80` berasal dari minimal dua sumber berbeda.
5. `source_runs` tidak pernah berstatus `ok` dengan `items_found = 0`.

Nomor 5 yang paling penting. Cron yang berhasil dengan nol hasil adalah kegagalan yang
menyamar jadi keberhasilan.

### Migrasi

Dipakai `drizzle-kit generate` untuk menghasilkan SQL bertanggal, lalu `drizzle-kit push` untuk
menjalankan. Aturan:

- Migrasi ditulis sebagai file SQL, di-review seperti kode.
- Tidak ada perubahan skema langsung di dashboard. Semua lewat migrasi.
- Setiap migrasi harus bisa dijalankan pada basis data kosong, tanpa langkah manual.
- Port 5432 (session mode) untuk migrasi, 6543 untuk pipeline. Tertukar menghasilkan
  kegagalan acak yang sulit dilacak.

### Backup

Free tidak punya backup otomatis. Wajib `pg_dump` harian, plus `schema.sql` yang di-commit.
Prosedur pemulihan ada di `docs/OPERATIONS.md`.
