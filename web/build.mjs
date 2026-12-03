import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, relative, sep } from 'node:path';

const ROOT = process.cwd();
const WEB = join(ROOT, 'web');
const PUBLIC = join(ROOT, 'public');
const SEED = join(ROOT, 'data', 'seed');

const SEED_FILES = ['decryptors.json', 'families.json', 'sources.json', 'signatures.json'];
const CSS = ['tokens.css', 'base.css', 'layout.css', 'components.css', 'table.css', 'extra.css'];

rmSync(PUBLIC, { recursive: true, force: true });
mkdirSync(PUBLIC, { recursive: true });

function readJson(path, fallback) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return fallback;
  }
}

const decryptors = readJson(join(SEED, 'decryptors.json'), { items: [] });
const sources = readJson(join(SEED, 'sources.json'), []);
const updated = decryptors.updated ?? new Date().toISOString().slice(0, 10);

const tokens = {
  UPDATED_ISO: updated,
  UPDATED_HUMAN: new Date(updated).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }),
  TOTAL_DECRYPTORS: String(decryptors.items?.length ?? 0),
  TOTAL_SOURCES: String(sources.length ?? 0),
  TOTAL_PRIMARY: String((decryptors.items ?? []).filter((d) => d.status === 'available').length),
  SOURCES_ROWS: sourcesRows(),
};

function hashFile(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex').slice(0, 8);
}

const assetMap = new Map();
const pending = [];

function collectAssets(dir) {
  for (const entry of readdirSync(dir)) {
    const from = join(dir, entry);
    if (statSync(from).isDirectory()) {
      collectAssets(from);
      continue;
    }
    const ext = extname(entry);
    const rel = relative(WEB, from).split(sep).join('/');
    const outRel = rel.replace(basename(entry), `${basename(entry, ext)}.${hashFile(from)}${ext}`);
    assetMap.set(`/${rel}`, `/${outRel}`);
    pending.push({ from, outRel });
  }
}

collectAssets(join(WEB, 'assets'));

// CSS di-hash lebih dulu supaya url() di dalamnya bisa menunjuk nama aset yang sudah ter-hash.
// JS juga: import relatif harus ikut nama ter-hash.
for (const item of pending) {
  let content = readFileSync(item.from);
  const ext = extname(item.from);

  if (ext === '.css') {
    const text = content
      .toString('utf8')
      .replace(/url\((['"]?)\.\.\/([^)'"]+)\1\)/g, (match, quote, path) => {
        const hashed = assetMap.get(`/assets/${path}`);
        if (!hashed) return match;
        // CSS ada di /assets/css/, jadi cukup naik satu tingkat.
        return `url(${quote}../${hashed.slice('/assets/'.length)}${quote})`;
      });
    content = Buffer.from(text, 'utf8');
  }

  if (ext === '.js') {
    const text = content.toString('utf8').replace(
      /from\s+(['"])\.\/([\w.-]+)\.js\1/g,
      (match, quote, name) => {
        const hashed = assetMap.get(`/assets/js/${name}.js`);
        if (!hashed) return match;
        return `from ${quote}./${basename(hashed)}${quote}`;
      },
    );
    content = Buffer.from(text, 'utf8');
  }

  const to = join(PUBLIC, item.outRel);
  mkdirSync(dirname(to), { recursive: true });
  writeFileSync(to, content);
}

for (const file of SEED_FILES) {
  const from = join(SEED, file);
  const to = join(PUBLIC, 'data', file);
  mkdirSync(dirname(to), { recursive: true });
  writeFileSync(to, readFileSync(from));
}

function replaceTokens(html) {
  return html
    .replace(/\{\{ASSET:([^}]+)\}\}/g, (_, path) => assetMap.get(path) ?? path)
    .replace(/\{\{([A-Z_]+)\}\}/g, (_, key) => tokens[key] ?? '');
}

const nav = readFileSync(join(WEB, '_layout', 'nav.html'), 'utf8');
const footer = readFileSync(join(WEB, '_layout', 'footer.html'), 'utf8');
const pages = readdirSync(join(WEB, 'pages')).filter((f) => f.endsWith('.html'));

const PAGE_SCRIPTS = {
  'dekripsi.html': ['/assets/js/table.js', '/assets/js/dekripsi.js'],
  'identifikasi.html': ['/assets/js/identifikasi.js'],
};

function sourcesRows() {
  return sources
    .map((s) => {
      const cells = [
        `<td><a href="${s.url}" rel="noopener noreferrer nofollow">${s.name}</a></td>`,
        `<td>${s.type}</td>`,
        `<td>${s.cadence}</td>`,
        `<td>${s.auth === 'none' ? 'tidak perlu' : s.auth}</td>`,
        `<td class="ext">${s.count ?? 0}</td>`,
        `<td class="ext">${s.lastSync ?? 'belum pernah'}</td>`,
        `<td><span class="status-word">${s.status ?? 'belum jalan'}</span></td>`,
      ];
      return `<tr data-status="${s.statusKey ?? 'none'}">${cells.join('')}</tr>`;
    })
    .join('\n        ');
}

for (const page of pages) {
  let html = readFileSync(join(WEB, 'pages', page), 'utf8');
  const titleMatch = html.match(/<!--\s*title:\s*(.+?)\s*-->/);
  const descMatch = html.match(/<!--\s*description:\s*(.+?)\s*-->/);
  html = html.replace(/^<!--(?:(?!-->).)*-->\s*/gm, '');
  html = html.replace(/<!--[\s\S]*?-->/g, '');

  const scripts = (PAGE_SCRIPTS[page] ?? [])
    .map((src) => `<script src="${assetMap.get(src) ?? src}" type="module" defer></script>`)
    .join('\n    ');

  const doc = `<!DOCTYPE html>
<html lang="id" data-theme="light">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${titleMatch?.[1] ?? 'Waluya'}</title>
  <meta name="description" content="${descMatch?.[1] ?? ''}">
  <link rel="icon" href="${assetMap.get('/assets/img/favicon.svg') ?? '/favicon.svg'}" type="image/svg+xml">
  ${CSS.map((f) => `<link rel="stylesheet" href="${assetMap.get(`/assets/css/${f}`) ?? `/assets/css/${f}`}">`).join('\n  ')}
  <script src="${assetMap.get('/assets/js/app.js') ?? '/assets/js/app.js'}" type="module" defer></script>
  ${scripts}
</head>
<body>
<a class="skip-link" href="#main">Lompat ke isi</a>
${replaceTokens(nav)}
<main id="main">
${replaceTokens(html)}
</main>
${replaceTokens(footer)}
</body>
</html>
`;
  writeFileSync(join(PUBLIC, page), doc);
}

const urls = pages
  .filter((p) => p !== '404.html')
  .map((p) => {
    const loc = p === 'index.html' ? '/' : `/${p}`;
    return `  <url><loc>https://waluya.example${loc}</loc><lastmod>${updated}</lastmod></url>`;
  })
  .join('\n');

writeFileSync(
  join(PUBLIC, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`,
);

writeFileSync(
  join(PUBLIC, 'robots.txt'),
  `User-agent: *
Allow: /
Disallow: /data/

Sitemap: https://waluya.example/sitemap.xml
`,
);

writeFileSync(
  join(PUBLIC, '_headers'),
  `/*
  Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: geolocation=(), microphone=(), camera=()
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  X-Frame-Options: DENY

/assets/*
  Cache-Control: public, max-age=31536000, immutable

/data/*
  Cache-Control: public, max-age=300
`,
);

console.log(`build: ${pages.length} halaman, ${assetMap.size} aset, ${tokens.TOTAL_DECRYPTORS} entri`);
