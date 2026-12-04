import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dedupeAndRank } from '../domain/rules/dedupe.ts';
import { normalizeCandidateUrls } from '../domain/rules/normalize-url.ts';
import type { Candidate } from '../domain/entities/candidate.ts';
import type { ParseResult, RawDoc, SourceAdapter } from '../domain/ports/source-adapter.ts';
import { emsisoft } from '../infrastructure/sources/emsisoft.ts';
import { nomoreransom } from '../infrastructure/sources/nomoreransom.ts';

type Harness = { adapter: SourceAdapter<Candidate>; fixture: string };

const HARNESSES: Harness[] = [
  { adapter: nomoreransom as SourceAdapter<Candidate>, fixture: 'data/fixtures/nomoreransom/decryption-tools.html' },
  { adapter: emsisoft as SourceAdapter<Candidate>, fixture: 'data/fixtures/emsisoft/tools.html' },
];

const OUT_DIR = 'data/seed';
const verifiedAt = new Date().toISOString().slice(0, 10);

mkdirSync(OUT_DIR, { recursive: true });

const all: Candidate[] = [];
const report: { id: string; count: number; status: string }[] = [];

for (const { adapter, fixture } of HARNESSES) {
  const body = readFileSync(fixture, 'utf8');
  const doc: RawDoc = {
    url: adapter.meta.url,
    body,
    contentType: 'text/html',
    contentHash: createHash('sha256').update(body).digest('hex'),
  };

  const result = adapter.parse(doc) as ParseResult<Candidate>;

  if (!result.ok) {
    report.push({ id: adapter.id, count: 0, status: `gagal: ${result.reason}` });
    console.error(`gagal ${adapter.id}: ${result.reason}`);
    continue;
  }

  all.push(...result.items.map(normalizeCandidateUrls));
  report.push({ id: adapter.id, count: result.items.length, status: 'ok' });
}

const records = dedupeAndRank(all, verifiedAt);

// Ringkasan dipakai halaman keluarga. Ambil yang paling deskriptif dari entri mana pun,
// karena satu keluarga bisa punya beberapa alat dengan teks berbeda.
const summaryByFamily = new Map<string, string>();
for (const record of records) {
  if (record.summary && !summaryByFamily.has(record.familySlug)) {
    summaryByFamily.set(record.familySlug, record.summary);
  }
}

const familyMap = new Map<
  string,
  { id: string; name: string; slug: string; toolCount: number; summary: string | null }
>();
for (const record of records) {
  const existing = familyMap.get(record.familyKey);
  if (existing) {
    existing.toolCount += 1;
    continue;
  }
  familyMap.set(record.familyKey, {
    id: record.familyKey,
    name: record.family,
    slug: record.familySlug,
    toolCount: 1,
    summary: summaryByFamily.get(record.familySlug) ?? null,
  });
}

const families = [...familyMap.values()].sort((a, b) => a.name.localeCompare(b.name, 'id'));

const familiesById = new Map<string, string[]>();
for (const record of records) {
  const list = familiesById.get(record.familyKey) ?? [];
  list.push(record.vendor);
  familiesById.set(record.familyKey, list);
}

const decryptors = {
  updated: verifiedAt,
  schemaVersion: 1,
  items: records,
};

const familiesDoc = {
  updated: verifiedAt,
  schemaVersion: 1,
  items: families,
};

writeFileSync(`${OUT_DIR}/decryptors.json`, `${JSON.stringify(decryptors, null, 2)}\n`);
writeFileSync(`${OUT_DIR}/families.json`, `${JSON.stringify(familiesDoc, null, 2)}\n`);

function slug(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const SIGNATURE_SEED = [
  { family: 'Akira', type: 'extension', value: '.akira' },
  { family: 'Akira', type: 'note_name', value: 'akira_readme.txt' },
  { family: 'Chaos', type: 'extension', value: '.chaos' },
  { family: 'Rhysida', type: 'extension', value: '.rhysida' },
  { family: 'BianLian', type: 'extension', value: '.bianlian' },
  { family: 'TeslaCrypt', type: 'extension', value: '.ecc' },
  { family: 'TeslaCrypt', type: 'note_name', value: 'how to recover' },
  { family: 'Xorist', type: 'note_name', value: 'how to decrypt files.txt' },
  { family: 'STOP/DJVU', type: 'note_name', value: '_readme.txt' },
  { family: 'Amnesia', type: 'note_name', value: 'how to recover encrypted files.txt' },
  { family: 'Alcatraz', type: 'extension', value: '.alcatraz' },
  { family: 'CryptXXX', type: 'extension', value: '.crypt' },
];

// Signature hanya berguna kalau keluarganya ada di dataset. Signature yatim
// menghasilkan tautan kosong di halaman identifikasi.
const knownKeys = new Set(records.map((r) => r.familyKey));
const signatures = {
  updated: verifiedAt,
  schemaVersion: 1,
  items: SIGNATURE_SEED.filter((s) => knownKeys.has(slug(s.family))).map((s) => ({
    familyId: slug(s.family),
    type: s.type,
    value: s.value,
  })),
};

const droppedSignatures = SIGNATURE_SEED.length - signatures.items.length;
if (droppedSignatures > 0) {
  console.warn(`[signatures] ${droppedSignatures} tanda pengenal dilewati karena keluarganya tidak ada di dataset`);
}

writeFileSync(`${OUT_DIR}/signatures.json`, `${JSON.stringify(signatures, null, 2)}\n`);

const available = records.filter((r) => r.status === 'available').length;
const partial = records.filter((r) => r.status === 'partial').length;
const none = records.filter((r) => r.status === 'none').length;

console.log('sumber:');
for (const r of report) console.log(`  ${r.id}: ${r.count} entri (${r.status})`);
console.log(`\nhasil:`);
console.log(`  ${records.length} dekriptor, ${families.length} keluarga`);
console.log(`  status: ${available} tersedia, ${partial} sebagian, ${none} belum ada`);
console.log(`  entri multi-sumber: ${records.filter((r) => r.sourceCount > 1).length}`);
