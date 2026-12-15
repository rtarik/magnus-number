import type { Emit } from './types';

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(t);
      reject(new DOMException('Aborted', 'AbortError'));
    });
  });

let emit: Emit = () => {};
export function setHttpEmitter(e: Emit) {
  emit = e;
}

// One request at a time per host, as both APIs ask of their clients.
const queues = new Map<string, Promise<unknown>>();

export async function getJSON<T>(url: string, signal: AbortSignal, headers: Record<string, string> = {}): Promise<T | null> {
  const text = await getText(url, signal, headers);
  return text === null ? null : (JSON.parse(text) as T);
}

function enqueue<T>(url: string, task: () => Promise<T>): Promise<T> {
  const h = host(url);
  const prev = queues.get(h) ?? Promise.resolve();
  const next = prev.catch(() => {}).then(task);
  queues.set(h, next);
  return next;
}

export function getText(url: string, signal: AbortSignal, headers: Record<string, string> = {}): Promise<string | null> {
  return enqueue(url, () => doFetch(url, signal, headers));
}

/**
 * Streams a newline-delimited response, calling onLine for each line as it arrives.
 * Return true from onLine to stop early: the download is cancelled straight away.
 */
export function streamLines(
  url: string,
  signal: AbortSignal,
  headers: Record<string, string>,
  onLine: (line: string) => boolean | void,
): Promise<void> {
  return enqueue(url, async () => {
    for (let attempt = 0; attempt < 4; attempt++) {
      signal.throwIfAborted();
      const ctrl = new AbortController();
      const stopOuter = () => ctrl.abort();
      signal.addEventListener('abort', stopOuter);
      try {
        const res = await fetch(url, { headers, signal: ctrl.signal });
        if (res.status === 429) {
          emit({ type: 'waiting', seconds: 60 });
          await sleep(60_000, signal);
          continue;
        }
        if (!res.ok || !res.body) return;
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buf = '';
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += decoder.decode(value, { stream: true });
          let nl: number;
          while ((nl = buf.indexOf('\n')) >= 0) {
            const line = buf.slice(0, nl).trim();
            buf = buf.slice(nl + 1);
            if (line && onLine(line)) {
              ctrl.abort();
              return;
            }
          }
        }
        if (buf.trim()) onLine(buf.trim());
        return;
      } catch (e) {
        if (ctrl.signal.aborted && !signal.aborted) return; // we stopped it ourselves
        throw e;
      } finally {
        signal.removeEventListener('abort', stopOuter);
      }
    }
  });
}

async function doFetch(url: string, signal: AbortSignal, headers: Record<string, string>): Promise<string | null> {
  for (let attempt = 0; attempt < 4; attempt++) {
    signal.throwIfAborted();
    const res = await fetch(url, { headers, signal });
    if (res.status === 404 || res.status === 410) return null;
    if (res.status === 429) {
      // Lichess asks clients to wait a full minute after a 429.
      const wait = host(url) === 'lichess.org' ? 60 : 10;
      emit({ type: 'waiting', seconds: wait });
      await sleep(wait * 1000, signal);
      continue;
    }
    if (!res.ok) {
      if (res.status >= 500) {
        await sleep(2000 * (attempt + 1), signal);
        continue;
      }
      return null;
    }
    return res.text();
  }
  return null;
}

const host = (url: string) => new URL(url).host;
