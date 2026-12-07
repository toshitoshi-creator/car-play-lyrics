// Fetch lyrics when the track changes, and keep tracking the current line during playback.
import { DEMO_LINES, DEMO_TRACK } from '../player/demo';
import { currentPositionMs } from '../player/types';
import type { Track } from '../player/types';
import { getState, setState, useAppStore } from '../store';
import type { LyricsState } from '../store';
import { getCachedLyrics, setCachedLyrics } from './cache';
import { findLineIndex } from './lrc.ts';
import { fetchLyrics } from './lrclib.ts';
import type { LyricsResult } from './lrclib.ts';

/** How often to recompute the current line. Short enough not to be noticeable to the eye */
const TICK_MS = 200;

let tickTimer: ReturnType<typeof setInterval> | null = null;
let abort: AbortController | null = null;

function toState(result: LyricsResult): LyricsState {
  switch (result.kind) {
    case 'synced':
      return { status: 'synced', lines: result.lines };
    case 'plain':
      return { status: 'plain', lines: result.lines };
    case 'instrumental':
      return { status: 'instrumental' };
    case 'notFound':
      return { status: 'notFound' };
  }
}

export async function loadLyricsFor(track: Track, opts: { skipCache?: boolean } = {}) {
  abort?.abort();
  const controller = new AbortController();
  abort = controller;
  const stillCurrent = () => !controller.signal.aborted && getState().track?.id === track.id;

  if (track.id === DEMO_TRACK.id) {
    setState({ lyrics: { status: 'synced', lines: DEMO_LINES } });
    return;
  }

  setState({ lyrics: { status: 'loading' } });
  try {
    let result = opts.skipCache ? null : await getCachedLyrics(track.id);
    if (!result) {
      result = await fetchLyrics(
        { title: track.title, artist: track.artist, album: track.album, durationMs: track.durationMs },
        { signal: controller.signal },
      );
      await setCachedLyrics(track.id, result);
    }
    if (stillCurrent()) setState({ lyrics: toState(result) });
  } catch (e) {
    if (stillCurrent()) {
      setState({ lyrics: { status: 'error', message: e instanceof Error ? e.message : String(e) } });
    }
  }
}

function tick() {
  const { lyrics, playback, lineIndex, offsetMs } = getState();
  if (lyrics.status !== 'synced') {
    if (lineIndex !== -1) setState({ lineIndex: -1 });
    return;
  }
  const next = findLineIndex(lyrics.lines, currentPositionMs(playback) + offsetMs);
  if (next !== lineIndex) setState({ lineIndex: next });
}

export function startLyricsController() {
  let lastTrackId: string | undefined;
  useAppStore.subscribe((state) => {
    if (state.track?.id === lastTrackId) return;
    lastTrackId = state.track?.id;
    if (state.track) void loadLyricsFor(state.track);
  });

  if (!tickTimer) tickTimer = setInterval(tick, TICK_MS);
}

export function retryLyrics() {
  const { track } = getState();
  if (track) void loadLyricsFor(track, { skipCache: true });
}
