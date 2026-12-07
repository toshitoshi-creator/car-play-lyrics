// LRCLIB (https://lrclib.net) client. Free, no API key needed.
import type { LyricLine } from './lrc.ts';
import { parseLrc, plainToLines } from './lrc.ts';

const BASE_URL = 'https://lrclib.net/api';
const HEADERS = {
  // LRCLIB asks clients to identify themselves
  'User-Agent': 'CarPlayLyrics/1.0.0 (personal project)',
  Accept: 'application/json',
};

export interface TrackQuery {
  title: string;
  artist: string;
  album?: string;
  durationMs?: number;
}

export type LyricsResult =
  | { kind: 'synced'; lines: LyricLine[] }
  | { kind: 'plain'; lines: LyricLine[] }
  | { kind: 'instrumental' }
  | { kind: 'notFound' };

interface LrclibRecord {
  id: number;
  trackName: string;
  artistName: string;
  albumName: string | null;
  duration: number | null;
  instrumental: boolean;
  plainLyrics: string | null;
  syncedLyrics: string | null;
}

type FetchLike = (url: string, init?: { headers?: Record<string, string>; signal?: AbortSignal }) => Promise<{
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
}>;

/**
 * Remove decorations Spotify adds to titles, e.g. "Song - Remastered 2011" or "Song (feat. X)".
 * Used when the exact title gets no hit.
 */
export function normalizeTitle(title: string): string {
  return title
    .replace(/\s+-\s+.*(remaster|version|edit|mix|live|mono|stereo|ver\.).*$/i, '')
    .replace(/\s*[([]\s*(feat\.?|ft\.?|with)\s[^)\]]*[)\]]/gi, '')
    .replace(/\s*[([][^)\]]*(remaster|version|edit|mix|live|mono|stereo|ver\.)[^)\]]*[)\]]/gi, '')
    .trim();
}

/** Spotify joins multiple artists as "A, B". Use only the first for searching */
export function primaryArtist(artist: string): string {
  return artist.split(/,\s*|\s+&\s+|\s+feat\.?\s+/i)[0].trim();
}

function toResult(rec: LrclibRecord): LyricsResult {
  if (rec.instrumental) return { kind: 'instrumental' };
  if (rec.syncedLyrics) {
    const lines = parseLrc(rec.syncedLyrics);
    if (lines.length > 0) return { kind: 'synced', lines };
  }
  if (rec.plainLyrics) return { kind: 'plain', lines: plainToLines(rec.plainLyrics) };
  return { kind: 'notFound' };
}

/** Pick the best search result: prefer synced lyrics with a duration within ±3s */
export function pickBest(records: LrclibRecord[], durationMs?: number): LrclibRecord | undefined {
  const durationSec = durationMs != null ? durationMs / 1000 : undefined;
  const score = (r: LrclibRecord) => {
    let s = 0;
    if (r.syncedLyrics) s += 4;
    else if (r.plainLyrics) s += 1;
    if (r.instrumental) s += 1;
    if (durationSec != null && r.duration != null) {
      const diff = Math.abs(r.duration - durationSec);
      if (diff <= 3) s += 3;
      else if (diff > 15) s -= 5;
    }
    return s;
  };
  return [...records].sort((a, b) => score(b) - score(a))[0];
}

export async function fetchLyrics(
  query: TrackQuery,
  opts: { fetchImpl?: FetchLike; signal?: AbortSignal } = {},
): Promise<LyricsResult> {
  const fetchImpl: FetchLike = opts.fetchImpl ?? (fetch as unknown as FetchLike);
  const get = async (path: string, params: Record<string, string | undefined>) => {
    const qs = Object.entries(params)
      .filter(([, v]) => v != null && v !== '')
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v as string)}`)
      .join('&');
    const res = await fetchImpl(`${BASE_URL}${path}?${qs}`, { headers: HEADERS, signal: opts.signal });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`LRCLIB ${path} failed: HTTP ${res.status}`);
    return res.json();
  };

  const artist = primaryArtist(query.artist);
  const duration = query.durationMs != null ? String(Math.round(query.durationMs / 1000)) : undefined;

  // 1) Exact match (title, artist, album, and duration all match)
  const exact = (await get('/get', {
    track_name: query.title,
    artist_name: artist,
    album_name: query.album,
    duration,
  })) as LrclibRecord | null;
  if (exact) {
    const r = toResult(exact);
    if (r.kind !== 'notFound') return r;
  }

  // 2) Search (also tries the title with decorations removed)
  const titles = Array.from(new Set([query.title, normalizeTitle(query.title)]));
  for (const title of titles) {
    const list = (await get('/search', { track_name: title, artist_name: artist })) as LrclibRecord[] | null;
    const best = list && pickBest(list, query.durationMs);
    if (best) {
      const r = toResult(best);
      if (r.kind !== 'notFound') return r;
    }
  }
  return { kind: 'notFound' };
}
