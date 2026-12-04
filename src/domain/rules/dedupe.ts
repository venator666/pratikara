import type { Candidate } from '../entities/candidate.ts';
import { canonicalFamily, familyKey } from './normalize-family.ts';

export type TriageStatus = 'available' | 'partial' | 'none';

export type DecryptorRecord = {
  id: string;
  family: string;
  familyKey: string;
  familySlug: string;
  aliases: string[];
  extensions: string[];
  tool: string;
  vendor: string;
  url: string | null;
  howtoUrl: string | null;
  downloadUrl: string | null;
  linkKind: 'file' | 'page';
  summary: string | null;
  version: string | null;
  releasedAt: string | null;
  status: TriageStatus;
  sources: string[];
  sourceCount: number;
  confidence: number;
  verifiedAt: string;
};

// Alamat yang menunjuk berkas langsung bisa diberi label "Unduh". Sisanya halaman vendor,
// dan menyebutnya "Unduh" akan menyesatkan.
const FILE_URL = /\.(exe|zip|msi|dmg|pkg|7z)$/i;

export function isDirectFile(url: string | null): boolean {
  return Boolean(url && FILE_URL.test(url));
}

const VENDOR_RANK: Record<string, number> = {
  emsisoft: 30,
  avast: 25,
  kaspersky: 25,
  'trend micro': 25,
  bitdefender: 25,
  'bleeping computer': 10,
};

// Status harus mencerminkan apa yang benar-benar didapat pembaca. Versi sebelumnya
// memeriksa vendor !== 'unknown', dan karena semua entri punya vendor dikenal, hasilnya
// selalu 'available' — ketiga chip filter tidak pernah menyaring apa pun.
// Sekarang: unduhan langsung = tersedia, hanya halaman vendor = sebagian, tanpa URL = belum ada.
export function statusFor(candidate: Candidate): TriageStatus {
  if (!candidate.url) return 'none';
  // Hanya tautan berkas langsung yang dihitung "tersedia". downloadUrl sering menunjuk
  // halaman unduh vendor, bukan berkas, jadi tidak cukup untuk menyebutnya tersedia.
  if (isDirectFile(candidate.url) || isDirectFile(candidate.downloadUrl)) return 'available';
  return 'partial';
}

export function confidenceFor(sources: string[], hasDownload: boolean): number {
  const base = 40 + sources.length * 20;
  return Math.min(100, base + (hasDownload ? 10 : 0));
}

export function dedupeAndRank(candidates: Candidate[], verifiedAt: string): DecryptorRecord[] {
  const byKey = new Map<string, DecryptorRecord>();

  for (const candidate of candidates) {
    const key = familyKey(candidate.family);
    const id = `${key}--${slugOf(candidate.vendor)}`;
    const existing = byKey.get(id);

    if (existing) {
      if (!existing.sources.includes(candidate.sourceId)) existing.sources.push(candidate.sourceId);
      existing.sourceCount = existing.sources.length;
      existing.confidence = confidenceFor(existing.sources, Boolean(existing.downloadUrl));
      if (!existing.downloadUrl && candidate.downloadUrl) existing.downloadUrl = candidate.downloadUrl;
      if (!existing.howtoUrl && candidate.howtoUrl) existing.howtoUrl = candidate.howtoUrl;
      if (!existing.summary && candidate.summary) existing.summary = candidate.summary;
      if (!existing.version && candidate.version) existing.version = candidate.version;
      if (!existing.releasedAt && candidate.releasedAt) existing.releasedAt = candidate.releasedAt;
      if (candidate.extensions.length && existing.extensions.length === 0) {
        existing.extensions = candidate.extensions;
      }
      continue;
    }

    byKey.set(id, {
      id,
      family: canonicalFamily(candidate.family),
      familyKey: key,
      familySlug: key,
      aliases: [],
      extensions: candidate.extensions,
      tool: candidate.tool.trim().replace(/\s+/g, ' '),
      vendor: candidate.vendor.trim(),
      url: candidate.url,
      howtoUrl: candidate.howtoUrl,
      downloadUrl: candidate.downloadUrl,
      linkKind: isDirectFile(candidate.url) ? 'file' : 'page',
      summary: candidate.summary,
      version: candidate.version,
      releasedAt: candidate.releasedAt,
      status: statusFor(candidate),
      sources: [candidate.sourceId],
      sourceCount: 1,
      confidence: confidenceFor([candidate.sourceId], Boolean(candidate.downloadUrl)),
      verifiedAt,
    });
  }

  return [...byKey.values()].sort((a, b) => {
    const rankA = VENDOR_RANK[a.vendor.toLowerCase()] ?? 0;
    const rankB = VENDOR_RANK[b.vendor.toLowerCase()] ?? 0;
    if (rankB !== rankA) return rankB - rankA;
    return a.family.localeCompare(b.family, 'id');
  });
}

function slugOf(value: string): string {
  return value
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
