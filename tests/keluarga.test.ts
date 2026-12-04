import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const PUBLIC = 'public';
const ROUTES = JSON.parse(readFileSync(join('web', 'routes.json'), 'utf8'));
const DECRYPTORS = JSON.parse(readFileSync(join(PUBLIC, 'data', 'decryptors.json'), 'utf8')).items;
const FAMILIES = JSON.parse(readFileSync(join(PUBLIC, 'data', 'families.json'), 'utf8')).items;
const DEFAULT = ROUTES.default;

// Diturunkan dari sitemap itu sendiri, supaya test tidak bergantung pada SITE_URL saat build.
const SITE = (readFileSync(join(PUBLIC, 'sitemap.xml'), 'utf8').match(/<loc>(https?:\/\/[^/]+)/) ??
  [])[1] ?? '';

const familyDir = join(PUBLIC, ROUTES.languages.includes(DEFAULT) ? 'dekripsi' : 'decryptors');

function familyPage(slug) {
  return join(familyDir, slug, 'index.html');
}

const slugs = FAMILIES.map((f) => f.slug);

test('setiap keluarga punya satu halaman, bukan satu per bahasa', () => {
  const missing = slugs.filter((slug) => !existsSync(familyPage(slug)));
  assert.equal(missing.length, 0, `tidak ada halaman: ${missing.slice(0, 5).join(', ')}`);

  for (const code of ROUTES.languages) {
    if (code === DEFAULT) continue;
    const duplicated = existsSync(join(PUBLIC, code))
      ? readdirSync(join(PUBLIC, code)).includes('dekripsi')
      : false;
    assert.equal(duplicated, false, `halaman keluarga digandakan di /${code}/`);
  }
});

test('slug keluarga unik dan aman dipakai sebagai URL', () => {
  assert.equal(new Set(slugs).size, slugs.length, 'ada slug keluarga duplikat');

  const unsafe = slugs.filter((slug) => !/^[a-z0-9][a-z0-9-]*$/.test(slug));
  assert.equal(unsafe.length, 0, `slug tidak aman: ${unsafe.slice(0, 5).join(', ')}`);
});

test('slug keluarga tidak bentrok dengan slug halaman', () => {
  const pageSlugs = new Set(
    readdirSync(join(PUBLIC))
      .filter((name) => existsSync(join(PUBLIC, name, 'index.html')))
      .map((name) => name),
  );
  const clash = slugs.filter((slug) => pageSlugs.has(slug));
  assert.equal(clash.length, 0, `bentrok: ${clash.join(', ')}`);
});

test('setiap halaman keluarga punya judul, deskripsi, satu h1, dan tombol aksi', () => {
  for (const slug of slugs) {
    const html = readFileSync(familyPage(slug), 'utf8');
    assert.match(html, /<title>[^<]+<\/title>/, `${slug}: title kosong`);
    assert.match(html, /<meta name="description" content="[^"]+"/, `${slug}: description kosong`);
    assert.equal((html.match(/<h1[\s>]/g) ?? []).length, 1, `${slug}: h1 tidak tepat satu`);
    assert.match(html, /class="tool-actions"/, `${slug}: tidak ada tombol aksi`);
  }
});

test('label tombol mengikuti kenyataan tautan', () => {
  const bySlug = new Map();
  for (const item of DECRYPTORS) {
    const list = bySlug.get(item.familySlug) ?? [];
    list.push(item);
    bySlug.set(item.familySlug, list);
  }

  const FILE = /\.(exe|zip|msi|dmg|pkg|7z)$/i;
  for (const [slug, items] of bySlug) {
    const html = readFileSync(familyPage(slug), 'utf8');
    const cards = html.split('class="tool-card"').slice(1);

    assert.equal(cards.length, items.length, `${slug}: jumlah kartu tidak cocok dengan data`);

    // Kartu diurutkan build, jadi dicocokkan lewat isinya, bukan urutan data mentah.
    for (const item of items) {
      const card = cards.find(
        (c) => c.includes(item.tool) && c.includes(item.vendor),
      );
      assert.ok(card, `${slug}/${item.vendor}: kartu untuk "${item.tool}" tidak ditemukan`);

      const firstHref = (card.match(/href="([^"]+)"/) ?? [])[1] ?? '';
      const isFile = FILE.test(firstHref) || item.linkKind === 'file';
      const label = isFile ? 'Unduh alat' : 'Buka halaman vendor';
      assert.ok(card.includes(label), `${slug}/${item.vendor}: label "${label}" tidak ada`);
    }
  }
});

test('tidak ada tombol kedua yang labelnya kembar', () => {
  for (const slug of slugs) {
    const html = readFileSync(familyPage(slug), 'utf8');
    for (const card of html.split('class="tool-card"').slice(1)) {
      const idLabels = [...card.matchAll(/<span class="l-id">([^<]+)<\/span>/g)].map((m) => m[1]);
      const counts = idLabels.reduce((acc, label) => ({ ...acc, [label]: (acc[label] ?? 0) + 1 }), {});
      const doubled = Object.entries(counts).filter(([, n]) => n > 1).map(([label]) => label);
      // "Unduh alat" boleh muncul dua kali kalau memang dua berkas berbeda.
      const suspicious = doubled.filter((label) => label !== 'Unduh alat');
      assert.equal(suspicious.length, 0, `${slug}: label kembar ${suspicious.join(', ')}`);
    }
  }
});

test('tautan eksternal memakai rel yang aman', () => {
  for (const slug of slugs) {
    const html = readFileSync(familyPage(slug), 'utf8');
    const external = [...html.matchAll(/<a\b[^>]*href="https?:\/\/[^>]*>/g)].map((m) => m[0]);
    const unsafe = external.filter((tag) => !/rel="[^"]*noopener/.test(tag));
    assert.equal(unsafe.length, 0, `${slug}: ${unsafe.length} tautan tanpa noopener`);
  }
});

test('halaman keluarga menandai dirinya netral dan memuat kedua label', () => {
  for (const slug of slugs) {
    const html = readFileSync(familyPage(slug), 'utf8');
    assert.match(html, /data-lang-mode="neutral"/, `${slug}: tidak ditandai netral`);
    const idCount = (html.match(/class="l-id"/g) ?? []).length;
    const enCount = (html.match(/class="l-en"/g) ?? []).length;
    assert.equal(idCount, enCount, `${slug}: jumlah label id ${idCount} != en ${enCount}`);
    assert.ok(idCount > 0, `${slug}: tidak ada label dua bahasa`);
  }
});

test('status entri bervariasi, bukan seragam', () => {
  const doc = JSON.parse(readFileSync(join(PUBLIC, 'data', 'decryptors.json'), 'utf8'));
  const counts = (doc.items ?? []).reduce((acc, item) => {
    acc[item.status] = (acc[item.status] ?? 0) + 1;
    return acc;
  }, {});

  // Bug lama: statusFor memeriksa vendor !== 'unknown', dan karena semua vendor dikenal,
  // 233 entri menjadi 'available'. Filter status di UI jadi tidak menyaring apa pun.
  assert.ok(
    Object.keys(counts).length > 1,
    `status seragam (${JSON.stringify(counts)}) — filter di UI tidak akan berfungsi`,
  );

  for (const status of ['available', 'partial']) {
    assert.ok(counts[status] > 0, `tidak ada entri berstatus ${status}`);
  }
});

test('status tersedia hanya untuk tautan berkas langsung', () => {
  const doc = JSON.parse(readFileSync(join(PUBLIC, 'data', 'decryptors.json'), 'utf8'));
  const FILE = /\.(exe|zip|msi|dmg|pkg|7z)$/i;

  for (const item of doc.items ?? []) {
    const hasFile = FILE.test(item.url ?? '') || FILE.test(item.downloadUrl ?? '');
    if (item.status === 'available') {
      assert.ok(hasFile, `${item.id}: status available tapi tidak ada tautan berkas`);
    }
    if (item.status === 'partial') {
      assert.ok(!hasFile, `${item.id}: status partial tapi ada tautan berkas`);
    }
  }
});

test('linkKind cocok dengan status', () => {
  const doc = JSON.parse(readFileSync(join(PUBLIC, 'data', 'decryptors.json'), 'utf8'));

  for (const item of doc.items ?? []) {
    if (item.linkKind === 'file') {
      assert.equal(item.status, 'available', `${item.id}: linkKind file tapi status ${item.status}`);
    }
  }
});

test('tautan keluarga di tabel mengarah ke alamat yang benar-benar ada', () => {
  // Tabel dibangun JS, jadi HTML mentah tidak memuat tautannya. Yang diuji di sini:
  // setiap halaman keluarga yang ada harus bisa dicapai dari /dekripsi/<slug>/.
  // Alamat /en/decryptors/<slug>/ tidak pernah dibuat, jadi tidak boleh dirujuk.
  const source = readFileSync(join('web', 'assets', 'js', 'dekripsi.js'), 'utf8');

  const hrefs = [...source.matchAll(/href:\s*`([^`]+)`/g)].map((m) => m[1]);
  assert.ok(hrefs.length > 0, 'tidak ada tautan keluarga di dekripsi.js');

  for (const href of hrefs) {
    assert.ok(
      href.startsWith('/dekripsi/'),
      `tautan keluarga harus memakai /dekripsi/, bukan "${href}"`,
    );
    assert.doesNotMatch(href, /\/en\//, `tautan keluarga tidak boleh memakai /en/: "${href}"`);
  }

  // Bukti konkret: satu contoh diurai lalu dicek ke disk.
  const sample = hrefs[0].replace('${d.familySlug}', '777');
  assert.ok(existsSync(join(PUBLIC, sample, 'index.html')), `${sample} tidak ada di disk`);
});

test('halaman keluarga tidak bisa diakses lewat prefiks bahasa lain', () => {
  // Kalau ini pernah dibuat, tabel bahasa Inggris akan menautkannya. Sekarang tidak.
  for (const code of ROUTES.languages) {
    if (code === DEFAULT) continue;
    const dir = join(PUBLIC, code, 'decryptors', '777');
    assert.equal(existsSync(dir), false, `/${code}/decryptors/777/ seharusnya tidak ada`);
  }
});

test('sitemap memuat halaman keluarga', () => {
  const sitemap = readFileSync(join(PUBLIC, 'sitemap.xml'), 'utf8');
  const missing = slugs.filter((slug) => !sitemap.includes(`/dekripsi/${slug}/`));
  assert.equal(missing.length, 0, `tidak di sitemap: ${missing.slice(0, 5).join(', ')}`);
});

test('sitemap tidak mengklaim bahasa kedua untuk halaman keluarga', () => {
  const blocks = readFileSync(join(PUBLIC, 'sitemap.xml'), 'utf8').split('<url>').slice(1);
  const isFamily = (b) => /<loc>[^<]*\/dekripsi\/[a-z0-9-]+\/<\/loc>/.test(b);

  const families = blocks.filter(isFamily);
  assert.equal(families.length, slugs.length, 'jumlah blok keluarga tidak cocok');

  for (const block of families) {
    assert.doesNotMatch(block, /hreflang=/, 'blok keluarga tidak boleh punya hreflang');
  }

  // Setiap halaman prosa justru wajib punya pasangan bahasa lengkap.
  for (const block of blocks.filter((b) => !isFamily(b))) {
    const loc = (block.match(/<loc>([^<]+)<\/loc>/) ?? [])[1] ?? '';
    if (loc.endsWith('/404.html')) continue;
    assert.match(block, /hreflang="x-default"/, `${loc}: x-default hilang`);
    for (const code of ROUTES.languages) {
      assert.match(block, new RegExp(`hreflang="${code}"`), `${loc}: hreflang ${code} hilang`);
    }
  }
});

test('setiap <loc> di sitemap punya berkas nyata', () => {
  const xml = readFileSync(join(PUBLIC, 'sitemap.xml'), 'utf8');
  const origin = (xml.match(/<loc>(https?:\/\/[^/]+)/) ?? [])[1] ?? '';

  const missing = [];
  for (const match of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
    const path = match[1].slice(origin.length);
    const file = path.endsWith('/') ? join(PUBLIC, path, 'index.html') : join(PUBLIC, path);
    if (!existsSync(file)) missing.push(path);
  }
  assert.equal(missing.length, 0, `loc tanpa berkas: ${missing.slice(0, 5).join(', ')}`);
});

test('setiap hreflang menunjuk URL yang ada di sitemap', () => {
  const xml = readFileSync(join(PUBLIC, 'sitemap.xml'), 'utf8');
  const blocks = xml.split('<url>').slice(1);
  const locs = new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]));

  // Gejala bug lama: pageUrl() menerima slug tak dikenal lalu mengembalikan "/", sehingga
  // 202 halaman keluarga mengklaim beranda sebagai versi Inggrisnya.
  const dangling = [];
  for (const block of blocks) {
    const targets = [...block.matchAll(/hreflang="[^"]+" href="([^"]+)"/g)].map((m) => m[1]);
    for (const target of targets) {
      if (!locs.has(target)) dangling.push(target);
    }
  }

  assert.equal(
    dangling.length,
    0,
    `hreflang menunjuk ${dangling.length} URL di luar sitemap: ${[...new Set(dangling)].slice(0, 3).join(', ')}`,
  );
});

test('hreflang halaman prosa menunjuk pasangannya, bukan beranda', () => {
  const blocks = readFileSync(join(PUBLIC, 'sitemap.xml'), 'utf8').split('<url>').slice(1);
  const homed = new Set([`${SITE}/`, `${SITE}/en/`]);

  for (const block of blocks) {
    const loc = (block.match(/<loc>([^<]+)<\/loc>/) ?? [])[1] ?? '';
    if (homed.has(loc)) continue;

    for (const match of block.matchAll(/hreflang="(id|en)" href="([^"]+)"/g)) {
      assert.ok(
        !homed.has(match[2]),
        `${loc}: hreflang ${match[1]} menunjuk beranda`,
      );
    }
  }
});


test('tautan internal halaman netral ditandai agar ikut pilihan bahasa', () => {
  const pageKeys = ['identifikasi', 'pencegahan', 'qna', 'lapor', 'tentang', 'disclaimer', 'dekripsi'];

  for (const slug of slugs) {
    const html = readFileSync(familyPage(slug), 'utf8');
    const anchors = [...html.matchAll(/<a\b[^>]*>/g)].map((m) => m[0]);

    const offenders = anchors.filter((tag) => {
      const href = (tag.match(/href="([^"]*)"/) ?? [])[1] ?? '';
      const seg = href.split('/')[1];
      return pageKeys.includes(seg) && !tag.includes('data-route');
    });

    assert.equal(
      offenders.length,
      0,
      `${slug}: ${offenders.length} tautan tanpa data-route, tidak akan ikut bahasa`,
    );
  }
});

test('tidak ada href protocol-relative untuk beranda', () => {
  for (const slug of slugs.slice(0, 30)) {
    const html = readFileSync(familyPage(slug), 'utf8');
    assert.doesNotMatch(html, /href="\/\/"/, `${slug}: href="//" adalah URL protocol-relative`);
  }

  // Halaman prosa juga tidak boleh punya masalah yang sama.
  for (const path of ['public/index.html', 'public/en/index.html']) {
    const html = readFileSync(path, 'utf8');
    assert.doesNotMatch(html, /href="\/\/"/, `${path}: href="//"`);
  }
});

test('halaman netral menyediakan peta rute bahasa lain', () => {
  for (const slug of slugs.slice(0, 20)) {
    const html = readFileSync(familyPage(slug), 'utf8');
    assert.match(html, /id="lang-routes"/, `${slug}: tidak ada peta rute`);
    const map = JSON.parse(
      html.match(/<script type="application\/json" id="lang-routes">([\s\S]*?)<\/script>/)[1],
    );
    for (const code of ROUTES.languages) {
      if (code === DEFAULT) continue;
      assert.ok(map[code], `${slug}: tidak ada rute untuk ${code}`);
      assert.ok(
        map[code].identifikasi?.startsWith(`/${code}/`),
        `${slug}: rute ${code} tidak berprefiks bahasa`,
      );
    }
  }
});
