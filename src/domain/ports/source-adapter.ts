export type RawDoc = {
  url: string;
  body: string;
  contentType: string;
  contentHash: string;
};

export type FetchCtx = {
  fetchPage(url: string): Promise<RawDoc>;
  sleep(ms: number): Promise<void>;
  log(event: string, detail?: Record<string, unknown>): void;
};

export type ParseResult<T> =
  | { ok: true; items: T[] }
  | { ok: false; reason: string; sample?: string };

export type SourceMeta = {
  name: string;
  url: string;
  type: 'html' | 'json' | 'manual' | 'api';
  license: string;
  cadence: 'daily' | 'weekly' | 'monthly' | 'manual';
  rateLimit: { perHost: number; minDelayMs: number };
};

export interface SourceAdapter<T = unknown> {
  readonly id: string;
  readonly meta: SourceMeta;
  fetch(ctx: FetchCtx): AsyncIterable<RawDoc>;
  parse(doc: RawDoc): ParseResult<T>;
}
