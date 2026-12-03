import * as cheerio from 'cheerio';
import { CandidateSchema, type Candidate } from '../../domain/entities/candidate.ts';
import type { ParseResult, RawDoc, SourceAdapter } from '../../domain/ports/source-adapter.ts';

const PAGE = 'https://www.emsisoft.com/en/ransomware-decryption-tools/';

// Markup: article.Post per alat, judul di .Post__header__title, versi dan tanggal di
// .Post__header__time dengan format "[Sep, 28, 2016] - Version: 1.0.0.51".
const MONTHS = {
  jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
  jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12',
} as const;

function parseReleased(raw: string): string | null {
  const match = raw.match(/\[\s*([A-Za-z]{3})[a-z]*\.?,?\s*(\d{1,2}),\s*(\d{4})\s*\]/);
  if (!match) return null;
  const month = MONTHS[match[1]!.toLowerCase().slice(0, 3) as keyof typeof MONTHS];
  if (!month) return null;
  const day = match[2]!.padStart(2, '0');
  return `${match[3]}-${month}-${day}`;
}

function parseVersion(raw: string): string | null {
  const match = raw.match(/version:\s*([\d.]+)/i);
  return match?.[1] ?? null;
}

export const emsisoft: SourceAdapter<Candidate> = {
  id: 'emsisoft',

  meta: {
    name: 'Emsisoft',
    url: PAGE,
    type: 'html',
    license: 'Halaman publik Emsisoft. Nama alat dan versi dikutip sebagai fakta.',
    cadence: 'weekly',
    rateLimit: { perHost: 1, minDelayMs: 7000 },
  },

  async *fetch(ctx) {
    yield await ctx.fetchPage(PAGE);
  },

  parse(doc: RawDoc): ParseResult<Candidate> {
    const $ = cheerio.load(doc.body);
    const posts = $('article.Post');

    if (posts.length === 0) {
      return { ok: false, reason: 'article.Post tidak ditemukan, markup kemungkinan berubah' };
    }

    const items: Candidate[] = [];

    posts.each((_, el) => {
      const $post = $(el);
      const title = $post.find('.Post__header__title').text().replace(/\s+/g, ' ').trim();
      const family = title.replace(/\s+decryptor$/i, '').trim();
      const pageHref = $post.find('.Post__header__title a').attr('href');
      const downloadHref = $post.find('.Post__download a').attr('href');
      if (!title || !family || !pageHref) return;

      const timeText = $post.find('.Post__header__time').text();

      const parsed = CandidateSchema.safeParse({
        family,
        tool: title,
        vendor: 'Emsisoft',
        url: new URL(pageHref, PAGE).toString(),
        howtoUrl: null,
        extensions: [],
        sourceId: 'emsisoft',
        sourceUrl: PAGE,
        releasedAt: parseReleased(timeText),
        version: parseVersion(timeText),
        downloadUrl: downloadHref ? new URL(downloadHref, PAGE).toString() : null,
      });

      if (parsed.success) items.push(parsed.data);
      else console.warn(`[emsisoft] entri dilewati: ${title}`);
    });

    if (items.length === 0) {
      return {
        ok: false,
        reason: 'nol entri terparse dari article.Post yang ditemukan',
        sample: doc.body.slice(0, 400),
      };
    }

    return { ok: true, items };
  },
};
