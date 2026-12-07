// Demo playback source. For checking the display in the simulator / CarPlay Simulator without Spotify.
// The lyrics are original lines written for this app.
import { parseLrc } from '../lyrics/lrc.ts';
import type { LyricLine } from '../lyrics/lrc.ts';
import { getState, reportPlayerState, setState } from '../store';
import type { Track } from './types';

export const DEMO_TRACK: Track = {
  id: 'demo:night-drive',
  title: 'ナイトドライブ（デモ）',
  artist: 'CarPlay 歌詞',
  album: 'デモ',
  durationMs: 64_000,
};

const DEMO_LRC = `
[00:00.00]
[00:03.00]ヘッドライトつけて 街を抜け出す
[00:07.50]流れる白線 刻むリズム
[00:12.00]ラジオから知らない歌が聞こえる
[00:16.50]サビだけ一緒に口ずさんでる
[00:21.00]
[00:24.00]青に変わる信号 遠ざかる街
[00:28.50]ミラーの中の雲 ゆっくり消えてく
[00:33.00]この道の先は 誰も知らない
[00:37.50]それでいいさ このまま走ろう
[00:42.00]
[00:45.00]ナイトドライブ 運んでいって
[00:49.50]このメロディの行く先まで
[00:54.00]ナイトドライブ 朝が来るまで
[00:58.50]あと一曲だけ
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
