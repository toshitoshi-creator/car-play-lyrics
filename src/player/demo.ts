// Demo playback source. For checking the display in the simulator / CarPlay Simulator without Spotify.
// The lyrics are original lines written for this app.
import { parseLrc } from '../lyrics/lrc.ts';
import type { LyricLine } from '../lyrics/lrc.ts';
import { getState, reportPlayerState, setState } from '../store';
import type { Track } from './types';

export const DEMO_TRACK: Track = {
  id: 'demo:night-drive',
  title: 'Night Drive (Demo)',
  artist: 'CarPlay Lyrics',
  album: 'Demo',
  durationMs: 64_000,
};

const DEMO_LRC = `
[00:00.00]
[00:03.00]Leaving town behind, headlights on
[00:07.50]White lines rushing past, ticking time
[00:12.00]The radio hums some song I don't know
[00:16.50]I sing along with only the chorus
[00:21.00]
[00:24.00]Signal turns blue, the city sinks away
[00:28.50]Clouds in the rear-view, slowly fading
[00:33.00]Where this road ends, nobody knows
[00:37.50]That's fine, let's just keep on going
[00:42.00]
[00:45.00]Night drive, carry me along
[00:49.50]Wherever this melody's going
[00:54.00]Night drive, till the morning comes
[00:58.50]Just one more song
`;

export const DEMO_LINES: LyricLine[] = parseLrc(DEMO_LRC);

let loopTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleLoop(fromMs: number) {
  if (loopTimer) clearTimeout(loopTimer);
  const remaining = (DEMO_TRACK.durationMs ?? 0) - fromMs;
  loopTimer = setTimeout(() => {
    if (getState().source === 'demo' && !getState().playback.isPaused) {
      reportPlayerState(DEMO_TRACK, { positionMs: 0, observedAt: Date.now(), isPaused: false });
      scheduleLoop(0);
    }
  }, Math.max(0, remaining));
}

export function startDemo() {
  setState({ source: 'demo', connection: { status: 'connected' } });
  reportPlayerState(DEMO_TRACK, { positionMs: 0, observedAt: Date.now(), isPaused: false });
  scheduleLoop(0);
}

export function toggleDemoPause() {
  const { source, playback } = getState();
  if (source !== 'demo') return;
  const now = Date.now();
  if (playback.isPaused) {
    setState({ playback: { positionMs: playback.positionMs, observedAt: now, isPaused: false } });
    scheduleLoop(playback.positionMs);
  } else {
    const pos = playback.positionMs + (now - playback.observedAt);
    if (loopTimer) clearTimeout(loopTimer);
    setState({ playback: { positionMs: pos, observedAt: now, isPaused: true } });
  }
}

export function stopDemo() {
  if (loopTimer) clearTimeout(loopTimer);
  loopTimer = null;
  setState({ source: null, connection: { status: 'disconnected' } });
  reportPlayerState(null, { positionMs: 0, observedAt: Date.now(), isPaused: true });
}
