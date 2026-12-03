import { z } from 'zod';
import type { ParseResult, RawDoc, SourceAdapter } from '../../domain/ports/source-adapter.ts';

const URL_GROUPS = 'https://api.ransomware.live/v2/groups';

const GroupSchema = z.object({
  name: z.string().min(1),
  altname: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  added_date: z.string().nullable().optional(),
  locations: z
    .array(
      z.object({
        type: z.string().optional(),
        available: z.boolean().optional(),
      }),
    )
    .optional(),
});

export type GroupRecord = {
  name: string;
  altname: string | null;
  description: string | null;
  addedDate: string | null;
  hasLiveLeakSite: boolean;
};

export const ransomwarelive: SourceAdapter<GroupRecord> = {
  id: 'ransomwarelive',

  meta: {
    name: 'ransomware.live API v2',
    url: URL_GROUPS,
    type: 'json',
    license: 'API publik tanpa autentikasi. Batas 1 permintaan per menit per endpoint.',
    cadence: 'daily',
    rateLimit: { perHost: 1, minDelayMs: 61_000 },
  },

  async *fetch(ctx) {
    yield await ctx.fetchPage(URL_GROUPS);
  },

  parse(doc: RawDoc): ParseResult<GroupRecord> {
    let parsed: unknown;
    try {
      parsed = JSON.parse(doc.body);
    } catch {
      return { ok: false, reason: 'respons bukan JSON yang valid', sample: doc.body.slice(0, 200) };
    }

    if (!Array.isArray(parsed)) {
      return { ok: false, reason: 'respons bukan array, bentuk API kemungkinan berubah' };
    }

    const items: GroupRecord[] = [];
    let rejected = 0;

    for (const raw of parsed) {
      const group = GroupSchema.safeParse(raw);
      if (!group.success) {
        rejected += 1;
        continue;
      }
      const value = group.data;
      items.push({
        name: value.name.trim(),
        altname: value.altname?.trim() || null,
        description: value.description?.trim() || null,
        addedDate: value.added_date ?? null,
        hasLiveLeakSite: (value.locations ?? []).some((l) => l.available === true),
      });
    }

    if (items.length === 0) {
      return { ok: false, reason: `nol grup valid dari ${parsed.length} item mentah` };
    }

    if (rejected > 0) console.warn(`[ransomwarelive] ${rejected} item ditolak skema`);

    return { ok: true, items };
  },
};
