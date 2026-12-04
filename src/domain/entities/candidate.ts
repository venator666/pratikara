import { z } from 'zod';
import type { RawDoc, SourceAdapter, ParseResult } from '../../domain/ports/source-adapter.ts';

export const CandidateSchema = z.object({
  family: z.string().min(1).max(160),
  tool: z.string().min(1).max(200),
  vendor: z.string().min(1).max(120),
  url: z.string().url().nullable(),
  howtoUrl: z.string().url().nullable(),
  downloadUrl: z.string().url().nullable().default(null),
  summary: z.string().max(400).nullable().default(null),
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

// Nama alat dari markup sumber kadang sudah berakhiran "Decryptor", lalu lapisan lain
// menambahkannya lagi: "Alphadecrypter Decryptor", "BDAvaddonDecryptor Decryptor".
// Yang tersisa hanya satu akhiran.
export const cleanTool = (raw: string): string => {
  const one = raw.replace(/\s+/g, ' ').trim();
  const doubled = one.replace(/\s*(decryptor|decrypter)$/i, (match, word) => {
    const stem = one.slice(0, -match.length);
    return /(decryptor|decrypter)$/i.test(stem) ? '' : match;
  });
  return doubled.trim() || one;
};

// Beberapa entri membawa nama alat bermerek vendor lain, sementara kolom vendor diisi
// nama pengumpulnya. Prefiks merek lebih dapat dipercaya daripada kolom itu.
const VENDOR_BY_PREFIX: [RegExp, string][] = [
  [/^BD[A-Z]/, 'Bitdefender'],
  [/^Kaspersky/i, 'Kaspersky Lab'],
  [/^Avast/i, 'Avast'],
  [/^Trend Micro/i, 'Trend Micro'],
  [/^ESET/i, 'ESET'],
  [/^McAfee/i, 'McAfee'],
];

export const cleanVendor = (tool: string, vendor: string): string => {
  for (const [pattern, name] of VENDOR_BY_PREFIX) {
    if (pattern.test(tool) && name.toLowerCase() !== vendor.toLowerCase()) return name;
  }
  return vendor;
};

const cleanFamily = (raw: string): string =>
  raw
    .replace(/\s+ransom(wares?)?\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
