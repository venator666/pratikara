import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, relative, sep } from 'node:path';

const ROOT = process.cwd();
const WEB = join(ROOT, 'web');
const PUBLIC = join(ROOT, 'public');
const SEED = join(ROOT, 'data', 'seed');
// Alamat situs untuk sitemap, robots, dan hreflang. Urutan: SITE_URL eksplisit menang,
// lalu env sistem Vercel (production memakai domain tetap, preview memakai URL deploy),
// lalu localhost untuk pengembangan.
const VERCEL_HOST =
  process.env.VERCEL_PROJECT_PRODUCTION_URL ?? process.env.VERCEL_URL ?? null;

const SITE = (
  process.env.SITE_URL ??
  (VERCEL_HOST ? `https://${VERCEL_HOST}` : 'http://localhost:4321')
).replace(/\/$/, '');

if (!process.env.SITE_URL && !VERCEL_HOST) {
  console.warn(
    '[site] SITE_URL tidak diset, sitemap dan hreflang memakai http://localhost:4321.\n' +
      '       Set SITE_URL=https://domain-kamu sebelum deploy ke produksi.',
  );
}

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
// Slug yang tidak dikenal harus berhenti di sini, bukan diam-diam jadi "/": kesalahan
// seperti itu menghasilkan hreflang dan sitemap yang menunjuk beranda untuk 202 halaman.
function pageUrl(code, slug) {
  const cat = catalogs[code];
  if (!Object.hasOwn(cat.paths, slug)) {
    throw new Error(`[${code}] tidak ada path untuk "${slug}"`);
  }
  const parts = [code === routes.default ? '' : code, cat.paths[slug]].filter(Boolean);
  return `/${parts.join('/')}${parts.length ? '/' : ''}`;
}

// Halaman keluarga hanya punya satu alamat, dipakai kedua bahasa.
function familyUrl(slug) {
  return `/${catalogs[routes.default].paths.dekripsi}/${slug}/`;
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

// Nama berkas di web/pages/ tidak selalu sama dengan kunci rute di paths.
const PAGE_KEY = {
  'index.html': 'beranda',
  '404.html': 'tidak-ditemukan',
};

function pageFileKey(file) {
  return PAGE_KEY[file] ?? basename(file, '.html');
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

// Halaman netral tidak punya URL kedua, jadi pemilih bahasa hanya menyimpan pilihan
// dan menukar label di tempat. Tidak ada navigasi, tidak ada muat ulang.
function langSwitchNeutral() {
  const options = routes.languages
    .map((code) => `<option value="${code}">${catalogs[code].label}</option>`)
    .join('');
  const label = `Bahasa / Language`;
  return `<div class="lang-wrap"><label class="sr-only" for="lang-switch">${label}</label><select class="lang-switch" id="lang-switch" data-lang-neutral>${options}</select></div>`;
}

const builtFiles = [];
let notFound = null;

// Halaman keluarga berisi nama diri dan angka yang sama di semua bahasa. Isinya tidak
// digandakan per bahasa; labelnya dua bahasa sekaligus dan CSS yang memilih.
// Halaman prosa tetap satu berkas per bahasa.
const FAMILY_PAGE = readFileSync(join(WEB, 'pages', 'keluarga.html'), 'utf8');

const L = {
  unduh: { id: 'Unduh alat', en: 'Download tool' },
  buka: { id: 'Buka halaman vendor', en: 'Open vendor page' },
  panduan: { id: 'Panduan cara pakai', en: 'How-to guide' },
  oleh: { id: 'Dibuat oleh', en: 'Made by' },
  versi: { id: 'Versi', en: 'Version' },
  rilis: { id: 'Dirilis', en: 'Released' },
  ekstensi: { id: 'Ekstensi terkait', en: 'Related extensions' },
  diperiksa: { id: 'Terakhir diperiksa', en: 'Last checked' },
  keyakinan: { id: 'Keyakinan', en: 'Confidence' },
  sumber: { id: 'Sumber', en: 'Sources' },
  alat: { id: 'alat tersedia untuk keluarga ini', en: 'tools available for this family' },
  tanpaEkstensi: { id: 'tidak tercatat', en: 'not recorded' },
};

const both = (key) =>
  `<span class="l-id">${L[key].id}</span><span class="l-en">${L[key].en}</span>`;

const SOURCE_LABEL = { nomoreransom: 'No More Ransom', emsisoft: 'Emsisoft' };

function esc(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDate(iso) {
  if (!iso) return null;
  return new Date(iso).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function metaRow(label, value) {
  if (!value) return '';
  return `<div class="meta-row"><dt>${both(label)}</dt><dd>${value}</dd></div>`;
}

function actionButtons(item) {
  const primaryLabel = item.linkKind === 'file' ? 'unduh' : 'buka';
  const parts = [
    `<a class="btn" href="${esc(item.url)}" rel="noopener noreferrer nofollow">${both(primaryLabel)}</a>`,
  ];

  // Tombol kedua hanya kalau tujuannya berbeda DAN labelnya tidak kembar. Emsisoft
  // memberi downloadUrl yang juga halaman, jadi tanpa penjaga ini tombolnya tampil dua kali
  // dengan tulisan yang sama.
  if (item.downloadUrl && item.downloadUrl !== item.url) {
    const isFile = /\.(exe|zip|msi|dmg|pkg|7z)$/i.test(item.downloadUrl);
    const label = isFile ? 'unduh' : 'buka';
    if (label !== primaryLabel) {
      parts.push(
        `<a class="btn btn--quiet" href="${esc(item.downloadUrl)}" rel="noopener noreferrer nofollow">${both(
          label,
        )}</a>`,
      );
    }
  }

  if (item.howtoUrl && item.howtoUrl !== item.url) {
    parts.push(
      `<a class="btn btn--quiet" href="${esc(item.howtoUrl)}" rel="noopener noreferrer nofollow">${both(
        'panduan',
      )}</a>`,
    );
  }

  return `<div class="tool-actions">${parts.join('')}</div>`;
}

function toolCard(item) {
  const sources = item.sources.map((s) => SOURCE_LABEL[s] ?? s).join(', ');
  const extensions = item.extensions?.length
    ? item.extensions.map((e) => `<code>${esc(e)}</code>`).join(' ')
    : both('tanpaEkstensi');

  // Dua vendor bisa memakai nama alat yang sama persis. Nama vendor ditampilkan di
  // judul supaya keduanya bisa dibedakan tanpa membaca bagian metadata.
  const heading = `${esc(item.tool)} <span class="tool-vendor">${esc(item.vendor)}</span>`;

  return `<article class="tool-card">
  <h2>${heading}</h2>
  <dl class="meta-list">
    ${metaRow('versi', item.version ? esc(item.version) : '')}
    ${metaRow('rilis', item.releasedAt ? formatDate(item.releasedAt) : '')}
    ${metaRow('ekstensi', extensions)}
    ${metaRow('diperiksa', formatDate(item.verifiedAt))}
    ${metaRow('keyakinan', `${item.confidence} / 100`)}
    ${metaRow('sumber', esc(sources))}
  </dl>
  ${actionButtons(item)}
</article>`;
}

const ROUTE_MAP = {};
for (const key of Object.keys(catalogs[routes.default].paths)) {
  // "beranda" punya slug kosong; tanpa penjaga ini href-nya jadi "//" dan itu
  // URL protocol-relative, bukan beranda.
  ROUTE_MAP[key] = catalogs[routes.default].paths[key]
    ? `/${catalogs[routes.default].paths[key]}/`
    : '/';
}

const ALT_ROUTES = {};
for (const code of routes.languages) {
  if (code === routes.default) continue;
  ALT_ROUTES[code] = Object.fromEntries(
    Object.keys(catalogs[code].paths).map((key) => [
      key,
      catalogs[code].paths[key] ? `/${code}/${catalogs[code].paths[key]}/` : `/${code}/`,
    ]),
  );
}

function buildFamilyPage(family, items) {
  const name = esc(family.name);
  const count = items.length;

  const ledeId = family.summary
    ? `Alat dekripsi untuk file yang dienkripsi oleh ${esc(family.summary)}.`
    : `Alat dekripsi untuk keluarga ransomware ${name}.`;
  const ledeEn = family.summary
    ? `Decryption tools for files encrypted by ${esc(family.summary)}.`
    : `Decryption tools for the ${name} ransomware family.`;

  const tools =
    count > 1
      ? `<p class="result-count">${count} ${both('alat')}</p>\n${items.map(toolCard).join('\n')}`
      : items.map(toolCard).join('\n');

  const body = FAMILY_PAGE
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\{\{name\}\}/g, name)
    .replace(/\{\{ledeId\}\}/g, ledeId)
    .replace(/\{\{ledeEn\}\}/g, ledeEn)
    .replace(/\{\{tools\}\}/g, tools)
    .replace(/href="\{\{link:([\w-]+)\}\}"/g, (_, k) => `href="${ROUTE_MAP[k]}" data-route="${k}"`)
    .replace(/\{\{link:([\w-]+)\}\}/g, (_, k) => ROUTE_MAP[k]);

  const title = count > 1 ? `${family.name}: ${count} alat dekripsi` : `${family.name}: alat dekripsi`;
  const desc = family.summary
    ? `Alat dekripsi untuk file yang dienkripsi oleh ${family.summary}. ${count} alat dengan sumber dan tanggal verifikasi.`
    : `Alat dekripsi untuk keluarga ransomware ${family.name}.`;

  // Tautan nav perlu tahu kedua alamat, supaya pilihan bahasa ikut terbawa saat berpindah
  // halaman. href diisi versi bahasa default; data-route dipakai lang.js untuk menimpanya.
  const withRoutes = (html) =>
    html
      .replace(/href="\{\{link:([\w-]+)\}\}"/g, (_, key) => `href="${ROUTE_MAP[key]}" data-route="${key}"`)
      .replace(/\{\{t:([\w.]+)\}\}/g, (_, key) => flatCatalogs[routes.default].get(key) ?? '');
  return `<!DOCTYPE html>
<html lang="${routes.default}" dir="${catalogs[routes.default].dir}" data-theme="light" data-lang-mode="neutral">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)} | Pratikara</title>
  <meta name="description" content="${esc(desc)}">
  <link rel="icon" href="${assetMap.get('/assets/img/favicon.svg') ?? '/favicon.svg'}" type="image/svg+xml">
  ${CSS.map((f) => `<link rel="stylesheet" href="${assetMap.get(`/assets/css/${f}`) ?? `/assets/css/${f}`}">`).join('\n  ')}
  <script type="application/json" id="lang-routes">${JSON.stringify(ALT_ROUTES)}</script>
  <script src="${assetMap.get('/assets/js/lang.js') ?? '/assets/js/lang.js'}"></script>
  <script src="${assetMap.get('/assets/js/app.js') ?? '/assets/js/app.js'}" type="module" defer></script>
</head>
<body>
<a class="skip-link" href="#main">${SKIP_LINK[routes.default]}</a>
${withRoutes(replaceTokens(nav, routes.default)).replace('{{lang}}', langSwitchNeutral())}
<main id="main">
${body}
</main>
${withRoutes(replaceTokens(footer, routes.default))}
</body>
</html>
`;
}

const familyItems = new Map();
for (const item of decryptors.items ?? []) {
  const list = familyItems.get(item.familySlug) ?? [];
  list.push(item);
  familyItems.set(item.familySlug, list);
}

let familyPageCount = 0;
for (const family of families.items ?? []) {
  const items = (familyItems.get(family.slug) ?? []).sort(
    (a, b) => (b.vendor === 'Emsisoft') - (a.vendor === 'Emsisoft') || a.tool.localeCompare(b.tool),
  );
  if (items.length === 0) continue;

  const out = join(PUBLIC, catalogs[routes.default].paths.dekripsi, family.slug, 'index.html');
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, buildFamilyPage(family, items));
  builtFiles.push({
    code: routes.default,
    pageKey: 'keluarga',
    url: familyUrl(family.slug),
  });
  familyPageCount += 1;
}

for (const file of pages) {
  const slug = pageFileKey(file);
  if (slug === 'keluarga') continue;
  const raw = readFileSync(join(WEB, 'pages', file), 'utf8');

  for (const code of routes.languages) {
    let html = translate(raw, code);

    const titleMatch = html.match(/<!--\s*title:\s*(.+?)\s*-->/);
    const descMatch = html.match(/<!--\s*description:\s*(.+?)\s*-->/);
    html = html.replace(/<!--[\s\S]*?-->/g, '');

    const pageKey = pageFileKey(file);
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
  <script src="${assetMap.get('/assets/js/lang.js') ?? '/assets/js/lang.js'}"></script>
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
    // Halaman keluarga punya satu alamat untuk dua bahasa. Menuliskan hreflang di sini
    // akan mengklaim pasangan yang tidak ada, jadi bloknya tanpa xhtml:link.
    if (p.pageKey === 'keluarga') {
      return `  <url>\n    <loc>${SITE}${p.url}</loc>\n    <lastmod>${updated}</lastmod>\n  </url>`;
    }

    const links = routes.languages
      .map((code) => `    <xhtml:link rel="alternate" hreflang="${code}" href="${SITE}${pageUrl(code, p.pageKey)}"/>`)
      .concat(
        `    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE}${pageUrl(routes.default, p.pageKey)}"/>`,
      )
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
