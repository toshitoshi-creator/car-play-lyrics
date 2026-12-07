// Shared app state. Read from both the iPhone screen (React) and CarPlay (outside React).
import { create } from 'zustand';

import type { LyricLine } from './lyrics/lrc.ts';
import type { ConnectionState, Playback, SourceKind, Track } from './player/types.ts';

export type LyricsState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'synced'; lines: LyricLine[] }
  | { status: 'plain'; lines: LyricLine[] }
  | { status: 'instrumental' }
  | { status: 'notFound' }
  | { status: 'error'; message: string };

export interface AppState {
  source: SourceKind | null;
  connection: ConnectionState;
  track: Track | null;
  playback: Playback;
  lyrics: LyricsState;
  /** Index of the current line in synced lyrics (-1 = before the first line) */
  lineIndex: number;
  /** User-set timing offset (ms). Positive = show lyrics earlier */
  offsetMs: number;
  carplayConnected: boolean;
}

export const initialPlayback: Playback = { positionMs: 0, observedAt: 0, isPaused: true };

export const useAppStore = create<AppState>(() => ({
  source: null,
  connection: { status: 'disconnected' },
  track: null,
  playback: initialPlayback,
  lyrics: { status: 'idle' },
  lineIndex: -1,
  offsetMs: 0,
  carplayConnected: false,
}));

export const getState = useAppStore.getState;
export const setState = useAppStore.setState;

/** Called by playback sources. A different track resets the lyrics state */
export function reportPlayerState(track: Track | null, playback: Playback) {
  const prev = getState().track;
  if (prev?.id !== track?.id) {
    setState({ track, playback, lyrics: { status: track ? 'loading' : 'idle' }, lineIndex: -1 });
  } else {
    setState({ playback });
  }
}
