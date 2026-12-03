import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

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

test('ada halaman HTML untuk diperiksa', () => {
  assert.ok(pages.length >= 10, `hanya ${pages.length} halaman di ${PUBLIC}`);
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
    assert.match(page.text, /<html lang="id"/, `${page.path}: lang tidak ada`);
    assert.match(page.text, /<title>[^<]+<\/title>/, `${page.path}: title kosong`);
    assert.match(page.text, /<meta name="description" content="[^"]+"/, `${page.path}: description kosong`);
    const h1Count = (page.text.match(/<h1[\s>]/g) ?? []).length;
    assert.equal(h1Count, 1, `${page.path}: ${h1Count} h1`);
  }
});

test('tidak ada atribut style inline (diblokir CSP)', () => {
  const offenders = pages.filter((p) => /\sstyle="/.test(p.text)).map((p) => p.path);
  assert.equal(offenders.length, 0, offenders.join(', '));
});

test('footer mencantumkan Anon Cyber Team', () => {
  for (const page of pages) {
    assert.match(page.text, /Dikelola oleh Anon Cyber Team/, `${page.path}: footer tidak menyebut ACT`);
  }
});
