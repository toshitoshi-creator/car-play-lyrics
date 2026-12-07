// Cache lyrics in AsyncStorage (avoids refetching the same song every time; works offline/out of signal range in the car).
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { LyricsResult } from './lrclib.ts';

const PREFIX = 'lyrics:v1:';
/** Retry "not found" after one day (LRCLIB is updated by users) */
const NOT_FOUND_TTL_MS = 24 * 60 * 60 * 1000;

interface Entry {
  savedAt: number;
  result: LyricsResult;
}

export async function getCachedLyrics(trackId: string): Promise<LyricsResult | null> {
  try {
    const raw = await AsyncStorage.getItem(PREFIX + trackId);
    if (!raw) return null;
    const entry = JSON.parse(raw) as Entry;
    if (entry.result.kind === 'notFound' && Date.now() - entry.savedAt > NOT_FOUND_TTL_MS) {
      return null;
    }
    return entry.result;
  } catch {
    return null;
  }
}

export async function setCachedLyrics(trackId: string, result: LyricsResult): Promise<void> {
  try {
    const entry: Entry = { savedAt: Date.now(), result };
    await AsyncStorage.setItem(PREFIX + trackId, JSON.stringify(entry));
  } catch {
    // A failed cache write isn't fatal
  }
}

export async function clearLyricsCache(): Promise<void> {
  const keys = await AsyncStorage.getAllKeys();
  await AsyncStorage.multiRemove(keys.filter((k) => k.startsWith(PREFIX)));
}
