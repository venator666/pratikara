import { readFileSync, writeFileSync } from 'node:fs';
import { load } from 'cheerio';

// Sumber tanda pengenal: badan artikel Emsisoft menyebut nama ekstensi dan catatan tebusan
// dalam bentuk "renamed to *.amnesia" atau "*.Read_Me.Txt".
const $ = load(readFileSync('data/fixtures/emsisoft/tools.html', 'utf8'));

const knownFamilies = new Set(
  JSON.parse(readFileSync('data/seed/families.json', 'utf8')).items.map((f) => f.id),
);

const NOT_EXTENSION = new Set([
  'com', 'net', 'org', 'exe', 'dll', 'pdf', 'doc', 'docx', 'xls', 'xlsx', 'jpg', 'jpeg',
  'png', 'zip', 'rar', 'dat', 'tmp', 'log', 'bak', 'db', 'sql', 'php', 'gov', 'onion',
  'ru', 'id', 'ico', 'css', 'js', 'json', 'xml', 'mp3', 'mp4', 'avi', 'csv', 'ppt', 'pptx',
  'rtf', 'odt', 'psd', 'svg', 'tif', 'tiff', 'gif', 'bmp', 'wav', 'mov', 'txt', 'html',
]);

function slug(value) {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const families = new Map();
$('article.Post').each((_, el) => {
  const $post = $(el);
  const title = $post.find('.Post__header__title').text().trim();
  const family = title.replace(/\s+decryptor$/i, '').trim();
  if (!family) return;
  // Markup Emsisoft mengubah "*." menjadi <em>.</em>, jadi asterisknya dipulihkan dulu.
  const body = $post
    .find('.Post__body')
    .html()
    .replace(/<\/?em>/g, '*')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ');
  if (!families.has(family)) families.set(family, []);
  families.get(family).push(body);
});

const items = [];
const seen = new Set();

function add(family, type, value) {
  const familyId = slug(family);
  if (!knownFamilies.has(familyId)) return;
  const key = `${familyId}|${type}|${value}`;
  if (seen.has(key)) return;
  seen.add(key);
  items.push({ familyId, type, value });
}

for (const [family, bodies] of families) {
  const text = bodies.join(' ');

  for (const m of text.matchAll(/\*\.([A-Za-z0-9_-]{2,24})\b/g)) {
    const raw = m[1].toLowerCase();
    if (NOT_EXTENSION.has(raw)) continue;
    add(family, 'extension', `.${raw}`);
  }

  for (const m of text.matchAll(/\b([A-Za-z0-9_-]{3,44}\.(?:txt|html|htm))\b/gi)) {
    const value = m[1].toLowerCase();
    if (!/read|restore|decrypt|recover|how|help|note|ransom|instruction|contact/.test(value)) continue;
    add(family, 'note_name', value);
  }
}

items.sort((a, b) => (a.familyId === b.familyId ? a.value.localeCompare(b.value) : a.familyId.localeCompare(b.familyId)));

// Ekstensi umum dipakai puluhan keluarga. Menyebutkannya sebagai penanda tunggal akan
// menghasilkan tebakan salah, jadi hanya ekstensi yang unik per keluarga yang disimpan.
const extOwners = new Map();
for (const item of items) {
  if (item.type !== 'extension') continue;
  extOwners.set(item.value, (extOwners.get(item.value) ?? new Set()).add(item.familyId));
}

const AMBIGUOUS_SHARED = new Set(['.locked', '.encrypted', '.crypt', '.crypted', '.readme']);

const kept = items.filter((item) => {
  if (item.type !== 'extension') return true;
  const owners = extOwners.get(item.value).size;
  if (AMBIGUOUS_SHARED.has(item.value)) return false;
  // Ekstensi yang dipakai lebih dari satu keluarga hanya berguna kalau keluarganya jelas.
  return owners === 1;
});

const dropped = items.length - kept.length;
if (dropped > 0) console.log(`${dropped} ekstensi ambigu dibuang`);

const out = {
  updated: new Date().toISOString().slice(0, 10),
  schemaVersion: 1,
  items: kept,
};

writeFileSync('data/seed/signatures.json', `${JSON.stringify(out, null, 2)}\n`);

const byType = kept.reduce((acc, i) => ({ ...acc, [i.type]: (acc[i.type] ?? 0) + 1 }), {});
const familyCount = new Set(kept.map((i) => i.familyId)).size;
console.log(`tanda pengenal: ${kept.length} (${JSON.stringify(byType)}), menyentuh ${familyCount} keluarga`);
