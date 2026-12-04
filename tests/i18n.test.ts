import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, sep } from 'node:path';

const ROUTES = JSON.parse(readFileSync(join('web', 'routes.json'), 'utf8'));

function flatten(object, prefix = '', out = new Map()) {
  for (const [key, value] of Object.entries(object)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object') flatten(value, path, out);
    else out.set(path, String(value));
  }
  return out;
}

const catalogs = Object.fromEntries(
  ROUTES.languages.map((code) => [
    code,
    JSON.parse(readFileSync(join('web', 'i18n', `${code}.json`), 'utf8')),
  ]),
);

const keys = Object.fromEntries(
  Object.entries(catalogs).map(([code, cat]) => [code, flatten(cat.t)]),
);

test('setiap bahasa mendeklarasikan dir dan label', () => {
  for (const [code, cat] of Object.entries(catalogs)) {
    assert.ok(['ltr', 'rtl'].includes(cat.dir), `${code}: dir tidak valid (${cat.dir})`);
    assert.ok(cat.label && cat.label.length > 1, `${code}: label kosong`);
  }
});

test('semua bahasa punya kunci terjemahan yang sama persis', () => {
  const [base, ...rest] = ROUTES.languages;
  const baseKeys = [...keys[base].keys()].sort();

  for (const code of rest) {
    const otherKeys = [...keys[code].keys()].sort();
    const missing = baseKeys.filter((k) => !otherKeys.includes(k));
    const extra = otherKeys.filter((k) => !baseKeys.includes(k));
    assert.equal(missing.length, 0, `${code} kehilangan: ${missing.slice(0, 8).join(', ')}`);
    assert.equal(extra.length, 0, `${code} kelebihan: ${extra.slice(0, 8).join(', ')}`);
  }
});

test('tidak ada string kosong di katalog mana pun', () => {
  for (const [code, map] of Object.entries(keys)) {
    const empty = [...map.entries()].filter(([, v]) => v.trim().length === 0).map(([k]) => k);
    assert.equal(empty.length, 0, `${code} kosong: ${empty.join(', ')}`);
  }
});

test('semua bahasa punya slug untuk setiap halaman', () => {
  const [base, ...rest] = ROUTES.languages;
  const baseSlugs = Object.keys(catalogs[base].paths).sort();

  for (const code of rest) {
    const otherSlugs = Object.keys(catalogs[code].paths).sort();
    assert.deepEqual(otherSlugs, baseSlugs, `${code}: slug halaman tidak cocok`);
  }

  // Slug tidak boleh bentrok antar halaman, karena akan menimpa berkas keluaran.
  for (const code of ROUTES.languages) {
    const values = Object.values(catalogs[code].paths);
    assert.equal(
      new Set(values).size,
      values.length,
      `${code}: ada slug duplikat (${values.join(', ')})`,
    );
  }
});

test('tidak ada kode bahasa yang jelas salah', () => {
  // Tiga kode dari daftar referensi sering salah tulis dan akan merusak atribut lang.
  const WRONG = { tu: 'tr', cro: 'hr', zht_Hant: 'zh-Hant' };
  for (const code of ROUTES.languages) {
    assert.ok(!(code in WRONG), `kode "${code}" seharusnya "${WRONG[code]}"`);
    assert.match(code, /^[a-z]{2}(-[A-Za-z]{4})?$/, `kode tidak valid: ${code}`);
  }
});

test('setiap halaman template punya terjemahan untuk semua bahasa', () => {
  const templates = readdirSync(join('web', 'pages')).filter((f) => f.endsWith('.html'));

  for (const file of templates) {
    const text = readFileSync(join('web', 'pages', file), 'utf8');
    const used = new Set([...text.matchAll(/\{\{t:([\w.]+)\}\}/g)].map((m) => m[1]));

    for (const code of ROUTES.languages) {
      const missing = [...used].filter((k) => !keys[code].has(k));
      assert.equal(missing.length, 0, `${file} / ${code}: ${missing.join(', ')}`);
    }
  }
});
