import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, sep } from 'node:path';

const PUBLIC = 'public';

const BUZZWORDS = [
  'seamless',
  'cutting-edge',
  'cutting edge',
  'revolutionary',
  'game-changer',
  'game changer',
  'next-level',
  'next level',
  'ai-powered',
  'ai powered',
  'world-class',
  'world class',
  'industry-leading',
  'industry leading',
  'terdepan',
  'terbaik di kelasnya',
  'solusi terbaik',
  'revolusioner',
  'mutakhir',
  'sangat canggih',
  'mudah dan cepat',
];

const FAKE_DATA = ['john doe', 'jane doe', 'johndoe@example.com', 'lorem ipsum', 'acme corp'];

function htmlFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...htmlFiles(path));
    else if (entry.name.endsWith('.html')) out.push(path);
  }
  return out;
}

const files = htmlFiles(PUBLIC);
const pages = files.map((path) => ({ path, text: readFileSync(path, 'utf8') }));
const routes = JSON.parse(readFileSync(join('web', 'routes.json'), 'utf8'));

// Bahasa default dilayani dari akar, sisanya dari direktori berprefiks kode bahasa.
// "public" sendiri bukan bagian dari path halaman, jadi dibuang dulu.
function expectedLang(path) {
  const parts = path.split(sep).slice(1);
  const first = parts[0];
  if (first.endsWith('.html')) return routes.default;
  return routes.languages.includes(first) ? first : routes.default;
}

const pageFiles = files.filter((path) => path.endsWith(`index.html`));

test('ada halaman HTML untuk diperiksa', () => {
  assert.ok(pages.length >= 10, `hanya ${pages.length} halaman di ${PUBLIC}`);
});

test('setiap bahasa punya set halaman prosa yang lengkap', () => {
  const prose = readdirSync(join('web', 'pages'))
    .filter((f) => f !== '404.html' && f !== 'keluarga.html').length;

  for (const code of routes.languages) {
    // Halaman keluarga tidak digandakan per bahasa, jadi tidak dihitung di sini.
    const forLang = pageFiles.filter(
      (p) => expectedLang(p) === code && !/^dekripsi[\\/][^\\/]+[\\/]index\.html$/.test(p.slice(PUBLIC.length + 1)),
    );
    assert.equal(forLang.length, prose, `${code}: ${forLang.length} halaman, diharapkan ${prose}`);
  }
});

test('tidak ada em dash atau en dash di keluaran', () => {
  const offenders = pages.filter((p) => /[\u2013\u2014]/.test(p.text)).map((p) => p.path);
  assert.equal(offenders.length, 0, `dash panjang di: ${offenders.join(', ')}`);
});

test('tidak ada buzzword pemasaran', () => {
  const found = [];
  for (const page of pages) {
    const lower = page.text.toLowerCase();
    for (const word of BUZZWORDS) {
      if (lower.includes(word)) found.push(`${page.path}: "${word}"`);
    }
  }
  assert.equal(found.length, 0, found.join('\n'));
});

test('tidak ada data contoh palsu', () => {
  const found = [];
  for (const page of pages) {
    const lower = page.text.toLowerCase();
    for (const word of FAKE_DATA) {
      if (lower.includes(word)) found.push(`${page.path}: "${word}"`);
    }
  }
  assert.equal(found.length, 0, found.join('\n'));
});

test('setiap halaman punya lang, title, description, dan satu h1', () => {
  for (const page of pages) {
    const lang = expectedLang(page.path);
    assert.match(page.text, new RegExp(`<html lang="${lang}"`), `${page.path}: lang harus ${lang}`);
    assert.match(page.text, /<title>[^<]+<\/title>/, `${page.path}: title kosong`);
    assert.match(page.text, /<meta name="description" content="[^"]+"/, `${page.path}: description kosong`);
    const h1Count = (page.text.match(/<h1[\s>]/g) ?? []).length;
    assert.equal(h1Count, 1, `${page.path}: ${h1Count} h1`);
  }
});

test('setiap halaman prosa menyebut hreflang untuk semua bahasa', () => {
  const prosePages = pages.filter(
    (p) => !/^dekripsi[\\/][^\\/]+[\\/]index\.html$/.test(p.path.slice(PUBLIC.length + 1)),
  );

  for (const page of prosePages) {
    for (const code of routes.languages) {
      const re = new RegExp(`<link rel="alternate" hreflang="${code}" href="[^"]+"`);
      assert.match(page.text, re, `${page.path}: hreflang ${code} hilang`);
    }
    assert.match(page.text, /hreflang="x-default"/, `${page.path}: x-default hilang`);
  }
});

test('halaman netral tidak mengklaim hreflang yang tidak ada', () => {
  const neutral = pages.filter((p) => p.text.includes('data-lang-mode="neutral"'));
  assert.ok(neutral.length > 0, 'tidak ada halaman netral sama sekali');

  for (const page of neutral) {
    assert.doesNotMatch(page.text, /hreflang=/, `${page.path}: hreflang pada halaman netral`);
    assert.doesNotMatch(page.text, /\{\{t:/, `${page.path}: placeholder i18n tersisa`);
  }
});

test('tidak ada tautan internal berakhiran .html', () => {
  const offenders = [];
  for (const page of pages) {
    const hrefs = [...page.text.matchAll(/href="(\/[^\"]*)"/g)].map((m) => m[1]);
    for (const href of hrefs) {
      if (href.endsWith('.html')) offenders.push(`${page.path}: ${href}`);
    }
  }
  assert.equal(offenders.length, 0, offenders.join('\n'));
});

test('tidak ada placeholder i18n yang bocor ke keluaran', () => {
  const offenders = pages.filter((p) => /\{\{t:|MISSING/.test(p.text)).map((p) => p.path);
  assert.equal(offenders.length, 0, offenders.join(', '));
});

test('tidak ada atribut style inline (diblokir CSP)', () => {
  const offenders = pages.filter((p) => /\sstyle="/.test(p.text)).map((p) => p.path);
  assert.equal(offenders.length, 0, offenders.join(', '));
});
test('footer menerjemahkan label, bukan hanya isi halaman', () => {
  const en = pages.filter((p) => expectedLang(p.path) === 'en');
  assert.ok(en.length > 0, 'tidak ada halaman Inggris');

  const offenders = en.filter((p) => /Dikelola oleh/.test(p.text)).map((p) => p.path);
  assert.equal(offenders.length, 0, `label Indonesia bocor ke halaman Inggris: ${offenders.join(', ')}`);
});

test('tidak ada teks Indonesia yang tertinggal di halaman Inggris', () => {
  const markers = ['Dikelola oleh', 'Lompat ke isi', 'Data dekriptor dirujuk'];
  const offenders = [];
  for (const page of pages.filter((p) => expectedLang(p.path) === 'en')) {
    for (const marker of markers) {
      if (page.text.includes(marker)) offenders.push(`${page.path}: "${marker}"`);
    }
  }
  assert.equal(offenders.length, 0, offenders.join('\n'));
});


test('footer mencantumkan Anon Cyber Team', () => {
  for (const page of pages) {
    assert.match(
      page.text,
      /(Dikelola oleh|Managed by) Anon Cyber Team/,
      `${page.path}: footer tidak menyebut ACT`,
    );
  }
});
