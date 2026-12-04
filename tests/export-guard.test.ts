import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const DATA = 'public/data';

test('tidak ada catatan kunci restricted di data publik', () => {
  const offenders = [];
  for (const file of readdirSync(DATA)) {
    const text = readFileSync(join(DATA, file), 'utf8');
    if (/"access_level"\s*:\s*"(restricted|le_only)"/.test(text)) offenders.push(file);
  }
  assert.equal(offenders.length, 0, `kebocoran level akses di: ${offenders.join(', ')}`);
});

test('tidak ada storage_key di data publik', () => {
  const offenders = [];
  for (const file of readdirSync(DATA)) {
    const text = readFileSync(join(DATA, file), 'utf8');
    if (text.includes('storage_key')) offenders.push(file);
  }
  assert.equal(offenders.length, 0, offenders.join(', '));
});

test('daftar dekriptor hanya memuat field yang diizinkan', () => {
  const doc = JSON.parse(readFileSync(join(DATA, 'decryptors.json'), 'utf8'));
  const allowed = new Set([
    'id', 'family', 'familyKey', 'familySlug', 'aliases', 'extensions', 'tool', 'vendor',
    'url', 'howtoUrl', 'downloadUrl', 'linkKind', 'summary', 'version', 'releasedAt',
    'status', 'sources', 'sourceCount', 'confidence', 'verifiedAt',
  ]);

  for (const item of doc.items ?? []) {
    for (const key of Object.keys(item)) {
      assert.ok(allowed.has(key), `field tidak diizinkan: ${key} pada ${item.id}`);
    }
  }
});

test('setiap entri punya sumber dan tanggal verifikasi', () => {
  const doc = JSON.parse(readFileSync(join(DATA, 'decryptors.json'), 'utf8'));
  assert.ok((doc.items ?? []).length > 100, 'data terlalu sedikit');
  for (const item of doc.items) {
    assert.ok(item.sources.length > 0, `${item.id}: sources kosong`);
    assert.match(item.verifiedAt, /^\d{4}-\d{2}-\d{2}$/, `${item.id}: verifiedAt tidak valid`);
  }
});

test('tidak ada URL http biasa di data publik', () => {
  const doc = JSON.parse(readFileSync(join(DATA, 'decryptors.json'), 'utf8'));
  const offenders = (doc.items ?? []).filter((i) =>
    [i.url, i.howtoUrl, i.downloadUrl].some((u) => typeof u === 'string' && u.startsWith('http://')),
  );
  assert.equal(offenders.length, 0, offenders.slice(0, 3).map((i) => i.id).join(', '));
});


test('setiap tanda pengenal menunjuk keluarga yang ada di dataset', () => {
  const families = JSON.parse(readFileSync(join(DATA, 'families.json'), 'utf8')).items ?? [];
  const signatures = JSON.parse(readFileSync(join(DATA, 'signatures.json'), 'utf8')).items ?? [];
  const keys = new Set(families.map((f) => f.id));

  assert.ok(signatures.length > 0, 'tidak ada tanda pengenal sama sekali');
  const orphans = signatures.filter((s) => !keys.has(s.familyId));
  assert.equal(orphans.length, 0, `tanda pengenal yatim: ${orphans.map((s) => s.familyId).join(', ')}`);
});

test('setiap keluarga yang punya alat muncul di families.json', () => {
  const decryptors = JSON.parse(readFileSync(join(DATA, 'decryptors.json'), 'utf8')).items ?? [];
  const families = JSON.parse(readFileSync(join(DATA, 'families.json'), 'utf8')).items ?? [];
  const keys = new Set(families.map((f) => f.id));

  const missing = [...new Set(decryptors.map((d) => d.familyKey))].filter((k) => !keys.has(k));
  assert.equal(missing.length, 0, `keluarga hilang: ${missing.slice(0, 5).join(', ')}`);
});
