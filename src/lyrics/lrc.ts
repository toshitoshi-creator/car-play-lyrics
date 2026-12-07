// Parse LRC (synced lyrics) and find the line at a playback position.

export interface LyricLine {
  /** Start time of the line (ms) */
  timeMs: number;
  /** Lyric text. Instrumental gaps are an empty string */
  text: string;
}

const TIME_TAG = /\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;
const OFFSET_TAG = /^\[offset:\s*([+-]?\d+)\s*\]$/i;

/**
 * Convert LRC text to an array of lines in time order.
 * - Supports multiple timestamps on one line: `[00:10.00][01:10.00]text`
 * - Fractions of a second can be 1–3 digits (`.5` = 500ms, `.05` = 50ms, `.005` = 5ms)
 * - Applies the `[offset:+500]` tag (positive = show earlier, per the LRC spec)
 * - Ignores metadata tags such as `[ar:...]`
 */
export function parseLrc(lrc: string): LyricLine[] {
  const lines: LyricLine[] = [];
  let offsetMs = 0;

  for (const rawLine of lrc.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;

    const offset = OFFSET_TAG.exec(line);
    if (offset) {
      offsetMs = Number(offset[1]);
      continue;
    }

    const times: number[] = [];
    let lastIndex = 0;
    TIME_TAG.lastIndex = 0;
    let match: RegExpExecArray | null;
    // Read only the timestamps that sit together at the start of the line
    while ((match = TIME_TAG.exec(line)) && match.index === lastIndex) {
      const [, min, sec, frac = '0'] = match;
      const fracMs = Number(frac.padEnd(3, '0'));
      times.push(Number(min) * 60_000 + Number(sec) * 1000 + fracMs);
      lastIndex = TIME_TAG.lastIndex;
    }

    // Skip metadata (`[ar:...]`) and plain lines with no timestamp
    if (times.length === 0) continue;

    const text = stripWordTimings(line.slice(lastIndex)).trim();
    for (const t of times) {
      lines.push({ timeMs: Math.max(0, t - offsetMs), text });
    }
  }

  // Stable sort (keeps the original order for equal times)
  return lines
    .map((l, i) => ({ l, i }))
    .sort((a, b) => a.l.timeMs - b.l.timeMs || a.i - b.i)
    .map(({ l }) => l);
}

/** Strip per-word timings from Enhanced LRC (`<00:12.34>`) */
function stripWordTimings(text: string): string {
  return text.replace(/<\d{1,3}:\d{1,2}(?:[.:]\d{1,3})?>/g, '').replace(/\s{2,}/g, ' ');
}

/**
 * Index of the line that should be showing at positionMs.
 * Returns -1 before the first line starts.
 */
export function findLineIndex(lines: readonly LyricLine[], positionMs: number): number {
  let lo = 0;
  let hi = lines.length - 1;
  let found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (lines[mid].timeMs <= positionMs) {
      found = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return found;
}

/** Convert plain (unsynced) lyrics into an array of lines (time is 0) */
export function plainToLines(plain: string): LyricLine[] {
  return plain
    .split(/\r?\n/)
    .map((t) => t.trim())
    .filter((t, i, arr) => t !== '' || (i > 0 && arr[i - 1] !== ''))
    .map((text) => ({ timeMs: 0, text }));
}
