import assert from 'node:assert/strict';
import { test } from 'node:test';

import { fetchLyrics, normalizeTitle, pickBest, primaryArtist } from '../src/lyrics/lrclib.ts';

const rec = (over: Record<string, unknown> = {}) => ({
  id: 1,
  trackName: 'Song',
  artistName: 'Artist',
  albumName: 'Album',
  duration: 200,
  instrumental: false,
  plainLyrics: null,
  syncedLyrics: null,
  ...over,
});

function mockFetch(routes: Record<string, { status: number; body?: unknown }>) {
  const calls: string[] = [];
  const impl = async (url: string) => {
    calls.push(url);
    const path = new URL(url).pathname;
    const r = routes[path] ?? { status: 404 };
    return { ok: r.status >= 200 && r.status < 300, status: r.status, json: async () => r.body };
  };
  return { impl, calls };
}

test('normalizeTitle strips Spotify-style decorations', () => {
  assert.equal(normalizeTitle('Song - Remastered 2011'), 'Song');
  assert.equal(normalizeTitle('Song (feat. Someone)'), 'Song');
  assert.equal(normalizeTitle('Song (Live Version)'), 'Song');
  assert.equal(normalizeTitle('Song - Single Edit'), 'Song');
  assert.equal(normalizeTitle('A - B'), 'A - B');
});

test('primaryArtist uses the first of multiple artists', () => {
  assert.equal(primaryArtist('A, B'), 'A');
  assert.equal(primaryArtist('A & B'), 'A');
  assert.equal(primaryArtist('A feat. B'), 'A');
});

test('pickBest prefers synced lyrics with a close duration', () => {
  const best = pickBest(
    [
      rec({ id: 1, plainLyrics: 'x', duration: 200 }),
      rec({ id: 2, syncedLyrics: '[00:01.00]x', duration: 260 }),
      rec({ id: 3, syncedLyrics: '[00:01.00]x', duration: 201 }),
    ],
    200_000,
  );
  assert.equal(best?.id, 3);
});

test('returns synced lyrics on an exact match, sending the duration in seconds', async () => {
  const { impl, calls } = mockFetch({ '/api/get': { status: 200, body: rec({ syncedLyrics: '[00:01.00]hello' }) } });
  const r = await fetchLyrics({ title: 'Song', artist: 'Artist, Other', album: 'Album', durationMs: 199_600 }, { fetchImpl: impl });
  assert.equal(r.kind, 'synced');
  assert.equal(calls.length, 1);
  const q = new URL(calls[0]).searchParams;
  assert.equal(q.get('artist_name'), 'Artist');
  assert.equal(q.get('duration'), '200');
});

test('falls back to search on a 404, retrying with the normalized title', async () => {
  const calls: string[] = [];
  const impl = async (url: string) => {
    calls.push(url);
    const u = new URL(url);
    if (u.pathname === '/api/search' && u.searchParams.get('track_name') === 'Song') {
      return { ok: true, status: 200, json: async () => [rec({ plainLyrics: 'line1\nline2' })] };
    }
    if (u.pathname === '/api/search') return { ok: true, status: 200, json: async () => [] };
    return { ok: false, status: 404, json: async () => ({}) };
  };
  const r = await fetchLyrics({ title: 'Song - Remastered', artist: 'Artist' }, { fetchImpl: impl });
  assert.equal(r.kind, 'plain');
  assert.equal(calls.length, 3);
});

test('detects instrumental tracks', async () => {
  const { impl } = mockFetch({ '/api/get': { status: 200, body: rec({ instrumental: true }) } });
  const r = await fetchLyrics({ title: 'Song', artist: 'Artist' }, { fetchImpl: impl });
  assert.equal(r.kind, 'instrumental');
});

test('returns notFound when nothing matches', async () => {
  const { impl } = mockFetch({ '/api/search': { status: 200, body: [] } });
  const r = await fetchLyrics({ title: 'Song', artist: 'Artist' }, { fetchImpl: impl });
  assert.equal(r.kind, 'notFound');
});

test('throws on a 5xx error', async () => {
  const { impl } = mockFetch({ '/api/get': { status: 503 } });
  await assert.rejects(fetchLyrics({ title: 'Song', artist: 'Artist' }, { fetchImpl: impl }), /HTTP 503/);
});
