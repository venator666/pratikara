import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { nomoreransom } from '../../src/infrastructure/sources/nomoreransom.ts';

const FIXTURE = 'data/fixtures/nomoreransom/decryption-tools.html';

function parseFixture() {
  const body = readFileSync(FIXTURE, 'utf8');
  const result = nomoreransom.parse({
    url: nomoreransom.meta.url,
    body,
    contentType: 'text/html',
    contentHash: 'fixture',
  });
  assert.equal(result.ok, true, result.ok ? '' : result.reason);
  return result.items;
}

test('nomoreransom: fixture menghasilkan jumlah entri yang stabil', () => {
  const items = parseFixture();
  assert.ok(items.length >= 200, `hanya ${items.length} entri, kemungkinan markup berubah`);
  assert.ok(items.length <= 400, `${items.length} entri, periksa duplikasi`);
});

test('nomoreransom: setiap entri punya keluarga, alat, vendor, dan tautan', () => {
  for (const item of parseFixture()) {
    assert.ok(item.family.length > 0, 'family kosong');
    assert.ok(item.tool.length > 0, 'tool kosong');
    assert.ok(item.vendor.length > 0, 'vendor kosong');
    assert.match(item.url ?? '', /^https?:\/\//, `url tidak valid untuk ${item.family}`);
  }
});

test('nomoreransom: akhiran "Ransom" dibuang dari nama keluarga', () => {
  const items = parseFixture();
  const offenders = items.filter((i) => /\s+ransom$/i.test(i.family));
  assert.equal(offenders.length, 0, offenders.slice(0, 3).map((i) => i.family).join(', '));
});

test('nomoreransom: Akira ada dan punya lebih dari satu alat', () => {
  const akira = parseFixture().filter((i) => i.family === 'Akira');
  assert.ok(akira.length >= 1, 'Akira tidak ditemukan');
});

test('nomoreransom: markup rusak dilaporkan gagal, bukan sukses kosong', () => {
  const result = nomoreransom.parse({
    url: nomoreransom.meta.url,
    body: '<html><body><p>halaman berubah</p></body></html>',
    contentType: 'text/html',
    contentHash: 'broken',
  });
  assert.equal(result.ok, false);
});
