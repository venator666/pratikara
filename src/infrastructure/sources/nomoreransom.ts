import * as cheerio from 'cheerio';
import { CandidateSchema, cleanTool, cleanVendor, type Candidate } from '../../domain/entities/candidate.ts';
import type { ParseResult, RawDoc, SourceAdapter } from '../../domain/ports/source-adapter.ts';

const PAGE = 'https://www.nomoreransom.org/en/decryption-tools.html';

// Kalimat sumber selalu berpola "X is designed to decrypt files encrypted by Y."
// Yang disimpan hanya bagian Y, tanpa menyebut nama alat, supaya tidak bergantung pada vendor.
function summaryFamily(text: string): string | null {
  const match = text.match(/is designed to decrypt files encrypted by\s+(.+?)\s*$/i);
  const name = match?.[1]?.replace(/\.$/, '').trim();
  return name && name.length >= 2 && name.length <= 120 ? name : null;
}

// Markup: ul#ransomList > li > .expandable > h2 + .expandable-content ul.grid-layout > li per tool.
// Tidak ada class per tool di level item, jadi teks vendor diambil dari "Tool made by X".
export const nomoreransom: SourceAdapter<Candidate> = {
  id: 'nomoreransom',

  meta: {
    name: 'No More Ransom',
    url: PAGE,
    type: 'html',
    license: 'Hak cipta Europol dan mitra. Dipakai sebagai rujukan; teks tidak disalin.',
    cadence: 'weekly',
    rateLimit: { perHost: 1, minDelayMs: 7000 },
  },

  async *fetch(ctx) {
    yield await ctx.fetchPage(PAGE);
  },

  parse(doc: RawDoc): ParseResult<Candidate> {
    const $ = cheerio.load(doc.body);
    const root = $('#ransomList');

    if (root.length === 0) {
      return { ok: false, reason: 'ul#ransomList tidak ditemukan, markup kemungkinan berubah' };
    }

    const items: Candidate[] = [];
    const skipped: string[] = [];

    root.children('li').each((_, familyLi) => {
      const $family = $(familyLi);
      const familyRaw = $family.find('h2').first().text().trim();
      const family = familyRaw.replace(/\s+ransom(wares?)?\s*$/i, '').trim();
      if (!family) return;

      $family.find('.expandable-content li').each((__, toolLi) => {
        const $tool = $(toolLi);
        const note = $tool.find('p.small').first().text().replace(/\s+/g, ' ').trim();
        const vendor = note.match(/tool\s+made\s+by\s+(.+)$/i)?.[1]?.trim();

        const download = $tool.find('a.button[title="download"]').first();
        const howto = $tool.find('a[title="how-to guide"]').first();
        const url = download.attr('href') ?? howto.attr('href') ?? null;

        const toolName = $tool
          .find('p')
          .first()
          .text()
          .split(' is designed to decrypt')[0]
          ?.trim();

        if (!vendor || !toolName || !url) {
          skipped.push(`${family} :: ${toolName ?? '(tanpa nama)'}`);
          return;
        }

        const firstParagraph = $tool.find('p').first().text().replace(/\s+/g, ' ').trim();

        const absolute = (href: string | undefined) =>
          href ? new URL(href, PAGE).toString() : null;

        const parsed = CandidateSchema.safeParse({
          family,
          tool: cleanTool(toolName),
          vendor: cleanVendor(toolName, vendor),
          url: absolute(url),
          howtoUrl: absolute(howto.attr('href')),
          summary: summaryFamily(firstParagraph),
          extensions: [],
          sourceId: 'nomoreransom',
          sourceUrl: PAGE,
        });

        if (parsed.success) items.push(parsed.data);
        else skipped.push(`${family} :: ${toolName}`);
      });
    });

    if (items.length === 0) {
      return {
        ok: false,
        reason: 'nol entri terparse dari markup yang ditemukan',
        sample: doc.body.slice(0, 400),
      };
    }

    if (skipped.length > 0) {
      console.warn(`[nomoreransom] ${skipped.length} entri dilewati: ${skipped.slice(0, 3).join(' | ')}`);
    }

    return { ok: true, items };
  },
};
