import { z } from 'zod';
import type { RawDoc, SourceAdapter, ParseResult } from '../../domain/ports/source-adapter.ts';

export const CandidateSchema = z.object({
  family: z.string().min(1).max(160),
  tool: z.string().min(1).max(200),
  vendor: z.string().min(1).max(120),
  url: z.string().url().nullable(),
  howtoUrl: z.string().url().nullable(),
  downloadUrl: z.string().url().nullable().default(null),
  extensions: z.array(z.string()).default([]),
  version: z.string().max(40).nullable().default(null),
  releasedAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .default(null),
  sourceId: z.string(),
  sourceUrl: z.string().url(),
});

export type Candidate = z.infer<typeof CandidateSchema>;

const vendorFromNote = (note: string): string | null => {
  const match = note.match(/tool\s+made\s+by\s+(.+)$/i);
  return match?.[1]?.trim() ?? null;
};

const cleanFamily = (raw: string): string =>
  raw
    .replace(/\s+ransom(wares?)?\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
