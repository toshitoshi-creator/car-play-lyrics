import assert from 'node:assert/strict';
import { test } from 'node:test';

import { buildCarPlaySections, INSTRUMENTAL_MARK } from '../src/carplay/viewModel.ts';
import { parseLrc } from '../src/lyrics/lrc.ts';

const track = { title: 'Song', artist: 'Artist' };
const lines = parseLrc(['[00:01.00]1', '[00:02.00]2', '[00:03.00]', '[00:04.00]4', '[00:05.00]5', '[00:06.00]6'].join('\n'));

test('when nothing is playing, shows a message based on connection state', () => {
  const s = buildCarPlaySections({ track: null, lyrics: { status: 'idle' }, lineIndex: -1, connected: false });
  assert.equal(s[0].rows[0].text, 'Not connected');
});

test('synced: shows 1 line before and 3 after, with the current line marked isPlaying', () => {
  const [s] = buildCarPlaySections({ track, lyrics: { status: 'synced', lines }, lineIndex: 2, connected: true });
  assert.equal(s.header, 'Song — Artist');
  assert.deepEqual(
    s.rows.map((r) => [r.text, !!r.isPlaying]),
    [
      ['2', false],
      [INSTRUMENTAL_MARK, true],
      ['4', false],
      ['5', false],
      ['6', false],
    ],
  );
});

test('synced: before the first line, the intro mark is the current line', () => {
  const [s] = buildCarPlaySections({ track, lyrics: { status: 'synced', lines }, lineIndex: -1, connected: true });
  assert.equal(s.rows[0].text, INSTRUMENTAL_MARK);
  assert.equal(s.rows[0].isPlaying, true);
  assert.equal(s.rows.length, 4);
});

test('synced: does not overflow at the last line', () => {
  const [s] = buildCarPlaySections({ track, lyrics: { status: 'synced', lines }, lineIndex: 5, connected: true });
  assert.deepEqual(
    s.rows.map((r) => r.text),
    ['5', '6'],
  );
});
