import { writeFileSync, mkdirSync } from 'node:fs';

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

const FAMILIES = [
  {
    query: 'Bricolage+Grotesque:wght@400..800',
    out: 'web/assets/fonts/bricolage-grotesque-latin.woff2',
    pick: 'latin',
  },
  {
    query: 'IBM+Plex+Mono:wght@400;500',
    out: 'web/assets/fonts/plex-mono-400-latin.woff2',
    pick: 'latin',
    weight: '400',
  },
  {
    query: 'IBM+Plex+Mono:wght@400;500',
    out: 'web/assets/fonts/plex-mono-500-latin.woff2',
    pick: 'latin',
    weight: '500',
  },
];

mkdirSync('web/assets/fonts', { recursive: true });

async function css(query) {
  const url = `https://fonts.googleapis.com/css2?family=${query}&display=swap`;
  const res = await fetch(url, { headers: { 'user-agent': UA } });
  if (!res.ok) throw new Error(`CSS gagal ${res.status} untuk ${query}`);
  return res.text();
}

function blocks(text) {
  const out = [];
  const re = /\/\*\s*([a-z0-9\-\[\]]+)\s*\*\/\s*@font-face\s*\{([^}]+)\}/gi;
  let m;
  while ((m = re.exec(text)) !== null) {
    const body = m[2];
    const url = body.match(/url\((https:\/\/[^)]+\.woff2)\)/)?.[1];
    const weight = body.match(/font-weight:\s*([^;]+);/)?.[1]?.trim() ?? '';
    if (url) out.push({ subset: m[1].trim(), url, weight });
  }
  return out;
}

for (const spec of FAMILIES) {
  const text = await css(spec.query);
  const groups = blocks(text);
  console.log(`${spec.query} -> ${groups.length} blok, subset: ${[...new Set(groups.map((g) => g.subset))].join(',')}`);
  const latin = groups.filter((g) => g.subset === spec.pick);
  const chosen = spec.weight
    ? latin.filter((g) => g.weight.split(/\s+/).includes(spec.weight))
    : latin;

  if (chosen.length === 0) {
    console.error(`  GAGAL: tidak ada subset ${spec.pick} weight ${spec.weight ?? 'variable'}`);
    console.error(`  tersedia di latin: ${latin.map((g) => g.weight).join(', ')}`);
    process.exitCode = 1;
    continue;
  }

  const res = await fetch(chosen[0].url, { headers: { 'user-agent': UA } });
  const buf = Buffer.from(await res.arrayBuffer());
  writeFileSync(spec.out, buf);
  console.log(`  tulis ${spec.out} ${buf.length} bita (weight ${chosen[0].weight})`);
}
