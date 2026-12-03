import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(path));
    else if (/\.(ts|js|mjs)$/.test(entry.name)) out.push(path);
  }
  return out;
}

const importsOf = (path) => {
  const text = readFileSync(path, 'utf8');
  return [...text.matchAll(/from\s+['"]([^'"]+)['"]/g)].map((m) => m[1]);
};

test('domain tidak mengimpor infrastructure atau application', () => {
  const offenders = [];
  for (const path of walk('src/domain')) {
    for (const spec of importsOf(path)) {
      if (spec.includes('infrastructure') || spec.includes('application')) {
        offenders.push(`${path} -> ${spec}`);
      }
    }
  }
  assert.equal(offenders.length, 0, offenders.join('\n'));
});

test('domain tidak mengimpor paket I/O (cheerio, postgres, drizzle)', () => {
  const forbidden = ['cheerio', 'postgres', 'drizzle-orm', 'node:fs', 'node:http'];
  const offenders = [];
  for (const path of walk('src/domain')) {
    for (const spec of importsOf(path)) {
      if (forbidden.some((f) => spec === f || spec.startsWith(`${f}/`))) {
        offenders.push(`${path} -> ${spec}`);
      }
    }
  }
  assert.equal(offenders.length, 0, offenders.join('\n'));
});

test('infrastructure tidak mengimpor cli', () => {
  const offenders = [];
  for (const path of walk('src/infrastructure')) {
    for (const spec of importsOf(path)) {
      if (spec.includes('/cli') || spec.includes('cli/')) offenders.push(`${path} -> ${spec}`);
    }
  }
  assert.equal(offenders.length, 0, offenders.join('\n'));
});

test('kode situs publik tidak menyebut kredensial basis data', () => {
  const forbidden = ['DATABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'postgres://', 'SERVICE_ROLE'];
  const offenders = [];
  for (const path of [...walk('web'), ...walk('public')]) {
    const text = readFileSync(path, 'utf8');
    for (const word of forbidden) {
      if (text.includes(word)) offenders.push(`${path}: ${word}`);
    }
  }
  assert.equal(offenders.length, 0, offenders.join('\n'));
});

test('komentar kode tidak memakai banner dekoratif', () => {
  const offenders = [];
  for (const path of walk('src')) {
    const text = readFileSync(path, 'utf8');
    if (/\/\/\s*[=\-]{6,}/.test(text) || /\/\*[\s\S]{0,80}[=\-]{6,}/.test(text)) {
      offenders.push(path);
    }
  }
  assert.equal(offenders.length, 0, offenders.join('\n'));
});
