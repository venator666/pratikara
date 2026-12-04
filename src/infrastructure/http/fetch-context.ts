import { createHash } from 'node:crypto';
import type { FetchCtx, RawDoc } from '../../domain/ports/source-adapter.ts';

const UA = `PratikaraBot/0.1 (+${process.env.CONTACT_EMAIL ?? 'https://github.com/anon-cyber-team/pratikara'})`;

type Options = {
  minDelayMs: number;
  timeoutMs?: number;
  retries?: number;
};

export function createFetchContext(options: Options): FetchCtx {
  const { minDelayMs, timeoutMs = 30_000, retries = 2 } = options;
  const lastHit = new Map<string, number>();
  const cache = new Map<string, RawDoc>();

  const respectRate = async (host: string) => {
    const last = lastHit.get(host) ?? 0;
    const wait = last + minDelayMs - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    lastHit.set(host, Date.now());
  };

  return {
    async fetchPage(url) {
      const cached = cache.get(url);
      if (cached) return cached;

      const host = new URL(url).host;
      let attempt = 0;
      let lastError = 'tidak diketahui';

      while (attempt <= retries) {
        await respectRate(host);
        try {
          const res = await fetch(url, {
            headers: {
              'user-agent': UA,
              accept: 'text/html,application/json;q=0.9,*/*;q=0.8',
            },
            signal: AbortSignal.timeout(timeoutMs),
            redirect: 'follow',
          });

          if (!res.ok) {
            lastError = `HTTP ${res.status}`;
            if (res.status === 403 || res.status === 404) break;
            attempt += 1;
            continue;
          }

          const body = await res.text();
          const doc: RawDoc = {
            url,
            body,
            contentType: res.headers.get('content-type') ?? '',
            contentHash: createHash('sha256').update(body).digest('hex'),
          };
          cache.set(url, doc);
          return doc;
        } catch (error) {
          lastError = error instanceof Error ? error.message : String(error);
          attempt += 1;
        }
      }

      throw new Error(`gagal mengambil ${url}: ${lastError}`);
    },

    sleep(ms) {
      return new Promise((r) => setTimeout(r, ms));
    },

    log(event, detail) {
      const suffix = detail ? ` ${JSON.stringify(detail)}` : '';
      console.log(`[fetch] ${event}${suffix}`);
    },
  };
}
