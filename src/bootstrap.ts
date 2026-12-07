import { AppState, Platform } from 'react-native';

import { startCarPlay } from './carplay/carplay';
import { startLyricsController } from './lyrics/controller';
import { reconnectSpotifyIfPossible } from './player/spotify';

let started = false;

/** Called once at app startup (before React renders) */
export function bootstrap() {
  if (started) return;
  started = true;

  startLyricsController();
  if (Platform.OS === 'ios') startCarPlay();

  void reconnectSpotifyIfPossible();
  AppState.addEventListener('change', (s) => {
    if (s === 'active') void reconnectSpotifyIfPossible();
  });
}
