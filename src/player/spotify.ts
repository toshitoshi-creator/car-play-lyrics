// Get playback state from the Spotify app via the Spotify App Remote SDK.
// Note: the Spotify app must be installed on the iPhone (doesn't work in the simulator).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NativeModules } from 'react-native';
import type { PlayerState, SpotifyRemoteApi, SpotifyAuth as SpotifyAuthApi } from 'react-native-spotify-remote';

import { SPOTIFY_CLIENT_ID, SPOTIFY_REDIRECT_URL } from '../config';
import { getState, reportPlayerState, setState } from '../store';
import type { Track } from './types';

const SESSION_KEY = 'spotify:session:v1';
/** Spotify sends events only on changes such as play/pause/seek, so resync the position periodically */
const RESYNC_INTERVAL_MS = 5000;

interface SavedSession {
  accessToken: string;
  /** epoch ms */
  expiresAt: number;
}

type SpotifyModule = { auth: SpotifyAuthApi; remote: SpotifyRemoteApi; ApiScope: typeof import('react-native-spotify-remote').ApiScope };

let cached: SpotifyModule | null | undefined;
let resyncTimer: ReturnType<typeof setInterval> | null = null;
let listenersAttached = false;

/** Load lazily, because importing the JS without the native module throws */
function loadSpotify(): SpotifyModule | null {
  if (cached !== undefined) return cached;
  if (!NativeModules.RNSpotifyRemoteAuth || !NativeModules.RNSpotifyRemoteAppRemote) {
    cached = null;
    return cached;
  }
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const mod = require('react-native-spotify-remote') as typeof import('react-native-spotify-remote');
  cached = { auth: mod.auth, remote: mod.remote, ApiScope: mod.ApiScope };
  return cached;
}

export function isSpotifyAvailable(): boolean {
  return loadSpotify() != null;
}

function toTrack(state: PlayerState): Track | null {
  const t = state.track;
  if (!t || !t.uri || t.episode || t.podcast) return null; // no lyrics for podcasts
  return {
    id: t.uri,
    title: t.name,
    artist: t.artist?.name ?? '',
    album: t.album?.name,
    durationMs: t.duration,
  };
}

function handlePlayerState(state: PlayerState) {
  if (getState().source !== 'spotify') return;
  reportPlayerState(toTrack(state), {
    positionMs: state.playbackPosition,
    observedAt: Date.now(),
    isPaused: state.isPaused,
  });
}

function attachListeners(sp: SpotifyModule) {
  if (listenersAttached) return;
  listenersAttached = true;
  sp.remote.on('playerStateChanged', handlePlayerState);
  sp.remote.on('remoteDisconnected', () => {
    stopResync();
    if (getState().source === 'spotify') {
      setState({ connection: { status: 'disconnected' } });
    }
  });
}

function startResync(sp: SpotifyModule) {
  stopResync();
  resyncTimer = setInterval(async () => {
    try {
      handlePlayerState(await sp.remote.getPlayerState());
    } catch {
      // A disconnect is reported by the remoteDisconnected event
    }
  }, RESYNC_INTERVAL_MS);
}

function stopResync() {
  if (resyncTimer) clearInterval(resyncTimer);
  resyncTimer = null;
}

async function connectWithToken(sp: SpotifyModule, accessToken: string) {
  attachListeners(sp);
  await sp.remote.connect(accessToken);
  setState({ source: 'spotify', connection: { status: 'connected' } });
  handlePlayerState(await sp.remote.getPlayerState());
  startResync(sp);
}

async function loadSession(): Promise<SavedSession | null> {
  try {
    const raw = await AsyncStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as SavedSession;
    // Treat as expired with a 1-minute margin
    return s.expiresAt - 60_000 > Date.now() ? s : null;
  } catch {
    return null;
  }
}

/**
 * Log in to Spotify (opens the Spotify app) and connect.
 * Must be triggered by a tap on the iPhone screen.
 */
export async function connectSpotify(): Promise<void> {
  const sp = loadSpotify();
  if (!sp) {
    setState({ connection: { status: 'error', message: 'This build does not include Spotify (simulator build?)' } });
    return;
  }
  if (!SPOTIFY_CLIENT_ID) {
    setState({ connection: { status: 'error', message: 'Set EXPO_PUBLIC_SPOTIFY_CLIENT_ID in .env' } });
    return;
  }

  setState({ source: 'spotify', connection: { status: 'connecting' } });
  try {
    const session = await sp.auth.authorize({
      clientID: SPOTIFY_CLIENT_ID,
      redirectURL: SPOTIFY_REDIRECT_URL,
      scopes: [sp.ApiScope.AppRemoteControlScope],
    });
    const saved: SavedSession = {
      accessToken: session.accessToken,
      expiresAt: Date.parse(session.expirationDate) || Date.now() + 55 * 60_000,
    };
    await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(saved));
    await connectWithToken(sp, session.accessToken);
  } catch (e) {
    setState({ connection: { status: 'error', message: errorMessage(e) } });
  }
}

/**
 * Try to reconnect without user action using a saved token that hasn't expired.
 * Called when the app returns to the foreground or CarPlay connects.
 */
export async function reconnectSpotifyIfPossible(): Promise<boolean> {
  const sp = loadSpotify();
  if (!sp) return false;
  const { source, connection } = getState();
  if (source !== 'spotify' && source !== null) return false;
  if (connection.status === 'connected' || connection.status === 'connecting') return true;

  const session = await loadSession();
  if (!session) return false;
  try {
    setState({ source: 'spotify', connection: { status: 'connecting' } });
    if (!(await sp.remote.isConnectedAsync())) {
      await connectWithToken(sp, session.accessToken);
    } else {
      attachListeners(sp);
      setState({ connection: { status: 'connected' } });
      handlePlayerState(await sp.remote.getPlayerState());
      startResync(sp);
    }
    return true;
  } catch (e) {
    setState({ connection: { status: 'error', message: errorMessage(e) } });
    return false;
  }
}

export async function disconnectSpotify(): Promise<void> {
  stopResync();
  const sp = loadSpotify();
  try {
    await sp?.remote.disconnect();
  } catch {
    // ignore
  }
  setState({ source: null, connection: { status: 'disconnected' } });
  reportPlayerState(null, { positionMs: 0, observedAt: Date.now(), isPaused: true });
}

function errorMessage(e: unknown): string {
  if (e instanceof Error) return e.message;
  return String(e);
}
