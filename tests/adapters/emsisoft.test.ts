import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { emsisoft } from '../../src/infrastructure/sources/emsisoft.ts';

const FIXTURE = 'data/fixtures/emsisoft/tools.html';

function parseFixture() {
  const result = emsisoft.parse({
    url: emsisoft.meta.url,
    body: readFileSync(FIXTURE, 'utf8'),
    contentType: 'text/html',
    contentHash: 'fixture',
  });
  assert.equal(result.ok, true, result.ok ? '' : result.reason);
  return result.items;
}

test('emsisoft: fixture menghasilkan lebih dari 50 alat', () => {
  const items = parseFixture();
  assert.ok(items.length >= 50, `hanya ${items.length} entri`);
  assert.ok(items.length <= 150, `${items.length} entri, periksa duplikasi`);
});

test('emsisoft: akhiran "decryptor" dibuang dari nama keluarga', () => {
  const offenders = parseFixture().filter((i) => /decryptor$/i.test(i.family));
  assert.equal(offenders.length, 0, offenders.slice(0, 3).map((i) => i.family).join(', '));
});

test('emsisoft: tanggal rilis dan versi terbaca dalam format ISO', () => {
  const withDate = parseFixture().filter((i) => i.releasedAt !== null);
  assert.ok(withDate.length > 40, `hanya ${withDate.length} entri punya tanggal`);
  for (const item of withDate) {
    assert.match(item.releasedAt, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(Number(item.releasedAt.slice(0, 4)) >= 2010, `tanggal mencurigakan: ${item.releasedAt}`);
  }
  const withVersion = parseFixture().filter((i) => i.version !== null);
  assert.ok(withVersion.length > 40, `hanya ${withVersion.length} entri punya versi`);
});

test('emsisoft: setiap entri punya tautan halaman yang valid', () => {
  for (const item of parseFixture()) {
    assert.match(item.url, /^https:\/\/www\.emsisoft\.com\//);
  }
});

test('emsisoft: markup rusak dilaporkan gagal', () => {
  const result = emsisoft.parse({
    url: emsisoft.meta.url,
    body: '<html><body><p>kosong</p></body></html>',
    contentType: 'text/html',
    contentHash: 'broken',
  });
  assert.equal(result.ok, false);
});
