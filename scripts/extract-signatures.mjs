import { readFileSync } from 'node:fs';
import { load } from 'cheerio';

// Sumber tanda pengenal: badan artikel Emsisoft menyebut nama ekstensi dan catatan tebusan
// dalam bentuk "renamed to *.amnesia" atau "*.Read_Me.Txt".
const $ = load(readFileSync('data/fixtures/emsisoft/tools.html', 'utf8'));

const families = new Map();
$('article.Post').each((_, el) => {
  const $post = $(el);
  const title = $post.find('.Post__header__title').text().trim();
  const family = title.replace(/\s+decryptor$/i, '').trim();
  if (!family) return;
  const body = $post.find('.Post__body').text().replace(/\s+/g, ' ');
  if (!families.has(family)) families.set(family, []);
  families.get(family).push(body);
});

console.log('families:', families.size);

const extPattern = /\*?\.([A-Za-z0-9_-]{2,24})\b/g;
const notePattern = /\b([A-Za-z0-9_-]{3,40}\.(?:txt|Txt|html|htm))\b/g;

const extHits = [];
const noteHits = [];

for (const [family, bodies] of families) {
  const text = bodies.join(' ');
  for (const m of text.matchAll(extPattern)) {
    const value = `.${m[1].toLowerCase()}`;
    if (/^\.(com|net|org|exe|dll|pdf|doc|docx|xls|xlsx|txt|html|htm|jpg|png|zip|rar|dat|tmp|log|bak|db|sql)$/.test(value)) continue;
    extHits.push({ family, value });
  }
  for (const m of text.matchAll(notePattern)) {
    const value = m[1].toLowerCase();
    if (!/read|restore|decrypt|recover|how|info|help|note|ransom/.test(value)) continue;
    noteHits.push({ family, value });
  }
}

const uniq = (arr) => {
  const seen = new Set();
  return arr.filter((x) => {
    const k = `${x.family}|${x.value}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
};

const e = uniq(extHits);
const n = uniq(noteHits);
console.log('ekstensi kandidat:', e.length);
console.log('catatan kandidat:', n.length);
console.log('\ncontoh ekstensi:', e.slice(0, 12).map((x) => `${x.family}=${x.value}`).join(' | '));
console.log('\ncontoh catatan:', n.slice(0, 12).map((x) => `${x.family}=${x.value}`).join(' | '));
