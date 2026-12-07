export interface Track {
  /** Unique ID (Spotify URI etc.). Also used as the lyrics cache key */
  id: string;
  title: string;
  artist: string;
  album?: string;
  durationMs?: number;
}

/** Playback position snapshot. The current position is computed from positionMs + elapsed time */
export interface Playback {
  positionMs: number;
  /** Date.now() when positionMs was observed */
  observedAt: number;
  isPaused: boolean;
}

export type SourceKind = 'spotify' | 'demo';

export type ConnectionState =
  | { status: 'disconnected' }
  | { status: 'connecting' }
  | { status: 'connected' }
  | { status: 'error'; message: string };

export function currentPositionMs(playback: Playback, now: number = Date.now()): number {
  if (playback.isPaused) return playback.positionMs;
  return playback.positionMs + Math.max(0, now - playback.observedAt);
}
