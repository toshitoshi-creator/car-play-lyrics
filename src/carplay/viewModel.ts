// Build the list shown on CarPlay from the app state (pure functions, independent of react-native-carplay so they can be tested).
import type { LyricLine } from '../lyrics/lrc.ts';

export interface CarPlayRow {
  text: string;
  detailText?: string;
  /** Show the playing indicator (the current line) */
  isPlaying?: boolean;
}

export interface CarPlaySection {
  header?: string;
  rows: CarPlayRow[];
}

/** Placeholder for instrumental gaps (empty lines) */
export const INSTRUMENTAL_MARK = '♪';

/** How many lines to show on CarPlay at once (1 before, the current line, 3 after). Keeps the glance load low while driving */
export const LINES_BEFORE = 1;
export const LINES_AFTER = 3;
/** Max lines shown for unsynced lyrics */
export const MAX_PLAIN_LINES = 12;

type LyricsLike =
  | { status: 'idle' | 'loading' | 'instrumental' | 'notFound' }
  | { status: 'error'; message: string }
  | { status: 'synced' | 'plain'; lines: LyricLine[] };

export interface ViewInput {
  track: { title: string; artist: string } | null;
  lyrics: LyricsLike;
  lineIndex: number;
  connected: boolean;
}

const displayText = (text: string) => (text === '' ? INSTRUMENTAL_MARK : text);

export function buildCarPlaySections(input: ViewInput): CarPlaySection[] {
  const { track, lyrics, lineIndex, connected } = input;

  if (!track) {
    return [
      {
        rows: [
          connected
            ? { text: 'Nothing is playing', detailText: 'Play a song in Spotify' }
            : { text: 'Not connected', detailText: 'Connect to Spotify on your iPhone' },
        ],
      },
    ];
  }

  const header = track.artist ? `${track.title} — ${track.artist}` : track.title;
  const message = (text: string, detailText?: string): CarPlaySection[] => [{ header, rows: [{ text, detailText }] }];

  switch (lyrics.status) {
    case 'idle':
    case 'loading':
      return message('Loading lyrics…');
    case 'instrumental':
      return message(INSTRUMENTAL_MARK, 'Instrumental track');
    case 'notFound':
      return message('No lyrics found');
    case 'error':
      return message('Couldn’t load lyrics', 'Check your connection');
    case 'plain':
      return [
        {
          header: `${header} (unsynced)`,
          rows: lyrics.lines.slice(0, MAX_PLAIN_LINES).map((l) => ({ text: displayText(l.text) })),
        },
      ];
    case 'synced': {
      const { lines } = lyrics;
      if (lineIndex < 0) {
        // Before the first line (intro)
        return [
          {
            header,
            rows: [
              { text: INSTRUMENTAL_MARK, isPlaying: true },
              ...lines.slice(0, LINES_AFTER).map((l) => ({ text: displayText(l.text) })),
            ],
          },
        ];
      }
      const start = Math.max(0, lineIndex - LINES_BEFORE);
      const end = Math.min(lines.length, lineIndex + LINES_AFTER + 1);
      return [
        {
          header,
          rows: lines.slice(start, end).map((l, i) => ({
            text: displayText(l.text),
            isPlaying: start + i === lineIndex,
          })),
        },
      ];
    }
  }
}

/** Key for detecting changes (skips updates that would show the same content) */
export function sectionsKey(sections: CarPlaySection[]): string {
  return JSON.stringify(sections);
}
