import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ransomwarelive } from '../../src/infrastructure/sources/ransomwarelive.ts';

const FIXTURE = 'data/fixtures/ransomwarelive/groups.json';

function parseFixture() {
  const result = ransomwarelive.parse({
    url: ransomwarelive.meta.url,
    body: readFileSync(FIXTURE, 'utf8'),
    contentType: 'application/json',
    contentHash: 'fixture',
  });
  assert.equal(result.ok, true, result.ok ? '' : result.reason);
  return result.items;
}

test('ransomwarelive: fixture menghasilkan ratusan grup', () => {
  const items = parseFixture();
  assert.ok(items.length > 100, `hanya ${items.length} grup`);
});

test('ransomwarelive: nama grup tidak kosong dan unik per nama', () => {
  const items = parseFixture();
  for (const g of items) assert.ok(g.name.length > 0);
  const names = items.map((g) => g.name.toLowerCase());
  const dupes = names.filter((n, i) => names.indexOf(n) !== i);
  assert.equal(dupes.length, 0, `duplikat: ${[...new Set(dupes)].slice(0, 5).join(', ')}`);
});

test('ransomwarelive: dipanggil dengan JSON rusak dilaporkan gagal', () => {
  const result = ransomwarelive.parse({
    url: ransomwarelive.meta.url,
    body: '{ bukan json',
    contentType: 'application/json',
    contentHash: 'broken',
  });
  assert.equal(result.ok, false);
});

test('ransomwarelive: bentuk selain array dilaporkan gagal', () => {
  const result = ransomwarelive.parse({
    url: ransomwarelive.meta.url,
    body: '{"data": []}',
    contentType: 'application/json',
    contentHash: 'object',
  });
  assert.equal(result.ok, false);
});
