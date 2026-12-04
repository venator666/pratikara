import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, relative, sep } from 'node:path';

const ROOT = process.cwd();
const WEB = join(ROOT, 'web');
const PUBLIC = join(ROOT, 'public');
const SEED = join(ROOT, 'data', 'seed');
const SITE = (process.env.SITE_URL ?? 'http://localhost:4321').replace(/\/$/, '');

const SEED_FILES = ['decryptors.json', 'families.json', 'signatures.json'];
const CSS = ['tokens.css', 'base.css', 'layout.css', 'components.css', 'table.css', 'extra.css'];

const PAGE_SCRIPTS = {
  dekripsi: ['/assets/js/table.js', '/assets/js/dekripsi.js'],
  identifikasi: ['/assets/js/identifikasi.js'],
};

const JS_KEYS = {
  dekripsi: ['status', 'dekripsi'],
  identifikasi: ['status', 'identifikasi'],
};

rmSync(PUBLIC, { recursive: true, force: true });
mkdirSync(PUBLIC, { recursive: true });

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));

const routes = readJson(join(WEB, 'routes.json'));
const catalogs = Object.fromEntries(
  routes.languages.map((code) => [code, readJson(join(WEB, 'i18n', `${code}.json`))]),
);

const decryptors = readJson(join(SEED, 'decryptors.json'));
const families = readJson(join(SEED, 'families.json'));
const updated = decryptors.updated ?? new Date().toISOString().slice(0, 10);

function pick(object, path) {
  return path.split('.').reduce((acc, key) => (acc == null ? undefined : acc[key]), object);
}

function flatten(object, prefix = '', out = new Map()) {
  for (const [key, value] of Object.entries(object)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object') flatten(value, path, out);
    else out.set(path, String(value));
  }
  return out;
}

const flatCatalogs = Object.fromEntries(
  Object.entries(catalogs).map(([code, cat]) => [code, flatten(cat.t)]),
);

// Slug halaman = kunci pada "paths". Bahasa default dilayani dari akar situs.
function pageUrl(code, slug) {
  const cat = catalogs[code];
  const segment = cat.paths[slug];
  const parts = [code === routes.default ? '' : code, segment].filter(Boolean);
  return `/${parts.join('/')}${parts.length ? '/' : ''}`;
}

function translate(template, code) {
  const cat = catalogs[code];
  const flat = flatCatalogs[code];
  const missing = [];

  const filled = template
    .replace(/\{\{t:([\w.]+)\}\}/g, (match, key) => {
      const value = flat.get(key);
      if (value === undefined) {
        missing.push(key);
        return `{{MISSING:${key}}}`;
      }
      return value;
    })
    .replace(/\{\{link:([\w-]+)\}\}/g, (match, slug) => {
      if (!(slug in cat.paths)) {
        missing.push(`link:${slug}`);
        return `{{MISSING:link.${slug}}}`;
      }
      return pageUrl(code, slug);
    });

  if (missing.length) {
    throw new Error(`[${code}] kunci hilang: ${[...new Set(missing)].join(', ')}`);
  }
  return filled;
}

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

function replaceTokens(html, code) {
  return html.replace(/\{\{ASSET:([^}]+)\}\}/g, (_, path) => assetMap.get(path) ?? path);
}

const nav = readFileSync(join(WEB, '_layout', 'nav.html'), 'utf8');
const footer = readFileSync(join(WEB, '_layout', 'footer.html'), 'utf8');
const pages = readdirSync(join(WEB, 'pages')).filter((f) => f.endsWith('.html'));

const counts = {
  TOTAL_DECRYPTORS: String(decryptors.items?.length ?? 0),
  TOTAL_FAMILIES: String(families.items?.length ?? 0),
};

const SKIP_LINK = {
  id: 'Lompat ke isi',
  en: 'Skip to content',
};

function pageFileKey(file) {
  return basename(file, '.html');
}

function outputPath(code, slug) {
  const segment = catalogs[code].paths[slug];
  const parts = [code === routes.default ? '' : code, segment].filter(Boolean);
  if (parts.length === 0) return join(PUBLIC, 'index.html');
  return join(PUBLIC, ...parts, 'index.html');
}

function langSwitch(code, slug) {
  const options = routes.languages
    .map((other) => {
      const href = pageUrl(other, slug);
      const selected = other === code ? ' selected' : '';
      return `<option value="${href}"${selected}>${catalogs[other].label}</option>`;
    })
    .join('');

  const label = { id: 'Bahasa', en: 'Language' }[code] ?? 'Language';
  return `<div class="lang-wrap"><label class="sr-only" for="lang-switch">${label}</label><select class="lang-switch" id="lang-switch" data-lang-switch>${options}</select></div>`;
}

function alternates(slug) {
  return routes.languages
    .map((code) => `  <link rel="alternate" hreflang="${code}" href="${SITE}${pageUrl(code, slug)}">`)
    .concat(`  <link rel="alternate" hreflang="x-default" href="${SITE}${pageUrl(routes.default, slug)}">`)
    .join('\n');
}

const builtFiles = [];
let notFound = null;

for (const file of pages) {
  const slug = pageFileKey(file);
  const raw = readFileSync(join(WEB, 'pages', file), 'utf8');

  for (const code of routes.languages) {
    let html = translate(raw, code);

    const titleMatch = html.match(/<!--\s*title:\s*(.+?)\s*-->/);
    const descMatch = html.match(/<!--\s*description:\s*(.+?)\s*-->/);
    html = html.replace(/<!--[\s\S]*?-->/g, '');

    const pageKey = slug === '404' ? 'tidak-ditemukan' : slug;
    const scripts = (PAGE_SCRIPTS[pageKey] ?? [])
      .map((src) => `<script src="${assetMap.get(src) ?? src}" type="module" defer></script>`);

    const strings = {};
    for (const group of JS_KEYS[pageKey] ?? []) {
      const value = pick(catalogs[code].t, group);
      if (value !== undefined) strings[group] = value;
    }
    const i18nJson = Object.keys(strings).length
      ? `  <script type="application/json" id="i18n">${JSON.stringify(strings)}</script>`
      : '';

    const tokens = { ...counts, UPDATED_ISO: updated };
    const body = replaceTokens(html, code).replace(
      /\{\{([A-Z_]+)\}\}/g,
      (_, key) => tokens[key] ?? '',
    );

    const doc = `<!DOCTYPE html>
<html lang="${code}" dir="${catalogs[code].dir}" data-theme="light">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${titleMatch?.[1] ?? 'Pratikara'}</title>
  <meta name="description" content="${descMatch?.[1] ?? ''}">
${alternates(pageKey)}
  <link rel="icon" href="${assetMap.get('/assets/img/favicon.svg') ?? '/favicon.svg'}" type="image/svg+xml">
  ${CSS.map((f) => `<link rel="stylesheet" href="${assetMap.get(`/assets/css/${f}`) ?? `/assets/css/${f}`}">`).join('\n  ')}
  <script src="${assetMap.get('/assets/js/app.js') ?? '/assets/js/app.js'}" type="module" defer></script>
  ${scripts.join('\n  ')}
${i18nJson}
</head>
<body>
<a class="skip-link" href="#main">${SKIP_LINK[code] ?? SKIP_LINK.en}</a>
${replaceTokens(nav, code)
  .replace(/\{\{t:([\w.]+)\}\}/g, (_, key) => flatCatalogs[code].get(key) ?? '')
  .replace(/\{\{link:([\w-]+)\}\}/g, (_, target) => pageUrl(code, target))
  .replace('{{lang}}', langSwitch(code, pageKey))}
<main id="main">
${body}
</main>
${replaceTokens(footer, code)
  .replace(/\{\{t:([\w.]+)\}\}/g, (_, key) => flatCatalogs[code].get(key) ?? '')
  .replace(/\{\{link:([\w-]+)\}\}/g, (_, target) => pageUrl(code, target))}
</body>
</html>
`;

    const out = outputPath(code, pageKey);
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, doc);
    builtFiles.push({ code, pageKey, url: pageUrl(code, pageKey) });

    if (pageKey === 'tidak-ditemukan') {
      notFound ??= doc;
      // 404 hanya dilayani dari akar, jadi salinan berbahasa lain tidak perlu disimpan.
      rmSync(dirname(out), { recursive: true, force: true });
    }
  }
}

// 404 harus berada di akar dengan nama tetap, karena host mencarinya di situ.
writeFileSync(join(PUBLIC, '404.html'), notFound ?? '');

const urls = builtFiles
  .filter((p) => p.pageKey !== 'tidak-ditemukan')
  .map((p) => {
    const links = routes.languages
      .map((code) => `    <xhtml:link rel="alternate" hreflang="${code}" href="${SITE}${pageUrl(code, p.pageKey)}"/>`)
      .join('\n');
    return `  <url>\n    <loc>${SITE}${p.url}</loc>\n    <lastmod>${updated}</lastmod>\n${links}\n  </url>`;
  })
  .join('\n');

writeFileSync(
  join(PUBLIC, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls}
</urlset>
`,
);

writeFileSync(
  join(PUBLIC, 'robots.txt'),
  `User-agent: *
Allow: /
Disallow: /data/

Sitemap: ${SITE}/sitemap.xml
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

console.log(`build: ${builtFiles.length} halaman, ${routes.languages.length} bahasa, ${assetMap.size} aset, ${counts.TOTAL_DECRYPTORS} entri`);
